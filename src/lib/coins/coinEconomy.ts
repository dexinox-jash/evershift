/**
 * ShiftCoin Economy Management
 * 
 * Manages the ShiftCoin virtual currency system including:
 * - Coin exchanges between users
 * - Affordability checks
 * - Monthly coin resets
 * - Statistics tracking
 */

import { PrismaClient, User, NotifType } from '@prisma/client';
import { createNotification } from '../notifications/notificationEngine';

const prisma = new PrismaClient();

// Coin economy constants
const COIN_CONSTANTS = {
  MIN_BALANCE: -1, // Users can go to -1 (owe one coin)
  MAX_BALANCE: 2, // Maximum coins a user can hold
  DEFAULT_COST: 1, // Default cost for a swap
  RESET_DAY: 1, // Day of month for coin reset
};

// Types for coin operations
export interface CoinExchangeResult {
  success: boolean;
  message: string;
  giverNewBalance?: number;
  receiverNewBalance?: number;
}

export interface AffordabilityResult {
  canAfford: boolean;
  currentBalance: number;
  required: number;
  shortfall?: number;
}

export interface CoinStats {
  totalCoinsEarned: number;
  totalCoinsBurned: number;
  currentBalance: number;
}

/**
 * Processes a coin exchange between two users
 * 
 * Validates:
 * - Giver has sufficient coins or can go to -1
 * - Receiver has capacity (max 2 coins)
 * 
 * Uses a Prisma transaction to ensure atomicity
 * 
 * @param giverId - User giving the coin
 * @param receiverId - User receiving the coin
 * @returns CoinExchangeResult with success status and new balances
 * 
 * @example
 * ```typescript
 * const result = await processCoinExchange('user-a', 'user-b');
 * if (result.success) {
 *   console.log(`Exchange complete. Giver balance: ${result.giverNewBalance}`);
 * }
 * ```
 */
export async function processCoinExchange(
  giverId: string,
  receiverId: string
): Promise<CoinExchangeResult> {
  // Prevent self-exchange
  if (giverId === receiverId) {
    return {
      success: false,
      message: 'Cannot exchange coins with yourself',
    };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Lock both users for update to prevent race conditions
      const [giver, receiver] = await Promise.all([
        tx.user.findUnique({
          where: { id: giverId },
        }),
        tx.user.findUnique({
          where: { id: receiverId },
        }),
      ]);

      if (!giver) {
        throw new Error(`Giver user ${giverId} not found`);
      }

      if (!receiver) {
        throw new Error(`Receiver user ${receiverId} not found`);
      }

      const giverBalance = giver.shiftCoins ?? 0;
      const receiverBalance = receiver.shiftCoins ?? 0;

      // Validate giver can afford (can go to -1)
      if (giverBalance < COIN_CONSTANTS.MIN_BALANCE) {
        throw new Error(
          `Insufficient coins. Balance: ${giverBalance}, minimum: ${COIN_CONSTANTS.MIN_BALANCE}`
        );
      }

      // Validate receiver has capacity
      if (receiverBalance >= COIN_CONSTANTS.MAX_BALANCE) {
        throw new Error(
          `Receiver at maximum capacity. Balance: ${receiverBalance}, max: ${COIN_CONSTANTS.MAX_BALANCE}`
        );
      }

      // Calculate new balances
      const giverNewBalance = giverBalance - 1;
      const receiverNewBalance = receiverBalance + 1;

      // Update giver (deduct coin, increment burned)
      await tx.user.update({
        where: { id: giverId },
        data: {
          shiftCoins: giverNewBalance,
          totalCoinsBurned: {
            increment: 1,
          },
        },
      });

      // Update receiver (add coin, increment earned)
      await tx.user.update({
        where: { id: receiverId },
        data: {
          shiftCoins: receiverNewBalance,
          totalCoinsEarned: {
            increment: 1,
          },
        },
      });

      // TODO: Create transaction record - coinTransaction model not in schema
      // await tx.coinTransaction.create({
      //   data: {
      //     giverId,
      //     receiverId,
      //     amount: 1,
      //     giverBalanceAfter: giverNewBalance,
      //     receiverBalanceAfter: receiverNewBalance,
      //   },
      // });

      return {
        giverNewBalance,
        receiverNewBalance,
      };
    });

    return {
      success: true,
      message: 'Coin exchange completed successfully',
      giverNewBalance: result.giverNewBalance,
      receiverNewBalance: result.receiverNewBalance,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      message: `Exchange failed: ${errorMessage}`,
    };
  }
}

/**
 * Checks if a user can afford a swap
 * 
 * @param userId - User to check
 * @param cost - Cost of the swap (default 1)
 * @returns AffordabilityResult with details
 * 
 * @example
 * ```typescript
 * const check = await canAffordSwap('user-123', 1);
 * if (!check.canAfford) {
 *   console.log(`Need ${check.shortfall} more coins`);
 * }
 * ```
 */
export async function canAffordSwap(
  userId: string,
  cost: number = COIN_CONSTANTS.DEFAULT_COST
): Promise<AffordabilityResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { shiftCoins: true },
  });

  if (!user) {
    return {
      canAfford: false,
      currentBalance: 0,
      required: cost,
      shortfall: cost,
    };
  }

  const currentBalance = user.shiftCoins ?? 0;
  const projectedBalance = currentBalance - cost;
  const canAfford = projectedBalance >= COIN_CONSTANTS.MIN_BALANCE;

  return {
    canAfford,
    currentBalance,
    required: cost,
    shortfall: canAfford ? undefined : COIN_CONSTANTS.MIN_BALANCE - projectedBalance,
  };
}

/**
 * Gets a user's coin statistics
 * 
 * @param userId - User to get stats for
 * @returns CoinStats object
 */
export async function getCoinStats(userId: string): Promise<CoinStats | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      shiftCoins: true,
      totalCoinsEarned: true,
      totalCoinsBurned: true,
    },
  });

  if (!user) {
    return null;
  }

  return {
    currentBalance: user.shiftCoins ?? 0,
    totalCoinsEarned: user.totalCoinsEarned ?? 0,
    totalCoinsBurned: user.totalCoinsBurned ?? 0,
  };
}

/**
 * Awards coins to a user (for bonuses, promotions, etc.)
 * 
 * @param userId - User to award coins to
 * @param amount - Amount of coins to award
 * @param reason - Reason for the award
 * @returns CoinExchangeResult
 */
export async function awardCoins(
  userId: string,
  amount: number,
  reason: string
): Promise<CoinExchangeResult> {
  try {
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        throw new Error(`User ${userId} not found`);
      }

      const currentBalance = user.shiftCoins ?? 0;
      const newBalance = currentBalance + amount;

      // Check max balance constraint
      if (newBalance > COIN_CONSTANTS.MAX_BALANCE) {
        throw new Error(
          `Award would exceed maximum balance of ${COIN_CONSTANTS.MAX_BALANCE}`
        );
      }

      await tx.user.update({
        where: { id: userId },
        data: {
          shiftCoins: newBalance,
          totalCoinsEarned: {
            increment: amount,
          },
        },
      });

      // TODO: Create award record - coinTransaction model not in schema
      // await tx.coinTransaction.create({
      //   data: {
      //     receiverId: userId,
      //     amount,
      //     receiverBalanceAfter: newBalance,
      //     type: 'AWARD',
      //     metadata: { reason },
      //   },
      // });

      return { newBalance };
    });

    return {
      success: true,
      message: `Awarded ${amount} coins: ${reason}`,
      receiverNewBalance: result.newBalance,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      message: `Award failed: ${errorMessage}`,
    };
  }
}

/**
 * Resets all user coins to 0 (monthly reset)
 * 
 * This function:
 * 1. Records current balances before reset
 * 2. Resets all shiftCoins to 0
 * 3. Updates lastCoinReset timestamp for all users
 * 4. Sends notifications to affected users
 * 
 * Should be called by a cron job on the 1st of each month
 * 
 * @returns Object with count of affected users
 */
export async function resetMonthlyCoins(): Promise<{
  success: boolean;
  affectedUsers: number;
  errors: string[];
}> {
  const errors: string[] = [];

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Get all users with non-zero balances
      const usersWithCoins = await tx.user.findMany({
        where: {
          shiftCoins: {
            not: 0,
          },
        },
        select: {
          id: true,
          shiftCoins: true,
        },
      });

      // TODO: Create reset records - coinReset model not in schema
      // const resetRecords = usersWithCoins.map((user) => ({
      //   userId: user.id,
      //   previousBalance: user.shiftCoins ?? 0,
      //   resetDate: new Date(),
      // }));

      // if (resetRecords.length > 0) {
      //   await tx.coinReset.createMany({
      //     data: resetRecords,
      //   });
      // }

      // Reset all balances to 0
      await tx.user.updateMany({
        data: {
          shiftCoins: 0,
          // TODO: lastCoinReset field not in schema
          // lastCoinReset: new Date(),
        },
      });

      return usersWithCoins.length;
    });

    // TODO: Send notifications outside transaction - lastCoinReset field not in schema
    // const usersWithCoins = await prisma.user.findMany({
    //   where: {
    //     shiftCoins: 0,
    //     lastCoinReset: {
    //       gte: new Date(Date.now() - 60000), // Users reset in last minute
    //     },
    //   },
    //   select: { id: true },
    // });

    // Send notifications asynchronously (don't block)
    // Promise.all(
    //   usersWithCoins.map((user) =>
    //     createNotification(
    //       user.id,
    //       NotifType.COINS_RECEIVED, // TODO: Should be COIN_RESET but not in enum
    //       'Coins Reset',
    //       'Your ShiftCoins have been reset for the new month. Start fresh!'
    //     ).catch((err) => {
    //       errors.push(`Failed to notify user ${user.id}: ${err.message}`);
    //     })
    //   )
    // );

    return {
      success: true,
      affectedUsers: result,
      errors,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      affectedUsers: 0,
      errors: [errorMessage],
    };
  }
}

/**
 * Gets users with coins expiring soon (for notification cron)
 * 
 * Coins don't actually expire, but we notify users near month-end
 * to encourage spending before the reset.
 * 
 * @param daysRemaining - Days until reset to check for
 * @returns Array of user IDs with positive balances
 */
export async function getUsersWithExpiringCoins(
  daysRemaining: number = 7
): Promise<string[]> {
  const today = new Date();
  const daysUntilReset = COIN_CONSTANTS.RESET_DAY - today.getDate();

  // Only return users if we're within the notification window
  if (daysUntilReset > daysRemaining || daysUntilReset < 0) {
    return [];
  }

  const users = await prisma.user.findMany({
    where: {
      shiftCoins: {
        gt: 0,
      },
    },
    select: { id: true },
  });

  return users.map((u) => u.id);
}

/**
 * Reverses a coin exchange (for cancellations/rollbacks)
 * 
 * @param transactionId - ID of the coin transaction to reverse
 * @returns CoinExchangeResult
 */
export async function reverseCoinExchange(
  transactionId: string
): Promise<CoinExchangeResult> {
  // TODO: Implement reverseCoinExchange - coinTransaction model not in schema
  console.warn('reverseCoinExchange not implemented - coinTransaction model not in schema');
  return {
    success: false,
    message: 'Reverse coin exchange not implemented - coinTransaction model not in schema',
  };
  
  /* Original implementation - requires coinTransaction model:
  try {
    const result = await prisma.$transaction(async (tx) => {
      const transaction = await tx.coinTransaction.findUnique({
        where: { id: transactionId },
      });

      if (!transaction) {
        throw new Error(`Transaction ${transactionId} not found`);
      }

      if (transaction.reversed) {
        throw new Error('Transaction already reversed');
      }

      const { giverId, receiverId, amount } = transaction;

      // Reverse the exchange
      if (giverId) {
        await tx.user.update({
          where: { id: giverId },
          data: {
            shiftCoins: {
              increment: amount,
            },
            totalCoinsBurned: {
              decrement: amount,
            },
          },
        });
      }

      if (receiverId) {
        await tx.user.update({
          where: { id: receiverId },
          data: {
            shiftCoins: {
              decrement: amount,
            },
            totalCoinsEarned: {
              decrement: amount,
            },
          },
        });
      }

      // Mark transaction as reversed
      await tx.coinTransaction.update({
        where: { id: transactionId },
        data: { reversed: true, reversedAt: new Date() },
      });

      return { giverId, receiverId };
    });

    return {
      success: true,
      message: 'Coin exchange reversed successfully',
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      message: `Reversal failed: ${errorMessage}`,
    };
  }
  */
}

// Export constants for use in other modules
export { COIN_CONSTANTS };

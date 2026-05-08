/**
 * Coin Reward Constants
 */
export const COIN_REWARDS = {
  BASE_SHIFT: 10,
  WEEKEND_SHIFT: 15,
  HOLIDAY_SHIFT: 20,
  NIGHT_SHIFT: 15,
  HIGH_DEMAND_UNIT: 13,
  LAST_MINUTE_PICKUP: 12,
  TRADE_COMPLETION: 5,
  PERFECT_ATTENDANCE: 100,
} as const;

/**
 * Add/award coins to a user (alias for awardCoins)
 */
export async function addCoins(
  userId: string,
  amount: number,
  reason: string,
  relatedEntity?: { id: string; type: string }
): Promise<CoinBalance> {
  return awardCoins(userId, amount, reason, relatedEntity);
}

/**
 * Coin Manager - High-level coin operations
 * 
 * This module provides business logic for ShiftCoin operations,
 * including earning, spending, and balance management.
 */

import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';

export interface CoinTransaction {
  userId: string;
  amount: number;
  type: 'EARN' | 'SPEND' | 'REFUND' | 'PENALTY';
  description: string;
  relatedEntityId?: string;
  relatedEntityType?: string;
}

export interface CoinBalance {
  userId: string;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  lastUpdated: Date;
}

/**
 * Get user's current coin balance
 */
export async function getCoinBalance(userId: string): Promise<CoinBalance> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      shiftCoins: true,
      totalCoinsEarned: true,
      totalCoinsBurned: true,
      updatedAt: true,
    },
  });

  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }

  return {
    userId: user.id,
    balance: user.shiftCoins,
    totalEarned: user.totalCoinsEarned,
    totalSpent: user.totalCoinsBurned,
    lastUpdated: user.updatedAt,
  };
}

/**
 * Award coins to a user
 */
export async function awardCoins(
  userId: string,
  amount: number,
  reason: string,
  relatedEntity?: { id: string; type: string }
): Promise<CoinBalance> {
  if (amount <= 0) {
    throw new Error('Amount must be positive');
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      shiftCoins: { increment: amount },
      totalCoinsEarned: { increment: amount },
    },
  });

  // TODO: Log transaction to audit table

  return {
    userId: user.id,
    balance: user.shiftCoins,
    totalEarned: user.totalCoinsEarned,
    totalSpent: user.totalCoinsBurned,
    lastUpdated: user.updatedAt,
  };
}

/**
 * Deduct coins from a user
 */
export async function deductCoins(
  userId: string,
  amount: number,
  reason: string,
  relatedEntity?: { id: string; type: string }
): Promise<CoinBalance> {
  if (amount <= 0) {
    throw new Error('Amount must be positive');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { shiftCoins: true },
  });

  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }

  if (user.shiftCoins < amount) {
    throw new Error('Insufficient coin balance');
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      shiftCoins: { decrement: amount },
      totalCoinsBurned: { increment: amount },
    },
  });

  // TODO: Log transaction to audit table

  return {
    userId: updatedUser.id,
    balance: updatedUser.shiftCoins,
    totalEarned: updatedUser.totalCoinsEarned,
    totalSpent: updatedUser.totalCoinsBurned,
    lastUpdated: updatedUser.updatedAt,
  };
}

/**
 * Transfer coins between users
 */
export async function transferCoins(
  fromUserId: string,
  toUserId: string,
  amount: number,
  reason: string
): Promise<{ from: CoinBalance; to: CoinBalance }> {
  const result = await prisma.$transaction(async (tx) => {
    const fromUser = await tx.user.findUnique({
      where: { id: fromUserId },
      select: { shiftCoins: true },
    });

    if (!fromUser || fromUser.shiftCoins < amount) {
      throw new Error('Insufficient balance');
    }

    await tx.user.update({
      where: { id: fromUserId },
      data: {
        shiftCoins: { decrement: amount },
        totalCoinsBurned: { increment: amount },
      },
    });

    await tx.user.update({
      where: { id: toUserId },
      data: {
        shiftCoins: { increment: amount },
        totalCoinsEarned: { increment: amount },
      },
    });

    return {
      from: await getCoinBalance(fromUserId),
      to: await getCoinBalance(toUserId),
    };
  });

  return result;
}

/**
 * Check if user has sufficient balance
 */
export async function hasSufficientBalance(
  userId: string,
  amount: number
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { shiftCoins: true },
  });

  return user ? user.shiftCoins >= amount : false;
}

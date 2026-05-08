/**
 * Reservation Management System
 * 
 * Handles shift locking/unlocking for the swap process:
 * - Creating reservations with expiration
 * - Releasing expired or cancelled reservations
 * - Extending reservation timeouts
 * - Automated cleanup of expired locks
 */

import { PrismaClient, Shift, ShiftStatus } from '@prisma/client';
import { createNotification, NotificationType } from '../notifications/notificationEngine';

const prisma = new PrismaClient();

// Default reservation settings
const RESERVATION_DEFAULTS = {
  DEFAULT_EXPIRY_HOURS: 12,
  MAX_EXTENSION_HOURS: 24,
  MIN_EXTENSION_HOURS: 1,
};

// Types for reservation operations
export interface ReservationResult {
  success: boolean;
  message: string;
  shift?: Shift;
  expiresAt?: Date;
}

export interface ExpiredReservation {
  shiftId: string;
  heldBy: string;
  expiredAt: Date;
}

/**
 * Creates a reservation (lock) on a shift
 * 
 * Sets the shift status to RESERVED and records:
 * - Who holds the reservation
 * - When the reservation expires
 * 
 * @param shiftId - Shift to reserve
 * @param userId - User requesting the reservation
 * @param expiresInHours - Hours until expiration (default 12)
 * @returns ReservationResult with success status and expiration time
 * 
 * @example
 * ```typescript
 * const result = await createReservation('shift-123', 'user-456', 12);
 * if (result.success) {
 *   console.log(`Reserved until ${result.expiresAt}`);
 * }
 * ```
 */
export async function createReservation(
  shiftId: string,
  userId: string,
  expiresInHours: number = RESERVATION_DEFAULTS.DEFAULT_EXPIRY_HOURS
): Promise<ReservationResult> {
  try {
    const result = await prisma.$transaction(async (tx) => {
      // Get the shift and lock it
      const shift = await tx.shift.findUnique({
        where: { id: shiftId },
      });

      if (!shift) {
        throw new Error(`Shift ${shiftId} not found`);
      }

      // Check if shift is available
      if (shift.status !== ShiftStatus.AVAILABLE) {
        // Check if it's already reserved by this user
        if (shift.status === ShiftStatus.RESERVED && shift.reservationHeldBy === userId) {
          throw new Error('You already have a reservation on this shift');
        }
        throw new Error(`Shift is not available (status: ${shift.status})`);
      }

      // Check if user already has too many reservations
      const userReservations = await tx.shift.count({
        where: {
          reservationHeldBy: userId,
          status: ShiftStatus.RESERVED,
        },
      });

      const MAX_USER_RESERVATIONS = 3;
      if (userReservations >= MAX_USER_RESERVATIONS) {
        throw new Error(`Maximum of ${MAX_USER_RESERVATIONS} reservations reached`);
      }

      // Calculate expiration time
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + expiresInHours);

      // Update shift with reservation
      const updatedShift = await tx.shift.update({
        where: { id: shiftId },
        data: {
          status: ShiftStatus.RESERVED,
          reservationHeldBy: userId,
          reservationExpiresAt: expiresAt,
        },
      });

      // TODO: Create reservation record - reservation model not in schema
      // await tx.reservation.create({
      //   data: {
      //     shiftId,
      //     userId,
      //     expiresAt,
      //   },
      // });

      return { shift: updatedShift, expiresAt };
    });

    // Send notification outside transaction
    await createNotification(
      userId,
      NotificationType.RESERVATION_CREATED,
      'Shift Reserved',
      `You have reserved a shift. It will expire at ${result.expiresAt.toLocaleString()}.`,
      { data: { shiftId, expiresAt: result.expiresAt } }
    );

    return {
      success: true,
      message: 'Reservation created successfully',
      shift: result.shift,
      expiresAt: result.expiresAt,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      message: errorMessage,
    };
  }
}

/**
 * Releases a reservation (unlock) on a shift
 * 
 * Sets the shift status back to AVAILABLE and clears reservation fields
 * 
 * @param shiftId - Shift to release
 * @param releasedBy - User releasing (for audit, optional)
 * @returns ReservationResult
 * 
 * @example
 * ```typescript
 * await releaseReservation('shift-123', 'user-456');
 * ```
 */
export async function releaseReservation(
  shiftId: string,
  releasedBy?: string
): Promise<ReservationResult> {
  try {
    const result = await prisma.$transaction(async (tx) => {
      const shift = await tx.shift.findUnique({
        where: { id: shiftId },
      });

      if (!shift) {
        throw new Error(`Shift ${shiftId} not found`);
      }

      if (shift.status !== ShiftStatus.RESERVED) {
        throw new Error(`Shift is not reserved (status: ${shift.status})`);
      }

      // Update shift to available
      const updatedShift = await tx.shift.update({
        where: { id: shiftId },
        data: {
          status: ShiftStatus.AVAILABLE,
          reservationHeldBy: null,
          reservationExpiresAt: null,
        },
      });

      // TODO: Update reservation record - reservation model not in schema
      // await tx.reservation.updateMany({
      //   where: {
      //     shiftId,
      //     releasedAt: null,
      //   },
      //   data: {
      //     releasedAt: new Date(),
      //     releasedBy,
      //   },
      // });

      return updatedShift;
    });

    // Notify the user who held the reservation
    if (result.reservationHeldBy) {
      await createNotification(
        result.reservationHeldBy,
        NotificationType.RESERVATION_RELEASED,
        'Reservation Released',
        'Your shift reservation has been released.',
        { data: { shiftId } }
      );
    }

    return {
      success: true,
      message: 'Reservation released successfully',
      shift: result,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      message: errorMessage,
    };
  }
}

/**
 * Extends an existing reservation
 * 
 * @param shiftId - Shift to extend reservation for
 * @param additionalHours - Hours to extend (default 6, max 24)
 * @returns ReservationResult with new expiration time
 */
export async function extendReservation(
  shiftId: string,
  additionalHours: number = 6
): Promise<ReservationResult> {
  // Validate extension amount
  if (additionalHours < RESERVATION_DEFAULTS.MIN_EXTENSION_HOURS) {
    return {
      success: false,
      message: `Minimum extension is ${RESERVATION_DEFAULTS.MIN_EXTENSION_HOURS} hour(s)`,
    };
  }

  if (additionalHours > RESERVATION_DEFAULTS.MAX_EXTENSION_HOURS) {
    return {
      success: false,
      message: `Maximum extension is ${RESERVATION_DEFAULTS.MAX_EXTENSION_HOURS} hours`,
    };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const shift = await tx.shift.findUnique({
        where: { id: shiftId },
      });

      if (!shift) {
        throw new Error(`Shift ${shiftId} not found`);
      }

      if (shift.status !== ShiftStatus.RESERVED) {
        throw new Error(`Shift is not reserved (status: ${shift.status})`);
      }

      // Check if reservation has expired
      if (shift.reservationExpiresAt && shift.reservationExpiresAt < new Date()) {
        throw new Error('Reservation has already expired');
      }

      // Calculate new expiration time
      const currentExpiry = shift.reservationExpiresAt || new Date();
      const newExpiresAt = new Date(currentExpiry);
      newExpiresAt.setHours(newExpiresAt.getHours() + additionalHours);

      // Maximum total reservation is 48 hours from now
      const maxExpiry = new Date();
      maxExpiry.setHours(maxExpiry.getHours() + 48);

      if (newExpiresAt > maxExpiry) {
        throw new Error('Extension would exceed maximum 48-hour reservation limit');
      }

      // Update shift
      const updatedShift = await tx.shift.update({
        where: { id: shiftId },
        data: {
          reservationExpiresAt: newExpiresAt,
        },
      });

      // TODO: Update reservation record - reservation model not in schema
      // await tx.reservation.updateMany({
      //   where: {
      //     shiftId,
      //     releasedAt: null,
      //   },
      //   data: {
      //     expiresAt: newExpiresAt,
      //     extendedAt: new Date(),
      //     extendedBy: additionalHours,
      //   },
      // });

      return { shift: updatedShift, expiresAt: newExpiresAt };
    });

    // Notify user
    if (result.shift.reservationHeldBy) {
      await createNotification(
        result.shift.reservationHeldBy,
        NotificationType.RESERVATION_EXTENDED,
        'Reservation Extended',
        `Your shift reservation has been extended until ${result.expiresAt!.toLocaleString()}.`,
        { data: { shiftId, newExpiresAt: result.expiresAt } }
      );
    }

    return {
      success: true,
      message: 'Reservation extended successfully',
      shift: result.shift,
      expiresAt: result.expiresAt,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      message: errorMessage,
    };
  }
}

/**
 * Checks for and releases expired reservations
 * 
 * This function should be called by a cron job every 5 minutes
 * to automatically clean up expired locks
 * 
 * @returns Object with count of released reservations and details
 * 
 * @example
 * ```typescript
 * // In cron job
 * const result = await checkExpiredReservations();
 * console.log(`Released ${result.releasedCount} expired reservations`);
 * ```
 */
export async function checkExpiredReservations(): Promise<{
  releasedCount: number;
  expired: ExpiredReservation[];
  errors: string[];
}> {
  const errors: string[] = [];
  const expired: ExpiredReservation[] = [];

  try {
    // Find all expired reservations
    const expiredShifts = await prisma.shift.findMany({
      where: {
        status: ShiftStatus.RESERVED,
        reservationExpiresAt: {
          lt: new Date(),
        },
      },
      select: {
        id: true,
        reservationHeldBy: true,
        reservationExpiresAt: true,
      },
    });

    // Release each expired reservation
    for (const shift of expiredShifts) {
      try {
        await prisma.$transaction(async (tx) => {
          // Update shift status
          await tx.shift.update({
            where: { id: shift.id },
            data: {
              status: ShiftStatus.AVAILABLE,
              reservationHeldBy: null,
              reservationExpiresAt: null,
            },
          });

          // TODO: Update reservation record - reservation model not in schema
          // await tx.reservation.updateMany({
          //   where: {
          //     shiftId: shift.id,
          //     releasedAt: null,
          //   },
          //   data: {
          //     releasedAt: new Date(),
          //     releaseReason: 'EXPIRED',
          //   },
          // });
        });

        expired.push({
          shiftId: shift.id,
          heldBy: shift.reservationHeldBy!,
          expiredAt: shift.reservationExpiresAt!,
        });

        // Notify user
        if (shift.reservationHeldBy) {
          await createNotification(
            shift.reservationHeldBy,
            NotificationType.RESERVATION_EXPIRED,
            'Reservation Expired',
            'Your shift reservation has expired and the shift is now available to others.',
            { data: { shiftId: shift.id } }
          );
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        errors.push(`Failed to release shift ${shift.id}: ${errorMessage}`);
      }
    }

    return {
      releasedCount: expired.length,
      expired,
      errors,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      releasedCount: 0,
      expired: [],
      errors: [errorMessage],
    };
  }
}

/**
 * Gets all active reservations for a user
 * 
 * @param userId - User to get reservations for
 * @returns Array of reserved shifts
 */
export async function getUserReservations(userId: string): Promise<Shift[]> {
  return prisma.shift.findMany({
    where: {
      reservationHeldBy: userId,
      status: ShiftStatus.RESERVED,
      reservationExpiresAt: {
        gt: new Date(),
      },
    },
    orderBy: {
      reservationExpiresAt: 'asc',
    },
  });
}

/**
 * Gets reservation statistics
 * 
 * @returns Object with reservation counts
 */
export async function getReservationStats(): Promise<{
  totalActive: number;
  expiringSoon: number;
  expired: number;
}> {
  const now = new Date();
  const soon = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now

  const [totalActive, expiringSoon, expired] = await Promise.all([
    prisma.shift.count({
      where: {
        status: ShiftStatus.RESERVED,
        reservationExpiresAt: { gt: now },
      },
    }),
    prisma.shift.count({
      where: {
        status: ShiftStatus.RESERVED,
        reservationExpiresAt: {
          gt: now,
          lte: soon,
        },
      },
    }),
    prisma.shift.count({
      where: {
        status: ShiftStatus.RESERVED,
        reservationExpiresAt: { lte: now },
      },
    }),
  ]);

  return {
    totalActive,
    expiringSoon,
    expired,
  };
}

/**
 * Bulk releases all reservations for a user
 * Useful when a user cancels all their swap requests
 * 
 * @param userId - User to release all reservations for
 * @returns Count of released reservations
 */
export async function releaseAllUserReservations(userId: string): Promise<{
  releasedCount: number;
  errors: string[];
}> {
  const errors: string[] = [];

  try {
    const userReservations = await prisma.shift.findMany({
      where: {
        reservationHeldBy: userId,
        status: ShiftStatus.RESERVED,
      },
      select: { id: true },
    });

    for (const shift of userReservations) {
      const result = await releaseReservation(shift.id, userId);
      if (!result.success) {
        errors.push(`Failed to release ${shift.id}: ${result.message}`);
      }
    }

    return {
      releasedCount: userReservations.length - errors.length,
      errors,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      releasedCount: 0,
      errors: [errorMessage],
    };
  }
}

// Export defaults for configuration
export { RESERVATION_DEFAULTS };

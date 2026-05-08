/**
 * Swap Validation Utilities
 * 
 * Provides validation logic for shift swap compatibility, rate limiting,
 * and match scoring algorithms for the ShiftGenie platform.
 */

import { PrismaClient, Shift, User, SwapOffer, ShiftStatus } from '@prisma/client';

const prisma = new PrismaClient();

// Types for validation results
export interface ValidationResult {
  valid: boolean;
  reasons: string[];
}

export interface MatchScoreResult {
  score: number;
  breakdown: {
    durationMatch: number;
    sameUnit: number;
    sameDate: number;
    samePayTier: number;
  };
}

export interface RateLimitResult {
  allowed: boolean;
  reason?: string;
  nextAvailableAt?: Date;
}

// Default flexibility settings
const DEFAULT_HOUR_FLEXIBILITY = 0.5; // 30 minutes
const MAX_ACTIVE_REQUESTS = 3;
const SWAP_COOLDOWN_HOURS = 24;
const SAME_PAIR_BLOCK_DAYS = 7;

// Scoring weights
const SCORE_WEIGHTS = {
  durationMatch: 40,
  sameUnit: 30,
  sameDate: 20,
  samePayTier: 10,
};

/**
 * Validates if two shifts are compatible for swapping
 * 
 * @param shiftA - First shift to compare
 * @param shiftB - Second shift to compare
 * @param userA - User offering shiftA
 * @param userB - User offering shiftB
 * @param hourFlexibility - Allowed hour difference (default 0.5 hours)
 * @returns ValidationResult with validity and reasons
 * 
 * @example
 * ```typescript
 * const result = validateSwapCompatibility(shiftA, shiftB, userA, userB);
 * if (!result.valid) {
 *   console.log('Incompatible:', result.reasons);
 * }
 * ```
 */
export async function validateSwapCompatibility(
  shiftA: Shift,
  shiftB: Shift,
  userA: User,
  userB: User,
  hourFlexibility: number = DEFAULT_HOUR_FLEXIBILITY
): Promise<ValidationResult> {
  const reasons: string[] = [];

  // 1. Validate hours match within flexibility
  const durationA = calculateDurationHours(shiftA.startTime, shiftA.endTime);
  const durationB = calculateDurationHours(shiftB.startTime, shiftB.endTime);
  const hourDifference = Math.abs(durationA - durationB);

  if (hourDifference > hourFlexibility) {
    reasons.push(
      `Hour mismatch: Shift A (${durationA.toFixed(1)}h) and Shift B (${durationB.toFixed(1)}h) ` +
      `exceed flexibility of ${hourFlexibility}h`
    );
  }

  // 2. Check unit compatibility (qualifiedUnits)
  const userAUnits = userA.qualifiedUnits || [];
  const userBUnits = userB.qualifiedUnits || [];

  // User A must be qualified for shift B's unit
  if (!userAUnits.includes(shiftB.unitCode)) {
    reasons.push(
      `User ${userA.name} is not qualified for unit ${shiftB.unitCode}`
    );
  }

  // User B must be qualified for shift A's unit
  if (!userBUnits.includes(shiftA.unitCode)) {
    reasons.push(
      `User ${userB.name} is not qualified for unit ${shiftA.unitCode}`
    );
  }

  // 3. Verify role requirements
  if (shiftA.requiredRole && shiftA.requiredRole !== userB.role) {
    reasons.push(
      `Role mismatch: Shift A requires ${shiftA.requiredRole}, user has ${userB.role}`
    );
  }

  if (shiftB.requiredRole && shiftB.requiredRole !== userA.role) {
    reasons.push(
      `Role mismatch: Shift B requires ${shiftB.requiredRole}, user has ${userA.role}`
    );
  }

  // 4. Check shift status
  if (shiftA.status !== ShiftStatus.AVAILABLE && shiftA.status !== ShiftStatus.RESERVED) {
    reasons.push(`Shift A is not available (status: ${shiftA.status})`);
  }

  if (shiftB.status !== ShiftStatus.AVAILABLE && shiftB.status !== ShiftStatus.RESERVED) {
    reasons.push(`Shift B is not available (status: ${shiftB.status})`);
  }

  // 5. Verify users are not the same
  if (userA.id === userB.id) {
    reasons.push('Cannot swap shifts with yourself');
  }

  // 6. Check for overlapping shifts
  const hasOverlap = await checkShiftOverlap(userA.id, shiftB.startTime, shiftB.endTime);
  if (hasOverlap) {
    reasons.push(`User ${userA.name} has overlapping shifts`);
  }

  const hasOverlapB = await checkShiftOverlap(userB.id, shiftA.startTime, shiftA.endTime);
  if (hasOverlapB) {
    reasons.push(`User ${userB.name} has overlapping shifts`);
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

/**
 * Calculates the duration in hours between two dates
 */
function calculateDurationHours(start: Date, end: Date): number {
  const diffMs = end.getTime() - start.getTime();
  return diffMs / (1000 * 60 * 60);
}

/**
 * Checks if a user has overlapping shifts
 */
async function checkShiftOverlap(
  userId: string,
  startTime: Date,
  endTime: Date
): Promise<boolean> {
  const overlappingShifts = await prisma.shift.count({
    where: {
      ownerId: userId,
      OR: [
        {
          // Shift starts during the new shift
          startTime: {
            gte: startTime,
            lt: endTime,
          },
        },
        {
          // Shift ends during the new shift
          endTime: {
            gt: startTime,
            lte: endTime,
          },
        },
        {
          // Shift completely contains the new shift
          startTime: { lte: startTime },
          endTime: { gte: endTime },
        },
      ],
    },
  });

  return overlappingShifts > 0;
}

/**
 * Checks rate limits for creating new swap requests
 * 
 * Limits:
 * - Max 3 active requests per user
 * - 24-hour cooldown after last completed swap
 * - 7-day block on swapping with the same user pair
 * 
 * @param userId - User to check rate limits for
 * @returns RateLimitResult with allowance status and reason if blocked
 */
export async function checkRateLimits(userId: string): Promise<RateLimitResult> {
  // 1. Check active request count
  const activeRequests = await prisma.swapOffer.count({
    where: {
      OR: [
        { requesterId: userId },
        { receiverId: userId },
      ],
      status: {
        in: ['PENDING', 'ACCEPTED'],
      },
    },
  });

  if (activeRequests >= MAX_ACTIVE_REQUESTS) {
    return {
      allowed: false,
      reason: `Maximum of ${MAX_ACTIVE_REQUESTS} active swap requests reached`,
    };
  }

  // 2. Check 24-hour cooldown after last swap
  const lastCompletedSwap = await prisma.swapOffer.findFirst({
    where: {
      OR: [
        { requesterId: userId },
        { receiverId: userId },
      ],
      status: 'ACCEPTED',
    },
    orderBy: {
      updatedAt: 'desc',
    },
  });

  if (lastCompletedSwap) {
    const cooldownEnd = new Date(lastCompletedSwap.updatedAt);
    cooldownEnd.setHours(cooldownEnd.getHours() + SWAP_COOLDOWN_HOURS);

    if (cooldownEnd > new Date()) {
      return {
        allowed: false,
        reason: `24-hour cooldown active. Next swap available at ${cooldownEnd.toISOString()}`,
        nextAvailableAt: cooldownEnd,
      };
    }
  }

  // 3. Check 7-day block on same-pair swaps
  // This is checked per-pair in the swap creation flow
  // Here we just verify the user isn't globally blocked

  return { allowed: true };
}

/**
 * Checks if a swap between two specific users is blocked (7-day rule)
 * 
 * @param userAId - First user ID
 * @param userBId - Second user ID
 * @returns Object with blocked status and unblock date if blocked
 */
export async function checkSamePairBlock(
  userAId: string,
  userBId: string
): Promise<{ blocked: boolean; unblockAt?: Date }> {
  const recentSwap = await prisma.swapOffer.findFirst({
    where: {
      OR: [
        { requesterId: userAId, receiverId: userBId },
        { requesterId: userBId, receiverId: userAId },
      ],
      status: 'ACCEPTED',
      updatedAt: {
        gte: new Date(Date.now() - SAME_PAIR_BLOCK_DAYS * 24 * 60 * 60 * 1000),
      },
    },
    orderBy: {
      updatedAt: 'desc',
    },
  });

  if (recentSwap) {
    const unblockAt = new Date(recentSwap.updatedAt);
    unblockAt.setDate(unblockAt.getDate() + SAME_PAIR_BLOCK_DAYS);
    return { blocked: true, unblockAt };
  }

  return { blocked: false };
}

/**
 * Calculates a match score between a requested shift and an offered shift
 * 
 * Scoring breakdown:
 * - Duration match: 40 points (exact match = full points, proportional otherwise)
 * - Same unit: 30 points
 * - Same date: 20 points
 * - Same pay tier: 10 points
 * 
 * @param requested - The shift being requested
 * @param offered - The shift being offered in exchange
 * @returns MatchScoreResult with total score and breakdown
 * 
 * @example
 * ```typescript
 * const score = calculateMatchScore(requestedShift, offeredShift);
 * if (score.score >= 80) {
 *   // High quality match
 * }
 * ```
 */
export function calculateMatchScore(
  requested: Shift,
  offered: Shift
): MatchScoreResult {
  const breakdown = {
    durationMatch: 0,
    sameUnit: 0,
    sameDate: 0,
    samePayTier: 0,
  };

  // 1. Duration match (40 points max)
  const requestedDuration = calculateDurationHours(requested.startTime, requested.endTime);
  const offeredDuration = calculateDurationHours(offered.startTime, offered.endTime);
  const durationDiff = Math.abs(requestedDuration - offeredDuration);
  
  // Full points for exact match, decreasing for differences up to 2 hours
  if (durationDiff === 0) {
    breakdown.durationMatch = SCORE_WEIGHTS.durationMatch;
  } else if (durationDiff <= 2) {
    breakdown.durationMatch = Math.round(
      SCORE_WEIGHTS.durationMatch * (1 - durationDiff / 2)
    );
  }

  // 2. Same unit (30 points)
  if (requested.unitCode === offered.unitCode) {
    breakdown.sameUnit = SCORE_WEIGHTS.sameUnit;
  }

  // 3. Same date (20 points)
  const requestedDate = new Date(requested.startTime).toDateString();
  const offeredDate = new Date(offered.startTime).toDateString();
  if (requestedDate === offeredDate) {
    breakdown.sameDate = SCORE_WEIGHTS.sameDate;
  }

  // 4. Same pay tier (10 points)
  if (requested.payTier === offered.payTier) {
    breakdown.samePayTier = SCORE_WEIGHTS.samePayTier;
  }

  const score = Object.values(breakdown).reduce((sum, val) => sum + val, 0);

  return {
    score,
    breakdown,
  };
}

/**
 * Gets a list of potential matches for a shift request
 * 
 * @param requestedShiftId - ID of the shift being requested
 * @param minScore - Minimum match score to include (default 50)
 * @param limit - Maximum number of results (default 10)
 * @returns Array of potential matches with scores
 */
export async function findPotentialMatches(
  requestedShiftId: string,
  minScore: number = 50,
  limit: number = 10
): Promise<Array<{ shift: Shift; score: number; breakdown: MatchScoreResult['breakdown'] }>> {
  const requestedShift = await prisma.shift.findUnique({
    where: { id: requestedShiftId },
  });

  if (!requestedShift) {
    throw new Error(`Shift ${requestedShiftId} not found`);
  }

  // Find available shifts that could be offered
  const availableShifts = await prisma.shift.findMany({
    where: {
      status: ShiftStatus.AVAILABLE,
      id: { not: requestedShiftId },
      // Within reasonable time range (±7 days)
      startTime: {
        gte: new Date(requestedShift.startTime.getTime() - 7 * 24 * 60 * 60 * 1000),
        lte: new Date(requestedShift.startTime.getTime() + 7 * 24 * 60 * 60 * 1000),
      },
    },
    take: 100, // Limit initial query for performance
  });

  // Score each potential match
  const scoredMatches = availableShifts.map((shift) => {
    const scoreResult = calculateMatchScore(requestedShift, shift);
    return {
      shift,
      score: scoreResult.score,
      breakdown: scoreResult.breakdown,
    };
  });

  // Filter by minimum score and sort by score descending
  return scoredMatches
    .filter((match) => match.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Validates that a user can request a specific shift
 * 
 * @param userId - User requesting the shift
 * @param shiftId - Shift being requested
 * @returns ValidationResult
 */
export async function validateShiftRequest(
  userId: string,
  shiftId: string
): Promise<ValidationResult> {
  const reasons: string[] = [];

  const [user, shift] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.shift.findUnique({ where: { id: shiftId } }),
  ]);

  if (!user) {
    return { valid: false, reasons: ['User not found'] };
  }

  if (!shift) {
    return { valid: false, reasons: ['Shift not found'] };
  }

  // Check user is qualified for the shift's unit
  const qualifiedUnits = user.qualifiedUnits || [];
  if (!qualifiedUnits.includes(shift.unitCode)) {
    reasons.push(`User not qualified for unit ${shift.unitCode}`);
  }

  // Check role requirements
  if (shift.requiredRole && shift.requiredRole !== user.role) {
    reasons.push(`Role requirement not met: ${shift.requiredRole} required`);
  }

  // Check shift is available
  if (shift.status !== ShiftStatus.AVAILABLE) {
    reasons.push(`Shift is not available (status: ${shift.status})`);
  }

  // Check for overlapping shifts
  const hasOverlap = await checkShiftOverlap(userId, shift.startTime, shift.endTime);
  if (hasOverlap) {
    reasons.push('User has overlapping shifts');
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

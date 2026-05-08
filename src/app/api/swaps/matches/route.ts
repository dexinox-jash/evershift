/**
 * ShiftGenie 2.0 - Swap Matches API Route
 * GET: Get smart matches for a shift
 * 
 * Scoring Algorithm:
 * - Duration match: 40 points (exact match = 40, within 1hr = 30, within 2hr = 20, within 4hr = 10)
 * - Unit match: 30 points (exact = 30, acceptable = 20, same facility = 10)
 * - Date proximity: 20 points (same day = 20, within flexibility = 15, within 7 days = 10)
 * - Pay tier: 10 points (same = 10, higher = 5)
 * 
 * @route /api/swaps/matches
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { swapMatchesQuerySchema } from '@/lib/validators/shiftSchema';
import { ShiftStatus, PayTier } from '@prisma/client';
import type { Prisma } from '@prisma/client';

// ============================================================================
// Types
// ============================================================================

type ApiResponse<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

interface MatchScore {
  shiftId: string;
  score: number;
  breakdown: {
    durationScore: number;
    unitScore: number;
    dateScore: number;
    payTierScore: number;
  };
  shift: {
    id: string;
    date: Date;
    startTime: Date;
    endTime: Date;
    durationHours: number;
    unitCode: string;
    shiftType: string;
    payTier: PayTier;
    requiredRole: string;
    owner: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
    };
    flexibility: Prisma.JsonValue;
  };
}

// ============================================================================
// Scoring Constants
// ============================================================================

const SCORING = {
  DURATION: {
    EXACT: 40,
    WITHIN_1HR: 30,
    WITHIN_2HR: 20,
    WITHIN_4HR: 10,
    NONE: 0,
  },
  UNIT: {
    EXACT: 30,
    ACCEPTABLE: 20,
    SAME_FACILITY: 10,
    NONE: 0,
  },
  DATE: {
    SAME_DAY: 20,
    WITHIN_FLEXIBILITY: 15,
    WITHIN_7_DAYS: 10,
    NONE: 0,
  },
  PAY_TIER: {
    SAME: 10,
    HIGHER: 5,
    LOWER: 0,
  },
};

// ============================================================================
// Scoring Functions
// ============================================================================

/**
 * Calculate duration match score
 */
function calculateDurationScore(sourceDuration: number, targetDuration: number): number {
  const diff = Math.abs(sourceDuration - targetDuration);
  
  if (diff === 0) return SCORING.DURATION.EXACT;
  if (diff <= 1) return SCORING.DURATION.WITHIN_1HR;
  if (diff <= 2) return SCORING.DURATION.WITHIN_2HR;
  if (diff <= 4) return SCORING.DURATION.WITHIN_4HR;
  return SCORING.DURATION.NONE;
}

/**
 * Calculate unit match score
 */
function calculateUnitScore(
  sourceUnit: string,
  targetUnit: string,
  sourceAcceptableUnits: string[]
): number {
  if (sourceUnit === targetUnit) return SCORING.UNIT.EXACT;
  if (sourceAcceptableUnits.includes(targetUnit)) return SCORING.UNIT.ACCEPTABLE;
  return SCORING.UNIT.SAME_FACILITY;
}

/**
 * Calculate date proximity score
 */
function calculateDateScore(
  sourceDate: Date,
  targetDate: Date,
  dateFlexibilityDays: number
): number {
  const diffMs = Math.abs(sourceDate.getTime() - targetDate.getTime());
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return SCORING.DATE.SAME_DAY;
  if (diffDays <= dateFlexibilityDays) return SCORING.DATE.WITHIN_FLEXIBILITY;
  if (diffDays <= 7) return SCORING.DATE.WITHIN_7_DAYS;
  return SCORING.DATE.NONE;
}

/**
 * Calculate pay tier score
 */
function calculatePayTierScore(sourceTier: PayTier, targetTier: PayTier): number {
  const tierValues: Record<PayTier, number> = {
    BASE: 1,
    WEEKEND_DAY: 2,
    WEEKEND_NIGHT: 3,
    HOLIDAY: 4,
  };
  
  if (sourceTier === targetTier) return SCORING.PAY_TIER.SAME;
  if (tierValues[targetTier] > tierValues[sourceTier]) return SCORING.PAY_TIER.HIGHER;
  return SCORING.PAY_TIER.LOWER;
}

/**
 * Calculate total match score for a candidate shift
 */
function calculateMatchScore(
  sourceShift: {
    durationHours: number;
    unitCode: string;
    date: Date;
    payTier: PayTier;
    flexibility: Prisma.JsonValue;
  },
  candidateShift: {
    id: string;
    durationHours: number;
    unitCode: string;
    date: Date;
    payTier: PayTier;
  }
): MatchScore['breakdown'] {
  const flexibility = sourceShift.flexibility as Record<string, unknown> | undefined;
  const acceptableUnits = (flexibility?.acceptableUnits as string[]) || [];
  const dateFlexibility = Number(flexibility?.dateFlexibilityDays || 0);

  return {
    durationScore: calculateDurationScore(sourceShift.durationHours, candidateShift.durationHours),
    unitScore: calculateUnitScore(sourceShift.unitCode, candidateShift.unitCode, acceptableUnits),
    dateScore: calculateDateScore(sourceShift.date, candidateShift.date, dateFlexibility),
    payTierScore: calculatePayTierScore(sourceShift.payTier, candidateShift.payTier),
  };
}

// ============================================================================
// GET Handler - Get Smart Matches
// ============================================================================

/**
 * GET /api/swaps/matches?shiftId=
 * 
 * Query Parameters:
 * - shiftId: ID of the shift to find matches for (required)
 * - maxResults: Maximum number of matches to return (default: 10)
 * 
 * Returns:
 * - Array of scored matches sorted by score descending
 * - Each match includes score breakdown and shift details
 */
export async function GET(request: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    // TODO: Implement rate limiting (20 requests per minute)
    
    // Authenticate user
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;

    // Parse and validate query parameters
    const { searchParams } = new URL(request.url);
    const queryResult = swapMatchesQuerySchema.safeParse({
      shiftId: searchParams.get('shiftId'),
      maxResults: searchParams.get('maxResults') || '10',
    });

    if (!queryResult.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid query parameters',
          details: queryResult.error.format()
        },
        { status: 400 }
      );
    }

    const { shiftId, maxResults } = queryResult.data;

    // Fetch the source shift
    const sourceShift = await prisma.shift.findUnique({
      where: { id: shiftId },
      include: {
        owner: {
          select: {
            id: true,
            facilityId: true,
          },
        },
        // flexibility field is scalar JSON, not a relation
      },
    });

    if (!sourceShift) {
      return NextResponse.json(
        { success: false, error: 'Shift not found' },
        { status: 404 }
      );
    }

    // Check ownership
    if (sourceShift.ownerId !== userId) {
      return NextResponse.json(
        { success: false, error: 'Forbidden - Can only find matches for your own shifts' },
        { status: 403 }
      );
    }

    // Check shift is available for swapping
    if (sourceShift.status !== ShiftStatus.AVAILABLE) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Shift not available',
          message: `Cannot find matches for shifts with status: ${sourceShift.status}`
        },
        { status: 409 }
      );
    }

    // Build where clause for candidate shifts
    const candidateWhere: Record<string, unknown> = {
      id: { not: shiftId },
      status: ShiftStatus.AVAILABLE,
      ownerId: { not: userId },
      facilityId: sourceShift.facilityId,
      requiredRole: sourceShift.requiredRole, // Match same role requirement
    };

    // Apply date flexibility filter if set
    const flexibility = sourceShift.flexibility as Record<string, unknown> | undefined;
    const dateFlexibilityDays = Number(flexibility?.dateFlexibilityDays || 0);
    if (dateFlexibilityDays > 0) {
      const minDate = new Date(sourceShift.date);
      minDate.setDate(minDate.getDate() - dateFlexibilityDays);
      
      const maxDate = new Date(sourceShift.date);
      maxDate.setDate(maxDate.getDate() + dateFlexibilityDays);
      
      candidateWhere.date = {
        gte: minDate,
        lte: maxDate,
      };
    } else {
      // Same date only if no flexibility
      candidateWhere.date = {
        gte: new Date(sourceShift.date.setHours(0, 0, 0, 0)),
        lte: new Date(sourceShift.date.setHours(23, 59, 59, 999)),
      };
    }

    // Apply unit filter based on flexibility
    const acceptableUnits = (flexibility?.acceptableUnits as string[]) || [];
    if (acceptableUnits.length > 0) {
      candidateWhere.OR = [
        { unitCode: sourceShift.unitCode },
        { unitCode: { in: acceptableUnits } },
      ];
    } else {
      candidateWhere.unitCode = sourceShift.unitCode;
    }

    // Apply shift type flexibility
    if (!(flexibility?.shiftTypeFlexibility as boolean)) {
      candidateWhere.shiftType = sourceShift.shiftType;
    }

    // Fetch candidate shifts
    const candidateShifts = await prisma.shift.findMany({
      where: candidateWhere,
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
        // flexibility field is scalar JSON, not a relation
      },
      take: maxResults * 3, // Fetch more to allow for scoring/filtering
    });

    // Calculate scores for each candidate
    const scoredMatches: MatchScore[] = candidateShifts.map((candidate) => {
      const breakdown = calculateMatchScore(
        {
          durationHours: sourceShift.durationHours,
          unitCode: sourceShift.unitCode,
          date: sourceShift.date,
          payTier: sourceShift.payTier,
          flexibility: sourceShift.flexibility,
        },
        {
          id: candidate.id,
          durationHours: candidate.durationHours,
          unitCode: candidate.unitCode,
          date: candidate.date,
          payTier: candidate.payTier,
        }
      );

      const totalScore = 
        breakdown.durationScore +
        breakdown.unitScore +
        breakdown.dateScore +
        breakdown.payTierScore;

      return {
        shiftId: candidate.id,
        score: totalScore,
        breakdown,
        shift: {
          id: candidate.id,
          date: candidate.date,
          startTime: candidate.startTime,
          endTime: candidate.endTime,
          durationHours: candidate.durationHours,
          unitCode: candidate.unitCode,
          shiftType: candidate.shiftType,
          payTier: candidate.payTier,
          requiredRole: candidate.requiredRole,
          owner: candidate.owner,
          flexibility: candidate.flexibility,
        },
      };
    });

    // Sort by score descending and filter out low scores
    const sortedMatches = scoredMatches
      .filter((match) => match.score > 20) // Minimum viable score
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults);

    return NextResponse.json(
      { 
        success: true, 
        data: {
          sourceShift: {
            id: sourceShift.id,
            date: sourceShift.date,
            startTime: sourceShift.startTime,
            endTime: sourceShift.endTime,
            durationHours: sourceShift.durationHours,
            unitCode: sourceShift.unitCode,
            shiftType: sourceShift.shiftType,
            payTier: sourceShift.payTier,
            flexibility: sourceShift.flexibility,
          },
          matches: sortedMatches,
          totalCandidates: candidateShifts.length,
          filteredMatches: sortedMatches.length,
        },
      },
      { status: 200 }
    );

  } catch (error) {
    console.error('[GET /api/swaps/matches] Error:', error);
    
    return NextResponse.json(
      { 
        success: false, 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

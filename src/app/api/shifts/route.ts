/**
 * ShiftGenie 2.0 - Shifts API Route
 * GET: List user's shifts + available shifts in facility
 * POST: Create new shift posting
 * 
 * @route /api/shifts
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { createShiftSchema, shiftListQuerySchema } from '@/lib/validators/shiftSchema';
import { ShiftStatus } from '@prisma/client';

// ============================================================================
// Types
// ============================================================================

type ApiResponse<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
};

// ============================================================================
// GET Handler - List Shifts
// ============================================================================

/**
 * GET /api/shifts
 * 
 * Query Parameters:
 * - status: Filter by shift status (optional)
 * - dateFrom: Filter shifts from this date (YYYY-MM-DD) (optional)
 * - dateTo: Filter shifts to this date (YYYY-MM-DD) (optional)
 * - unitCode: Filter by unit code (optional)
 * - includeOthers: Include other users' available shifts (default: false)
 * - page: Page number (default: 1)
 * - limit: Items per page (default: 20, max: 50)
 * 
 * Returns:
 * - User's shifts matching criteria
 * - Available shifts from other users in same facility (if includeOthers=true)
 * - Owner details included
 */
export async function GET(request: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    // TODO: Implement rate limiting (10 requests per minute)
    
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
    const queryResult = shiftListQuerySchema.safeParse({
      status: searchParams.get('status') || undefined,
      dateFrom: searchParams.get('dateFrom') || undefined,
      dateTo: searchParams.get('dateTo') || undefined,
      unitCode: searchParams.get('unitCode') || undefined,
      includeOthers: searchParams.get('includeOthers') || 'false',
      page: searchParams.get('page') || '1',
      limit: searchParams.get('limit') || '20',
    });

    if (!queryResult.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid query parameters',
          // Provide detailed validation errors
          details: queryResult.error.format()
        },
        { status: 400 }
      );
    }

    const { status, dateFrom, dateTo, unitCode, includeOthers, page, limit } = queryResult.data;

    // Get user's facility info for filtering
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { facilityId: true },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    // Build where clause for user's own shifts
    const userShiftsWhere: Record<string, unknown> = {
      ownerId: userId,
      status: { not: ShiftStatus.CANCELLED },
    };

    // Build where clause for others' shifts
    const othersShiftsWhere: Record<string, unknown> = {
      ownerId: { not: userId },
      status: ShiftStatus.AVAILABLE,
      facilityId: user.facilityId,
    };

    // Apply filters
    if (status) {
      userShiftsWhere.status = status;
      othersShiftsWhere.status = status;
    }

    if (dateFrom) {
      const dateFilter = { gte: new Date(dateFrom) };
      userShiftsWhere.date = { ...userShiftsWhere.date as Record<string, Date>, ...dateFilter };
      othersShiftsWhere.date = { ...othersShiftsWhere.date as Record<string, Date>, ...dateFilter };
    }

    if (dateTo) {
      const dateFilter = { lte: new Date(dateTo) };
      userShiftsWhere.date = { ...userShiftsWhere.date as Record<string, Date>, ...dateFilter };
      othersShiftsWhere.date = { ...othersShiftsWhere.date as Record<string, Date>, ...dateFilter };
    }

    if (unitCode) {
      userShiftsWhere.unitCode = unitCode;
      othersShiftsWhere.unitCode = unitCode;
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Fetch user's shifts
    const userShifts = await prisma.shift.findMany({
      where: userShiftsWhere,
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
        _count: {
          select: {
            receivedOffers: true,
            sentOffers: true,
          },
        },
      },
      orderBy: [
        { date: 'asc' },
        { startTime: 'asc' },
      ],
      skip,
      take: limit,
    });

    // Get total count for user's shifts
    const userShiftsTotal = await prisma.shift.count({
      where: userShiftsWhere,
    });

    // Fetch other users' available shifts if requested
    let otherShifts: typeof userShifts = [];
    let otherShiftsTotal = 0;

    if (includeOthers === 'true') {
      otherShifts = await prisma.shift.findMany({
        where: othersShiftsWhere,
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
          _count: {
            select: {
              receivedOffers: true,
              sentOffers: true,
            },
          },
        },
        orderBy: [
          { date: 'asc' },
          { startTime: 'asc' },
        ],
        skip,
        take: limit,
      });

      otherShiftsTotal = await prisma.shift.count({
        where: othersShiftsWhere,
      });
    }

    // Combine and format results
    const allShifts = [...userShifts, ...otherShifts];
    const total = userShiftsTotal + otherShiftsTotal;
    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      success: true,
      data: {
        myShifts: userShifts,
        availableShifts: includeOthers === 'true' ? otherShifts : undefined,
      },
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    }, { status: 200 });

  } catch (error) {
    console.error('[GET /api/shifts] Error:', error);
    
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

// ============================================================================
// POST Handler - Create Shift
// ============================================================================

/**
 * POST /api/shifts
 * 
 * Body Parameters:
 * - date: Shift date (YYYY-MM-DD)
 * - startTime: Start time (HH:MM)
 * - endTime: End time (HH:MM)
 * - unitCode: Unit code (2-10 uppercase alphanumeric chars)
 * - shiftType: Type of shift (DAY, EVENING, NIGHT, etc.)
 * - requiredRole: Required role (RN, LPN, CNA, etc.)
 * - payTier: Pay tier (STANDARD, PREMIUM, etc.) - optional, defaults to STANDARD
 * - flexibility: Flexibility options - optional
 *   - acceptableUnits: Array of acceptable unit codes (max 3)
 *   - dateFlexibilityDays: Days of flexibility (0-7)
 *   - shiftTypeFlexibility: Whether shift type is flexible
 * 
 * Business Rules:
 * - Max 3 active (AVAILABLE) requests per user
 * - Duration hours calculated automatically
 * - Status set to AVAILABLE
 * 
 * Returns:
 * - Created shift with owner details
 */
export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    // TODO: Implement rate limiting (5 requests per minute)
    
    // Authenticate user
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;

    // Parse and validate request body
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON in request body' },
        { status: 400 }
      );
    }

    const validationResult = createShiftSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Validation failed',
          details: validationResult.error.format()
        },
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // Get user's facility info
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { 
        facilityId: true,
        _count: {
          select: {
            ownedShifts: {
              where: {
                status: ShiftStatus.AVAILABLE,
              },
            },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    if (!user.facilityId) {
      return NextResponse.json(
        { success: false, error: 'User must be assigned to a facility' },
        { status: 400 }
      );
    }

    // Enforce max 3 active requests per user
    const activeShiftCount = user._count.ownedShifts;
    if (activeShiftCount >= 3) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Maximum active shift limit reached',
          message: 'You can only have 3 active shift postings at a time'
        },
        { status: 429 }
      );
    }

    // Calculate duration hours
    const [startHour, startMin] = String(data.startTime).split(':').map(Number);
    const [endHour, endMin] = String(data.endTime).split(':').map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    const durationMinutes = endMinutes - startMinutes;
    const durationHours = Math.round((durationMinutes / 60) * 100) / 100;

    // Create shift
    const shift = await prisma.shift.create({
      data: {
        date: new Date(String(data.date)),
        startTime: String(data.startTime),
        endTime: String(data.endTime),
        durationHours,
        unitCode: String(data.unitCode),
        shiftType: data.shiftType as import('@prisma/client').ShiftType,
        requiredRole: data.requiredRole as string,
        payTier: data.payTier as import('@prisma/client').PayTier,
        status: ShiftStatus.AVAILABLE,
        ownerId: userId,
        facilityId: user.facilityId,
        flexibility: data.flexibility ? data.flexibility as import('@prisma/client').Prisma.InputJsonValue : undefined,
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
      },
    });

    return NextResponse.json(
      { 
        success: true, 
        data: shift,
        message: 'Shift created successfully'
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('[POST /api/shifts] Error:', error);
    
    // Handle Prisma unique constraint errors
    if (error instanceof Error && error.message.includes('Unique constraint')) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Duplicate shift',
          message: 'A shift with these details already exists'
        },
        { status: 409 }
      );
    }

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

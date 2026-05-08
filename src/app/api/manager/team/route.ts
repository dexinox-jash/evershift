/**
 * GET /api/manager/team
 * List all team members in manager's facility
 * Query params: role, status, search, page, limit
 * Returns team member profiles with shift counts, coin balances, active requests
 * NOTE: Uses available schema fields; some fields stubbed pending schema updates
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireManager } from '@/lib/auth/middleware';
import { teamQuerySchema } from '@/lib/validators/managerSchema';
import { OfferStatus } from '@prisma/client';

interface TeamMemberResponse {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: string;
  status: string;
  coinBalance: number;
  qualifiedUnits: string[];
  joinedAt: Date;
  stats: {
    totalShifts: number;
    upcomingShifts: number;
    completedShifts: number;
    activeRequests: number;
    weeklyHours: number;
  };
  burnoutWarning: boolean;
}

interface ApiResponse {
  success: boolean;
  data?: TeamMemberResponse[];
  error?: string;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function GET(request: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    // Verify manager authentication
    const authResult = await requireManager(request);
    if (!authResult.success) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      );
    }

    const { facilityId } = authResult;

    // Parse and validate query parameters
    const { searchParams } = new URL(request.url);
    const queryResult = teamQuerySchema.safeParse({
      role: searchParams.get('role') || undefined,
      status: searchParams.get('status') || undefined,
      search: searchParams.get('search') || undefined,
      page: searchParams.get('page') || undefined,
      limit: searchParams.get('limit') || undefined,
    });

    if (!queryResult.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid query parameters' },
        { status: 400 }
      );
    }

    const { role, search, page, limit } = queryResult.data;
    const skip = (page - 1) * limit;

    // Build where clause (status field not in schema yet)
    const whereClause: Record<string, unknown> = {
      facilityId,
      ...(role && { role }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    // Get total count
    const total = await prisma.user.count({ where: whereClause });

    // Calculate date range for weekly hours
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    // Fetch team members with stats using available schema fields
    const teamMembers = await prisma.user.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        shiftCoins: true,
        qualifiedUnits: true,
        createdAt: true,
        ownedShifts: {
          select: {
            id: true,
            startTime: true,
            endTime: true,
            status: true,
          },
        },
        sentSwapOffers: {
          where: {
            status: OfferStatus.PENDING,
          },
          select: { id: true },
        },
        receivedSwapOffers: {
          where: {
            status: OfferStatus.PENDING,
          },
          select: { id: true },
        },
      },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
      skip,
      take: limit,
    });

    // Format response with calculated stats
    const formattedMembers: TeamMemberResponse[] = teamMembers.map((member) => {
      // Calculate shift stats
      const totalShifts = member.ownedShifts.length;
      const upcomingShifts = member.ownedShifts.filter((s) => s.startTime > now).length;
      const completedShifts = member.ownedShifts.filter((s) => s.startTime <= now).length;

      // Calculate weekly hours
      const weeklyShifts = member.ownedShifts.filter(
        (s) => s.startTime >= weekStart && s.startTime < weekEnd
      );
      const weeklyHours = weeklyShifts.reduce((total, shift) => {
        const hours =
          (shift.endTime.getTime() - shift.startTime.getTime()) / (1000 * 60 * 60);
        return total + hours;
      }, 0);

      // Count active requests (both sent and received)
      const activeRequests =
        member.sentSwapOffers.length + member.receivedSwapOffers.length;

      // Burnout warning: more than 40 hours per week
      const burnoutWarning = weeklyHours > 40;

      return {
        id: member.id,
        name: member.name,
        email: member.email,
        image: member.image,
        role: member.role,
        status: 'ACTIVE', // stub - status field not in schema yet
        coinBalance: member.shiftCoins,
        qualifiedUnits: member.qualifiedUnits || [],
        joinedAt: member.createdAt,
        stats: {
          totalShifts,
          upcomingShifts,
          completedShifts,
          activeRequests,
          weeklyHours: Math.round(weeklyHours * 10) / 10,
        },
        burnoutWarning,
      };
    });

    return NextResponse.json({
      success: true,
      data: formattedMembers,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error fetching team members:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

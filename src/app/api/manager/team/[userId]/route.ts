/**
 * GET /api/manager/team/[userId]
 * Get single team member details
 *
 * PUT /api/manager/team/[userId]
 * Update team member (qualifiedUnits, role, status, maxWeeklyHours)
 * Manager cannot demote themselves
 * NOTE: Stubbed implementation - several fields need to be added to schema
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireManager } from '@/lib/auth/middleware';
import { updateTeamMemberSchema } from '@/lib/validators/managerSchema';
import { UserRole, OfferStatus } from '@prisma/client';

interface RouteParams {
  params: {
    userId: string;
  };
}

interface ApiResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

// GET - Fetch single team member details
export async function GET(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse>> {
  try {
    const { userId } = params;

    // Verify manager authentication
    const authResult = await requireManager(request);
    if (!authResult.success) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      );
    }

    const { facilityId } = authResult;

    // Fetch team member with available fields from schema
    const member = await prisma.user.findFirst({
      where: {
        id: userId,
        facilityId,
      },
      include: {
        ownedShifts: {
          orderBy: { startTime: 'desc' },
          take: 10,
          select: {
            id: true,
            startTime: true,
            endTime: true,
            unitCode: true,
            requiredRole: true,
            status: true,
          },
        },
        sentSwapOffers: {
          select: {
            id: true,
            status: true,
          },
        },
        receivedSwapOffers: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!member) {
      return NextResponse.json(
        { success: false, error: 'Team member not found' },
        { status: 404 }
      );
    }

    // Calculate date ranges
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);

    // Calculate hours
    const weeklyShifts = member.ownedShifts.filter(
      (s) => s.startTime >= weekStart && s.startTime < new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000)
    );
    const weeklyHours = weeklyShifts.reduce((total, shift) => {
      const hours =
        (shift.endTime.getTime() - shift.startTime.getTime()) / (1000 * 60 * 60);
      return total + hours;
    }, 0);

    // Calculate swap success rate
    const allSwaps = [...member.sentSwapOffers, ...member.receivedSwapOffers];
    const completedSwaps = allSwaps.filter(
      (s) => s.status === OfferStatus.ACCEPTED
    ).length;
    const swapSuccessRate =
      allSwaps.length > 0 ? Math.round((completedSwaps / allSwaps.length) * 100) : 0;

    // Count active requests
    const activeRequests = allSwaps.filter(
      (s) => s.status === OfferStatus.PENDING
    ).length;

    const upcomingShifts = member.ownedShifts.filter((s) => s.startTime > now).length;
    const completedShifts = member.ownedShifts.filter((s) => s.startTime <= now).length;

    // Get total shift count
    const totalShifts = await prisma.shift.count({
      where: { ownerId: userId },
    });

    // Build response with available fields
    // TODO: Add missing fields to schema: status, shiftCoins (instead of coinBalance), 
    // maxWeeklyHours, lastActiveAt, phone, bio, certifications, preferences
    const response = {
      id: member.id,
      name: member.name,
      email: member.email,
      image: member.image,
      role: member.role,
      status: 'ACTIVE', // stub
      coinBalance: member.shiftCoins,
      qualifiedUnits: member.qualifiedUnits || [],
      maxWeeklyHours: null, // stub
      joinedAt: member.createdAt,
      lastActiveAt: null, // stub
      profile: {
        phone: null, // stub
        bio: null, // stub
        certifications: [], // stub
        preferences: {}, // stub
      },
      stats: {
        totalShifts,
        upcomingShifts,
        completedShifts,
        activeRequests,
        weeklyHours: Math.round(weeklyHours * 10) / 10,
        monthlyHours: 0, // stub
        swapSuccessRate,
      },
      recentShifts: member.ownedShifts.map(s => ({
        id: s.id,
        startTime: s.startTime,
        endTime: s.endTime,
        unit: s.unitCode,
        role: s.requiredRole,
        status: s.status,
      })),
      burnoutWarning: weeklyHours > 40,
    };

    return NextResponse.json({
      success: true,
      data: response,
    });
  } catch (error) {
    console.error('Error fetching team member:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - Update team member
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse>> {
  try {
    const { userId } = params;

    // Verify manager authentication
    const authResult = await requireManager(request);
    if (!authResult.success) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      );
    }

    const { user: manager, facilityId } = authResult;

    // Validate request body
    const body = await request.json();
    const validationResult = updateTeamMemberSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid request body' },
        { status: 400 }
      );
    }

    const { qualifiedUnits, role } = validationResult.data;

    // Fetch the team member
    const member = await prisma.user.findFirst({
      where: {
        id: userId,
        facilityId,
      },
    });

    if (!member) {
      return NextResponse.json(
        { success: false, error: 'Team member not found' },
        { status: 404 }
      );
    }

    // Prevent manager from demoting themselves
    if (userId === manager.id && role && role !== UserRole.MANAGER) {
      return NextResponse.json(
        { success: false, error: 'You cannot demote yourself from manager role' },
        { status: 403 }
      );
    }

    // Build update data
    const updateData: Record<string, unknown> = {};

    if (qualifiedUnits !== undefined) {
      updateData.qualifiedUnits = qualifiedUnits;
    }

    if (role !== undefined) {
      updateData.role = role;
    }

    // TODO: Add support for status, maxWeeklyHours, coinBalance when fields are added to schema

    // Update the team member
    await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      data: { updated: true },
    });
  } catch (error) {
    console.error('Error updating team member:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

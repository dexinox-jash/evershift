/**
 * ShiftGenie 2.0 - Single Shift API Route
 * GET: Get single shift with owner and offers
 * PUT: Edit shift (only if not RESERVED or PENDING_APPROVAL)
 * DELETE: Remove shift posting (soft delete - set status to CANCELLED)
 * 
 * @route /api/shifts/[id]
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { updateShiftSchema, shiftIdParamSchema } from '@/lib/validators/shiftSchema';
import { ShiftStatus } from '@prisma/client';

// ============================================================================
// Types
// ============================================================================

type ApiResponse<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

interface RouteParams {
  params: {
    id: string;
  };
}

// ============================================================================
// GET Handler - Get Single Shift
// ============================================================================

/**
 * GET /api/shifts/[id]
 * 
 * Returns:
 * - Shift details
 * - Owner information
 * - Associated offers (as requester or receiver)
 * - Flexibility settings
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse>> {
  try {
    // TODO: Implement rate limiting (30 requests per minute)
    
    // Authenticate user
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Validate shift ID
    const idValidation = shiftIdParamSchema.safeParse({ id: params.id });
    if (!idValidation.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid shift ID format' },
        { status: 400 }
      );
    }

    const shiftId = idValidation.data.id;

    // Fetch shift with related data
    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
        receivedOffers: {
          where: {
            status: { not: 'DECLINED' },
          },
          include: {
            sender: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
        sentOffers: {
          where: {
            status: { not: 'DECLINED' },
          },
          include: {
            receiver: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!shift) {
      return NextResponse.json(
        { success: false, error: 'Shift not found' },
        { status: 404 }
      );
    }

    // Check if user has permission to view this shift
    // Users can view their own shifts and AVAILABLE shifts from others
    const userId = session.user.id;
    if (shift.ownerId !== userId && shift.status !== ShiftStatus.AVAILABLE) {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { success: true, data: shift },
      { status: 200 }
    );

  } catch (error) {
    console.error(`[GET /api/shifts/${params.id}] Error:`, error);
    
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
// PUT Handler - Update Shift
// ============================================================================

/**
 * PUT /api/shifts/[id]
 * 
 * Body Parameters (all optional):
 * - date: Shift date (YYYY-MM-DD)
 * - startTime: Start time (HH:MM)
 * - endTime: End time (HH:MM)
 * - unitCode: Unit code
 * - shiftType: Type of shift
 * - requiredRole: Required role
 * - payTier: Pay tier
 * - flexibility: Flexibility options (null to remove)
 * 
 * Business Rules:
 * - Only owner can edit
 * - Cannot edit if status is RESERVED or PENDING_APPROVAL
 * - Duration hours recalculated if times change
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse>> {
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

    // Validate shift ID
    const idValidation = shiftIdParamSchema.safeParse({ id: params.id });
    if (!idValidation.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid shift ID format' },
        { status: 400 }
      );
    }

    const shiftId = idValidation.data.id;

    // Fetch existing shift
    const existingShift = await prisma.shift.findUnique({
      where: { id: shiftId },
    });

    if (!existingShift) {
      return NextResponse.json(
        { success: false, error: 'Shift not found' },
        { status: 404 }
      );
    }

    // Check ownership
    if (existingShift.ownerId !== userId) {
      return NextResponse.json(
        { success: false, error: 'Forbidden - You can only edit your own shifts' },
        { status: 403 }
      );
    }

    // Check if shift can be edited
    const nonEditableStatuses: ShiftStatus[] = [ShiftStatus.RESERVED, ShiftStatus.PENDING_APPROVAL];
    if (nonEditableStatuses.includes(existingShift.status)) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Cannot edit shift',
          message: `Shifts with status ${existingShift.status} cannot be edited`
        },
        { status: 409 }
      );
    }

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

    const validationResult = updateShiftSchema.safeParse(body);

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

    // Calculate new duration if times changed
    let durationHours = existingShift.durationHours;
    
    if (data.startTime || data.endTime) {
      // Parse new times if provided, otherwise use existing
      const parseTimeString = (timeStr: unknown): number => {
        const time = String(timeStr);
        const [hours, mins] = time.split(':').map(Number);
        return hours * 60 + mins;
      };
      
      const startMinutes = data.startTime 
        ? parseTimeString(data.startTime)
        : existingShift.startTime.getHours() * 60 + existingShift.startTime.getMinutes();
      const endMinutes = data.endTime
        ? parseTimeString(data.endTime)
        : existingShift.endTime.getHours() * 60 + existingShift.endTime.getMinutes();
      
      const durationMinutes = endMinutes - startMinutes;
      durationHours = Math.round((durationMinutes / 60) * 100) / 100;
    }

    // Build update data
    const updateData: Record<string, unknown> = {};
    
    if (data.date) updateData.date = new Date(String(data.date));
    if (data.startTime) updateData.startTime = String(data.startTime);
    if (data.endTime) updateData.endTime = String(data.endTime);
    if (data.startTime || data.endTime) updateData.durationHours = durationHours;
    if (data.unitCode) updateData.unitCode = data.unitCode;
    if (data.shiftType) updateData.shiftType = data.shiftType;
    if (data.requiredRole) updateData.requiredRole = data.requiredRole;
    if (data.payTier) updateData.payTier = data.payTier;

    // Handle flexibility update - stored as JSON on Shift model
    if (data.flexibility === null) {
      updateData.flexibility = null;
    } else if (data.flexibility) {
      updateData.flexibility = data.flexibility;
    }

    // Update shift
    const updatedShift = await prisma.shift.update({
      where: { id: shiftId },
      data: updateData,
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
        data: updatedShift,
        message: 'Shift updated successfully'
      },
      { status: 200 }
    );

  } catch (error) {
    console.error(`[PUT /api/shifts/${params.id}] Error:`, error);
    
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
// DELETE Handler - Soft Delete Shift
// ============================================================================

/**
 * DELETE /api/shifts/[id]
 * 
 * Business Rules:
 * - Only owner can delete
 * - Soft delete - sets status to CANCELLED
 * - Cannot delete if status is PENDING_APPROVAL (must decline offers first)
 * - Releases any reservations
 */
export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse>> {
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

    // Validate shift ID
    const idValidation = shiftIdParamSchema.safeParse({ id: params.id });
    if (!idValidation.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid shift ID format' },
        { status: 400 }
      );
    }

    const shiftId = idValidation.data.id;

    // Fetch existing shift with offers
    const existingShift = await prisma.shift.findUnique({
      where: { id: shiftId },
      include: {
        receivedOffers: {
          where: {
            status: { in: ['PENDING'] },
          },
        },
        sentOffers: {
          where: {
            status: { in: ['PENDING'] },
          },
        },
      },
    });

    if (!existingShift) {
      return NextResponse.json(
        { success: false, error: 'Shift not found' },
        { status: 404 }
      );
    }

    // Check ownership
    if (existingShift.ownerId !== userId) {
      return NextResponse.json(
        { success: false, error: 'Forbidden - You can only delete your own shifts' },
        { status: 403 }
      );
    }

    // Check if shift can be deleted
    if (existingShift.status === ShiftStatus.PENDING_APPROVAL) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Cannot delete shift',
          message: 'You must decline pending offers before deleting this shift'
        },
        { status: 409 }
      );
    }

    // Use transaction to cancel shift and decline any pending offers
    await prisma.$transaction(async (tx) => {
      // Cancel the shift
      await tx.shift.update({
        where: { id: shiftId },
        data: {
          status: ShiftStatus.CANCELLED,
          reservationExpiresAt: null,
        },
      });

      // Decline any pending offers received
      for (const offer of existingShift.receivedOffers) {
        await tx.swapOffer.update({
          where: { id: offer.id },
          data: {
            status: 'DECLINED',
          },
        });

        // Release reservation on offered shift
        await tx.shift.update({
          where: { id: offer.offeredShiftId },
          data: {
            status: ShiftStatus.AVAILABLE,
            reservationExpiresAt: null,
          },
        });
      }

      // Decline any pending offers sent
      for (const offer of existingShift.sentOffers) {
        await tx.swapOffer.update({
          where: { id: offer.id },
          data: {
            status: 'DECLINED',
          },
        });

        // Release reservation on requested shift
        await tx.shift.update({
          where: { id: offer.requestedShiftId },
          data: {
            status: ShiftStatus.AVAILABLE,
            reservationExpiresAt: null,
          },
        });
      }
    });

    return NextResponse.json(
      { 
        success: true, 
        message: 'Shift cancelled successfully'
      },
      { status: 200 }
    );

  } catch (error) {
    console.error(`[DELETE /api/shifts/${params.id}] Error:`, error);
    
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

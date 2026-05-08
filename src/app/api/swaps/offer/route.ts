/**
 * ShiftGenie 2.0 - Swap Offer API Route
 * POST: Create SwapOffer
 * 
 * Business Rules:
 * - Both shifts must be AVAILABLE
 * - Requester must own the offered shift
 * - Receiver must own the requested shift
 * - Cannot offer to swap with yourself
 * - Sets both shifts to RESERVED
 * - Sets expiresAt on offer to now + 12 hours
 * - Creates notification for receiver
 * 
 * @route /api/swaps/offer
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { createSwapOfferSchema } from '@/lib/validators/swapOfferSchema';
import { ShiftStatus, NotifType } from '@prisma/client';

// ============================================================================
// Types
// ============================================================================

type ApiResponse<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

// ============================================================================
// POST Handler - Create Swap Offer
// ============================================================================

/**
 * POST /api/swaps/offer
 * 
 * Body Parameters:
 * - requestedShiftId: ID of the shift being requested (owned by receiver)
 * - offeredShiftId: ID of the shift being offered (owned by requester)
 * 
 * Business Rules:
 * - Both shifts must have status AVAILABLE
 * - Requester must own offeredShift
 * - Receiver must own requestedShift
 * - Cannot swap with yourself
 * - Sets both shifts to RESERVED status
 * - Sets expiresAt on offer to now + 12 hours
 * - Creates notification for receiver
 * 
 * Returns:
 * - Created swap offer with shift details
 */
export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    // TODO: Implement rate limiting (5 offers per minute per user)
    
    // Authenticate user
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const requesterId = session.user.id;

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

    const validationResult = createSwapOfferSchema.safeParse(body);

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

    const { requestedShiftId, offeredShiftId } = validationResult.data;

    // Fetch both shifts with owner details in a single query
    const shifts = await prisma.shift.findMany({
      where: {
        id: { in: [requestedShiftId, offeredShiftId] },
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Validate shifts exist
    const requestedShift = shifts.find((s) => s.id === requestedShiftId);
    const offeredShift = shifts.find((s) => s.id === offeredShiftId);

    if (!requestedShift) {
      return NextResponse.json(
        { success: false, error: 'Requested shift not found' },
        { status: 404 }
      );
    }

    if (!offeredShift) {
      return NextResponse.json(
        { success: false, error: 'Offered shift not found' },
        { status: 404 }
      );
    }

    // Validate ownership
    if (offeredShift.ownerId !== requesterId) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Forbidden',
          message: 'You can only offer shifts that you own'
        },
        { status: 403 }
      );
    }

    if (requestedShift.ownerId === requesterId) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid offer',
          message: 'Cannot request to swap with your own shift'
        },
        { status: 400 }
      );
    }

    // Validate shift statuses
    if (requestedShift.status !== ShiftStatus.AVAILABLE) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Shift not available',
          message: `Requested shift is ${requestedShift.status.toLowerCase()}`
        },
        { status: 409 }
      );
    }

    if (offeredShift.status !== ShiftStatus.AVAILABLE) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Shift not available',
          message: `Your shift is ${offeredShift.status.toLowerCase()}`
        },
        { status: 409 }
      );
    }

    // Check for existing pending offers between these shifts
    const existingOffer = await prisma.swapOffer.findFirst({
      where: {
        OR: [
          {
            requestedShiftId,
            offeredShiftId,
            status: { in: ['PENDING'] },
          },
          {
            requestedShiftId: offeredShiftId,
            offeredShiftId: requestedShiftId,
            status: { in: ['PENDING'] },
          },
        ],
      },
    });

    if (existingOffer) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Duplicate offer',
          message: 'An offer already exists between these shifts'
        },
        { status: 409 }
      );
    }

    // Calculate offer expiration (12 hours from now)
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 12);

    const receiverId = requestedShift.ownerId;

    // Use transaction to create offer, reserve shifts, and create notification
    const swapOffer = await prisma.$transaction(async (tx) => {
      // Create the swap offer
      const offer = await tx.swapOffer.create({
        data: {
          requestedShiftId,
          offeredShiftId,
          requesterId,
          responderId: receiverId,
          senderId: requesterId,
          receiverId,
          status: 'PENDING',
          expiresAt,
        },
        include: {
          requestedShift: {
            include: {
              owner: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
          offeredShift: {
            include: {
              owner: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
          sender: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          receiver: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      // Reserve both shifts
      await tx.shift.update({
        where: { id: requestedShiftId },
        data: {
          status: ShiftStatus.RESERVED,
          reservationExpiresAt: expiresAt,
        },
      });

      await tx.shift.update({
        where: { id: offeredShiftId },
        data: {
          status: ShiftStatus.RESERVED,
          reservationExpiresAt: expiresAt,
        },
      });

      // Create notification for receiver
      const requesterName = offer.sender.name || offer.sender.email;
      const formattedDate = new Date(offeredShift.date).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });

      await tx.notification.create({
        data: {
          userId: receiverId,
          type: NotifType.OFFER_RECEIVED,
          title: 'New Swap Request',
          message: `${requesterName} wants to swap shifts with you. They offered a ${offeredShift.shiftType.toLowerCase()} shift on ${formattedDate}.`,
          data: {
            offerId: offer.id,
            requestedShiftId,
            offeredShiftId,
            requesterId,
          },
        },
      });

      return offer;
    });

    return NextResponse.json(
      { 
        success: true, 
        data: swapOffer,
        message: 'Swap offer created successfully'
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('[POST /api/swaps/offer] Error:', error);
    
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

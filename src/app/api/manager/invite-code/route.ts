/**
 * POST /api/manager/invite-code
 * Regenerate facility invite code
 * Returns new code
 * NOTE: Stubbed implementation - settings and auditLog models need to be added to schema
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireManager } from '@/lib/auth/middleware';

interface InviteCodeResponse {
  success: boolean;
  data?: {
    facilityId: string;
    inviteCode: string;
    previousCode: string | null;
    generatedAt: Date;
    expiresAt: Date;
  };
  error?: string;
}

// Generate a random invite code
function generateInviteCode(length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Removed confusing characters (0, O, 1, I)
  let code = '';
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function POST(request: NextRequest): Promise<NextResponse<InviteCodeResponse>> {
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

    // Fetch current facility
    const facility = await prisma.facility.findUnique({
      where: { id: facilityId },
      select: {
        id: true,
        inviteCode: true,
      },
    });

    if (!facility) {
      return NextResponse.json(
        { success: false, error: 'Facility not found' },
        { status: 404 }
      );
    }

    const previousCode = facility.inviteCode;

    // Generate new unique invite code
    let newCode: string;
    let attempts = 0;
    const maxAttempts = 10;

    do {
      newCode = generateInviteCode();
      attempts++;

      // Check if code already exists
      const existing = await prisma.facility.findFirst({
        where: {
          inviteCode: newCode,
          id: { not: facilityId },
        },
      });

      if (!existing) {
        break;
      }
    } while (attempts < maxAttempts);

    if (attempts >= maxAttempts) {
      return NextResponse.json(
        { success: false, error: 'Failed to generate unique invite code' },
        { status: 500 }
      );
    }

    // Calculate expiration (30 days from now)
    const generatedAt = new Date();
    const expiresAt = new Date(generatedAt);
    expiresAt.setDate(expiresAt.getDate() + 30);

    // Update facility with new invite code
    const updatedFacility = await prisma.facility.update({
      where: { id: facilityId },
      data: {
        inviteCode: newCode,
      },
    });

    // TODO: Log code regeneration to auditLog when model is added

    return NextResponse.json({
      success: true,
      data: {
        facilityId: updatedFacility.id,
        inviteCode: newCode,
        previousCode,
        generatedAt,
        expiresAt,
      },
    });
  } catch (error) {
    console.error('Error regenerating invite code:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

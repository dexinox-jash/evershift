/**
 * GET /api/manager/pending
 * List all pending approvals for manager's facility
 * Query params: tier (EMERGENCY/STANDARD/ROUTINE), page, limit
 * Returns swaps sorted by urgency (emergency first)
 * NOTE: Stubbed implementation - tier field and PENDING_MANAGER status need to be added to schema
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireManager } from '@/lib/auth/middleware';
import { pendingQuerySchema } from '@/lib/validators/managerSchema';
import { OfferStatus } from '@prisma/client';

type RequestTier = 'EMERGENCY' | 'STANDARD' | 'ROUTINE';

interface PendingSwapResponse {
  id: string;
  status: OfferStatus;
  tier: RequestTier;
  createdAt: Date;
  expiresAt: Date | null;
  // TODO: coinAmount field needs to be added to schema
  requester: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
  requestedShift: {
    id: string;
    startTime: Date;
    endTime: Date;
    unit: string;
    role: string;
  };
  offeredShift: {
    id: string;
    startTime: Date;
    endTime: Date;
    unit: string;
    role: string;
  } | null;
  hoursUntilShift: number;
  timeUntilExpiration: number | null;
}

interface ApiResponse {
  success: boolean;
  data?: PendingSwapResponse[];
  error?: string;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    countsByTier: {
      EMERGENCY: number;
      STANDARD: number;
      ROUTINE: number;
    };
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

    // Parse and validate query parameters
    const { searchParams } = new URL(request.url);
    const queryResult = pendingQuerySchema.safeParse({
      tier: searchParams.get('tier') || undefined,
      page: searchParams.get('page') || undefined,
      limit: searchParams.get('limit') || undefined,
      sortBy: searchParams.get('sortBy') || undefined,
    });

    if (!queryResult.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid query parameters' },
        { status: 400 }
      );
    }

    const { page, limit } = queryResult.data as { page: number; limit: number };

    // TODO: Implement when tier field and PENDING_MANAGER status are added to schema
    // Required: swapOffer.tier, swapOffer.coinAmount, swapOffer.expiresAt

    return NextResponse.json({
      success: true,
      data: [],
      meta: {
        page,
        limit,
        total: 0,
        totalPages: 0,
        countsByTier: {
          EMERGENCY: 0,
          STANDARD: 0,
          ROUTINE: 0,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching pending approvals:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

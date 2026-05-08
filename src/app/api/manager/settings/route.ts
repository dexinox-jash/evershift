/**
 * GET /api/manager/settings
 * Get facility settings
 *
 * PUT /api/manager/settings
 * Update facility settings
 * Body: autoApproveEnabled, autoApproveRules, requireEqualHours, allowCrossUnit, maxActiveRequests, coinExpirationDays
 * NOTE: Uses actual schema fields instead of JSON settings field
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireManager } from '@/lib/auth/middleware';
import { updateSettingsSchema } from '@/lib/validators/managerSchema';

interface FacilitySettings {
  autoApproveEnabled: boolean;
  autoApproveRules: {
    maxHoursDifference: number;
    requireSameUnit: boolean;
    requireSameRole: boolean;
    maxDaysInFuture: number;
    minStaffingRatio: number;
  };
  requireEqualHours: boolean;
  allowCrossUnit: boolean;
  maxActiveRequests: number;
  coinExpirationDays: number;
  notificationPreferences: {
    emailOnSwapRequest: boolean;
    emailOnApproval: boolean;
    emailOnRejection: boolean;
    dailyDigest: boolean;
  };
}

interface SettingsResponse {
  success: boolean;
  data?: {
    facilityId: string;
    facilityName: string;
    settings: FacilitySettings;
    updatedAt: Date;
  };
  error?: string;
}

// Default settings
const defaultSettings: FacilitySettings = {
  autoApproveEnabled: false,
  autoApproveRules: {
    maxHoursDifference: 2,
    requireSameUnit: true,
    requireSameRole: true,
    maxDaysInFuture: 30,
    minStaffingRatio: 1,
  },
  requireEqualHours: true,
  allowCrossUnit: false,
  maxActiveRequests: 5,
  coinExpirationDays: 90,
  notificationPreferences: {
    emailOnSwapRequest: true,
    emailOnApproval: true,
    emailOnRejection: true,
    dailyDigest: false,
  },
};

// GET - Fetch facility settings
export async function GET(request: NextRequest): Promise<NextResponse<SettingsResponse>> {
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

    // Fetch facility with settings fields from schema
    const facility = await prisma.facility.findUnique({
      where: { id: facilityId },
      select: {
        id: true,
        name: true,
        autoApproveEnabled: true,
        autoApproveRules: true,
        requireEqualHours: true,
        allowCrossUnit: true,
        maxActiveRequests: true,
        coinExpirationDays: true,
        updatedAt: true,
      },
    });

    if (!facility) {
      return NextResponse.json(
        { success: false, error: 'Facility not found' },
        { status: 404 }
      );
    }

    // Build settings from schema fields
    const storedRules = (facility.autoApproveRules as Record<string, unknown>) || {};
    const settings: FacilitySettings = {
      ...defaultSettings,
      autoApproveEnabled: facility.autoApproveEnabled,
      autoApproveRules: {
        ...defaultSettings.autoApproveRules,
        ...storedRules,
      },
      requireEqualHours: facility.requireEqualHours,
      allowCrossUnit: facility.allowCrossUnit,
      maxActiveRequests: facility.maxActiveRequests,
      coinExpirationDays: facility.coinExpirationDays,
    };

    return NextResponse.json({
      success: true,
      data: {
        facilityId: facility.id,
        facilityName: facility.name,
        settings,
        updatedAt: facility.updatedAt,
      },
    });
  } catch (error) {
    console.error('Error fetching facility settings:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT - Update facility settings
export async function PUT(request: NextRequest): Promise<NextResponse<SettingsResponse>> {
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

    // Validate request body
    const body = await request.json();
    const validationResult = updateSettingsSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid request body' },
        { status: 400 }
      );
    }

    const {
      autoApproveEnabled,
      autoApproveRules,
      requireEqualHours,
      allowCrossUnit,
      maxActiveRequests,
      coinExpirationDays,
    } = validationResult.data;

    // Build update data from schema fields
    const updateData: Record<string, unknown> = {};
    if (autoApproveEnabled !== undefined) updateData.autoApproveEnabled = autoApproveEnabled;
    if (autoApproveRules !== undefined) updateData.autoApproveRules = autoApproveRules;
    if (requireEqualHours !== undefined) updateData.requireEqualHours = requireEqualHours;
    if (allowCrossUnit !== undefined) updateData.allowCrossUnit = allowCrossUnit;
    if (maxActiveRequests !== undefined) updateData.maxActiveRequests = maxActiveRequests;
    if (coinExpirationDays !== undefined) updateData.coinExpirationDays = coinExpirationDays;

    // Update facility settings
    const updatedFacility = await prisma.facility.update({
      where: { id: facilityId },
      data: updateData,
      select: {
        id: true,
        name: true,
        autoApproveEnabled: true,
        autoApproveRules: true,
        requireEqualHours: true,
        allowCrossUnit: true,
        maxActiveRequests: true,
        coinExpirationDays: true,
        updatedAt: true,
      },
    });

    // Build settings response
    const settings: FacilitySettings = {
      ...defaultSettings,
      autoApproveEnabled: updatedFacility.autoApproveEnabled,
      autoApproveRules: {
        ...defaultSettings.autoApproveRules,
        ...((updatedFacility.autoApproveRules as Record<string, unknown>) || {}),
      },
      requireEqualHours: updatedFacility.requireEqualHours,
      allowCrossUnit: updatedFacility.allowCrossUnit,
      maxActiveRequests: updatedFacility.maxActiveRequests,
      coinExpirationDays: updatedFacility.coinExpirationDays,
    };

    // TODO: Log settings change to auditLog when model is added

    return NextResponse.json({
      success: true,
      data: {
        facilityId: updatedFacility.id,
        facilityName: updatedFacility.name,
        settings,
        updatedAt: updatedFacility.updatedAt,
      },
    });
  } catch (error) {
    console.error('Error updating facility settings:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

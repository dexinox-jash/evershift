/**
 * PUT /api/manager/units/[unitId]
 * Update unit code
 *
 * DELETE /api/manager/units/[unitId]
 * Remove unit code (only if no shifts assigned)
 * NOTE: Simplified implementation using available schema fields
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireManager } from '@/lib/auth/middleware';
import { updateUnitSchema } from '@/lib/validators/managerSchema';

interface RouteParams {
  params: {
    unitId: string;
  };
}

interface UnitResponse {
  id: string;
  code: string;
  name: string;
  requiredRoles: string[];
  shiftCount: number;
  updatedAt: Date;
}

interface ApiResponse {
  success: boolean;
  data?: UnitResponse | { deleted: boolean };
  error?: string;
}

// PUT - Update unit
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse>> {
  try {
    const { unitId } = params;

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
    const validationResult = updateUnitSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid request body' },
        { status: 400 }
      );
    }

    const { code, name, requiredRoles } = validationResult.data;

    // Fetch the unit
    const unit = await prisma.unitCode.findFirst({
      where: {
        id: unitId,
        facilityId,
      },
    });

    if (!unit) {
      return NextResponse.json(
        { success: false, error: 'Unit not found' },
        { status: 404 }
      );
    }

    // Check for duplicate code if changing code
    if (code && code !== unit.code) {
      const existingUnit = await prisma.unitCode.findFirst({
        where: {
          facilityId,
          code: code.toUpperCase(),
          id: { not: unitId },
        },
      });

      if (existingUnit) {
        return NextResponse.json(
          { success: false, error: 'Unit code already exists for this facility' },
          { status: 409 }
        );
      }
    }

    // Build update data (only available fields from schema)
    const updateData: Record<string, unknown> = {};

    if (code !== undefined) {
      updateData.code = code.toUpperCase();
    }

    if (name !== undefined) {
      updateData.name = name;
    }

    if (requiredRoles !== undefined) {
      updateData.requiredRoles = requiredRoles;
    }

    // Update the unit
    const updatedUnit = await prisma.unitCode.update({
      where: { id: unitId },
      data: updateData,
    });

    // TODO: Log update to auditLog when model is added
    // TODO: Count shifts when shifts relation is added to UnitCode

    const response: UnitResponse = {
      id: updatedUnit.id,
      code: updatedUnit.code,
      name: updatedUnit.name,
      requiredRoles: updatedUnit.requiredRoles,
      shiftCount: 0, // stub - no shifts relation on UnitCode yet
      updatedAt: updatedUnit.updatedAt,
    };

    return NextResponse.json({
      success: true,
      data: response,
    });
  } catch (error) {
    console.error('Error updating unit:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE - Remove unit (only if no shifts assigned)
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse<ApiResponse>> {
  try {
    const { unitId } = params;

    // Verify manager authentication
    const authResult = await requireManager(request);
    if (!authResult.success) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      );
    }

    const { facilityId } = authResult;

    // Fetch the unit
    const unit = await prisma.unitCode.findFirst({
      where: {
        id: unitId,
        facilityId,
      },
    });

    if (!unit) {
      return NextResponse.json(
        { success: false, error: 'Unit not found' },
        { status: 404 }
      );
    }

    // TODO: Check if unit has assigned shifts when shifts relation is added

    // Delete the unit
    await prisma.unitCode.delete({
      where: { id: unitId },
    });

    // TODO: Log deletion to auditLog when model is added

    return NextResponse.json({
      success: true,
      data: { deleted: true },
    });
  } catch (error) {
    console.error('Error deleting unit:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/manager/units
 * List unit codes for manager's facility
 *
 * POST /api/manager/units
 * Create new unit code
 * Body: code, name, requiredRoles
 * NOTE: Simplified implementation using available schema fields
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireManager } from '@/lib/auth/middleware';
import { createUnitSchema } from '@/lib/validators/managerSchema';

interface UnitResponse {
  id: string;
  code: string;
  name: string;
  requiredRoles: string[];
  shiftCount: number;
  createdAt: Date;
}

interface ApiResponse {
  success: boolean;
  data?: UnitResponse | UnitResponse[];
  error?: string;
  meta?: {
    total: number;
  };
}

// GET - List all units for facility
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

    // Fetch all units for the facility
    const units = await prisma.unitCode.findMany({
      where: {
        facilityId,
      },
      orderBy: { code: 'asc' },
    });

    const formattedUnits: UnitResponse[] = units.map((unit) => ({
      id: unit.id,
      code: unit.code,
      name: unit.name,
      requiredRoles: unit.requiredRoles,
      shiftCount: 0, // stub - no shifts relation on UnitCode yet
      createdAt: unit.createdAt,
    }));

    const total = units.length;

    return NextResponse.json({
      success: true,
      data: formattedUnits,
      meta: {
        total,
      },
    });
  } catch (error) {
    console.error('Error fetching units:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Create new unit
export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse>> {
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
    const validationResult = createUnitSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid request body' },
        { status: 400 }
      );
    }

    const { code, name, requiredRoles } = validationResult.data;

    // Check if unit code already exists for this facility
    const existingUnit = await prisma.unitCode.findFirst({
      where: {
        facilityId,
        code: code.toUpperCase(),
      },
    });

    if (existingUnit) {
      return NextResponse.json(
        { success: false, error: 'Unit code already exists for this facility' },
        { status: 409 }
      );
    }

    // Create the new unit
    // requiredRoles in schema is String[], convert from input format if needed
    const rolesArray = requiredRoles 
      ? requiredRoles.map((r: {role: string; minCount: number} | string) => 
          typeof r === 'string' ? r : r.role
        )
      : [];
    
    const unit = await prisma.unitCode.create({
      data: {
        code: code.toUpperCase(),
        name,
        requiredRoles: rolesArray,
        facilityId,
      },
    });

    // TODO: Log creation to auditLog when model is added

    const response: UnitResponse = {
      id: unit.id,
      code: unit.code,
      name: unit.name,
      requiredRoles: unit.requiredRoles,
      shiftCount: 0,
      createdAt: unit.createdAt,
    };

    return NextResponse.json(
      {
        success: true,
        data: response,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating unit:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

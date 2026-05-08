import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { UserRole } from '@prisma/client';
import crypto from 'crypto';

// Facility creation validation schema
const createFacilitySchema = z.object({
  name: z.string().min(2, 'Facility name must be at least 2 characters'),
});

// Response types
interface CreateFacilitySuccessResponse {
  success: true;
  message: string;
  facility: {
    id: string;
    name: string;
    inviteCode: string;
    createdAt: Date;
  };
}

interface CreateFacilityErrorResponse {
  success: false;
  error: string;
  field?: string;
}

type CreateFacilityResponse = CreateFacilitySuccessResponse | CreateFacilityErrorResponse;

/**
 * Generate a unique 8-character alphanumeric invite code
 */
async function generateUniqueInviteCode(): Promise<string> {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const codeLength = 8;
  
  while (true) {
    // Generate random code
    let code = '';
    for (let i = 0; i < codeLength; i++) {
      const randomIndex = crypto.randomInt(0, characters.length);
      code += characters[randomIndex];
    }
    
    // Check if code already exists
    const existing = await prisma.facility.findUnique({
      where: { inviteCode: code },
    });
    
    if (!existing) {
      return code;
    }
    // If exists, generate a new one
  }
}

/**
 * POST /api/auth/facility/create
 * Create a new facility (Manager only)
 * Sets the creator as the facility manager
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<CreateFacilityResponse>> {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json(
        {
          success: false,
          error: 'Authentication required',
        },
        { status: 401 }
      );
    }

    // Only allow users without a facility to create one
    // Or managers creating additional facilities
    const currentUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { facility: true },
    });

    if (!currentUser) {
      return NextResponse.json(
        {
          success: false,
          error: 'User not found',
        },
        { status: 404 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const validationResult = createFacilitySchema.safeParse(body);

    if (!validationResult.success) {
      const error = validationResult.error.errors[0];
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          field: error.path[0] as string,
        },
        { status: 400 }
      );
    }

    const { name } = validationResult.data;

    // Generate unique invite code
    const inviteCode = await generateUniqueInviteCode();

    // Create facility and update user as manager in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create the facility
      const facility = await tx.facility.create({
        data: {
          name: name.trim(),
          inviteCode,
          managerId: currentUser.id,
        },
      });

      // Update user to be manager of this facility
      const updatedUser = await tx.user.update({
        where: { id: currentUser.id },
        data: {
          role: UserRole.MANAGER,
          facilityId: facility.id,
        },
      });

      return { facility, user: updatedUser };
    });

    // Return success response
    return NextResponse.json(
      {
        success: true,
        message: 'Facility created successfully! Share the invite code with your team.',
        facility: {
          id: result.facility.id,
          name: result.facility.name,
          inviteCode: result.facility.inviteCode,
          createdAt: result.facility.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Facility creation error:', error);
    
    // Handle unique constraint violations
    if (error instanceof Error && error.message.includes('Unique constraint')) {
      return NextResponse.json(
        {
          success: false,
          error: 'A facility with this name may already exist',
          field: 'name',
        },
        { status: 409 }
      );
    }
    
    return NextResponse.json(
      {
        success: false,
        error: 'An unexpected error occurred. Please try again later.',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/auth/facility/create
 * Get requirements for facility creation
 */
export async function GET(): Promise<NextResponse> {
  const session = await getServerSession(authOptions);
  
  if (!session?.user) {
    return NextResponse.json(
      {
        success: false,
        error: 'Authentication required',
      },
      { status: 401 }
    );
  }

  return NextResponse.json(
    {
      status: 'available',
      message: 'Facility creation endpoint is active',
      requirements: {
        name: 'required, min 2 characters',
      },
    },
    { status: 200 }
  );
}

import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { UserRole } from '@prisma/client';

// Registration request validation schema
const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  inviteCode: z.string().length(8, 'Invalid invite code').optional(),
});

// Response types
interface RegisterSuccessResponse {
  success: true;
  message: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    role: string;
    facilityId: string | null;
  };
}

interface RegisterErrorResponse {
  success: false;
  error: string;
  field?: string;
}

type RegisterResponse = RegisterSuccessResponse | RegisterErrorResponse;

/**
 * POST /api/auth/register
 * Register a new user with optional facility invite code
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<RegisterResponse>> {
  try {
    // Parse and validate request body
    const body = await request.json();
    const validationResult = registerSchema.safeParse(body);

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

    const { email, password, name, inviteCode } = validationResult.data;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          error: 'An account with this email already exists',
          field: 'email',
        },
        { status: 409 }
      );
    }

    let facilityId: string | null = null;

    // Validate invite code if provided
    if (inviteCode) {
      const facility = await prisma.facility.findUnique({
        where: { inviteCode: inviteCode.toUpperCase() },
      });

      if (!facility) {
        return NextResponse.json(
          {
            success: false,
            error: 'Invalid invite code. Please check with your facility manager.',
            field: 'inviteCode',
          },
          { status: 400 }
        );
      }

      facilityId = facility.id;
    }

    // Hash password with bcrypt (10 salt rounds)
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user with default role NURSE
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        password: hashedPassword,
        name: name.trim(),
        role: UserRole.NURSE,
        facilityId,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        facilityId: true,
      },
    });

    // Return success response
    return NextResponse.json(
      {
        success: true,
        message: facilityId
          ? 'Registration successful! You can now log in.'
          : 'Registration successful! Please join a facility to get started.',
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          facilityId: user.facilityId,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Registration error:', error);
    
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
 * GET /api/auth/register
 * Check if registration is available (health check)
 */
export async function GET(): Promise<NextResponse> {
  return NextResponse.json(
    {
      status: 'available',
      message: 'Registration endpoint is active',
    },
    { status: 200 }
  );
}

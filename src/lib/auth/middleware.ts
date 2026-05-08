/**
 * Authentication Middleware for ShiftGenie API Routes
 * Provides role-based access control for manager endpoints
 */

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { UserRole } from '@prisma/client';

interface AuthResult {
  success: true;
  user: {
    id: string;
    email: string;
    name: string | null;
    role: UserRole;
    facilityId: string | null;
  };
  facilityId: string;
}

interface AuthError {
  success: false;
  error: string;
  status: number;
}

type AuthCheckResult = AuthResult | AuthError;

/**
 * Extract and verify JWT token from request
 * Returns decoded user info or null if invalid
 */
async function verifyToken(request: NextRequest): Promise<{
  userId: string;
  email: string;
  role: UserRole;
  facilityId: string | null;
} | null> {
  try {
    // Get token from Authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return null;
    }

    const token = authHeader.substring(7);

    // In production, verify JWT signature here
    // For now, we'll use a simple session lookup
    const session = await prisma.session.findUnique({
      where: { sessionToken: token },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            facilityId: true,
          },
        },
      },
    });

    if (!session || session.expires < new Date()) {
      return null;
    }

    return {
      userId: session.user.id,
      email: session.user.email,
      role: session.user.role,
      facilityId: session.user.facilityId,
    };
  } catch (error) {
    console.error('Token verification error:', error);
    return null;
  }
}

/**
 * Require authentication - validates user is logged in
 */
export async function requireAuth(request: NextRequest): Promise<AuthCheckResult> {
  const tokenData = await verifyToken(request);

  if (!tokenData) {
    return {
      success: false,
      error: 'Unauthorized - valid authentication required',
      status: 401,
    };
  }

  // Fetch full user data
  const user = await prisma.user.findUnique({
    where: { id: tokenData.userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      facilityId: true,
    },
  });

  if (!user) {
    return {
      success: false,
      error: 'User not found',
      status: 401,
    };
  }

  if (!user.facilityId) {
    return {
      success: false,
      error: 'User is not associated with a facility',
      status: 403,
    };
  }

  return {
    success: true,
    user,
    facilityId: user.facilityId,
  };
}

/**
 * Require MANAGER role - validates user has manager permissions
 */
export async function requireManager(request: NextRequest): Promise<AuthCheckResult> {
  const authResult = await requireAuth(request);

  if (!authResult.success) {
    return authResult;
  }

  if (authResult.user.role !== UserRole.MANAGER && authResult.user.role !== UserRole.ADMIN) {
    return {
      success: false,
      error: 'Forbidden - manager role required',
      status: 403,
    };
  }

  return authResult;
}

/**
 * Require ADMIN role - validates user has admin permissions
 */
export async function requireAdmin(request: NextRequest): Promise<AuthCheckResult> {
  const authResult = await requireAuth(request);

  if (!authResult.success) {
    return authResult;
  }

  if (authResult.user.role !== UserRole.ADMIN) {
    return {
      success: false,
      error: 'Forbidden - admin role required',
      status: 403,
    };
  }

  return authResult;
}

/**
 * Require specific role(s) - validates user has one of the allowed roles
 */
export async function requireRole(
  request: NextRequest,
  allowedRoles: UserRole[]
): Promise<AuthCheckResult> {
  const authResult = await requireAuth(request);

  if (!authResult.success) {
    return authResult;
  }

  if (!allowedRoles.includes(authResult.user.role)) {
    return {
      success: false,
      error: `Forbidden - one of the following roles required: ${allowedRoles.join(', ')}`,
      status: 403,
    };
  }

  return authResult;
}

/**
 * Check if user belongs to facility
 */
export async function requireFacilityAccess(
  request: NextRequest,
  targetFacilityId: string
): Promise<AuthCheckResult> {
  const authResult = await requireAuth(request);

  if (!authResult.success) {
    return authResult;
  }

  if (authResult.facilityId !== targetFacilityId) {
    return {
      success: false,
      error: 'Forbidden - you do not have access to this facility',
      status: 403,
    };
  }

  return authResult;
}

/**
 * Optional authentication - returns user info if available, null otherwise
 * Does not reject the request if not authenticated
 */
export async function optionalAuth(request: NextRequest): Promise<{
  userId: string | null;
  role: UserRole | null;
  facilityId: string | null;
}> {
  const tokenData = await verifyToken(request);

  if (!tokenData) {
    return {
      userId: null,
      role: null,
      facilityId: null,
    };
  }

  return {
    userId: tokenData.userId,
    role: tokenData.role,
    facilityId: tokenData.facilityId,
  };
}

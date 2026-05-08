/**
 * ShiftGenie 2.0 - Notifications API Route
 * GET: Get user's notifications (paginated)
 * PUT: Mark notifications as read
 * 
 * @route /api/notifications
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { authOptions } from '@/lib/auth';
import { notificationListQuerySchema, markAsReadSchema } from '@/lib/validators/notificationSchema';

// ============================================================================
// Types
// ============================================================================

type ApiResponse<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
};

// ============================================================================
// GET Handler - List Notifications
// ============================================================================

/**
 * GET /api/notifications
 * 
 * Query Parameters:
 * - unreadOnly: Only return unread notifications (default: false)
 * - page: Page number (default: 1)
 * - limit: Items per page (default: 20, max: 50)
 * 
 * Returns:
 * - Paginated list of notifications
 * - Unread count
 */
export async function GET(request: NextRequest): Promise<NextResponse<ApiResponse>> {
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

    const userId = session.user.id;

    // Parse and validate query parameters
    const { searchParams } = new URL(request.url);
    const queryResult = notificationListQuerySchema.safeParse({
      unreadOnly: searchParams.get('unreadOnly') || 'false',
      page: searchParams.get('page') || '1',
      limit: searchParams.get('limit') || '20',
    });

    if (!queryResult.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid query parameters',
          details: queryResult.error.format()
        },
        { status: 400 }
      );
    }

    const { unreadOnly, page, limit } = queryResult.data;

    // Build where clause
    const where: Record<string, unknown> = {
      userId,
    };

    if (unreadOnly) {
      where.read = false;
    }

    // Calculate pagination
    const skip = (page - 1) * limit;

    // Fetch notifications and total count in parallel
    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: [
          { read: 'asc' }, // Unread first
          { createdAt: 'desc' }, // Newest first
        ],
        skip,
        take: limit,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({
        where: {
          userId,
          read: false,
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return NextResponse.json(
      { 
        success: true, 
        data: {
          notifications,
          unreadCount,
        },
        meta: {
          page,
          limit,
          total,
          totalPages,
          hasMore: page < totalPages,
        },
      },
      { status: 200 }
    );

  } catch (error) {
    console.error('[GET /api/notifications] Error:', error);
    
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
// PUT Handler - Mark Notifications as Read
// ============================================================================

/**
 * PUT /api/notifications
 * 
 * Body Parameters:
 * - notificationIds: Array of notification IDs to mark as read (optional)
 * - markAll: If true, marks all unread notifications as read (default: false)
 * 
 * Business Rules:
 * - Only marks notifications belonging to the authenticated user
 * - Sets read to true
 * 
 * Returns:
 * - Count of notifications marked as read
 * - Remaining unread count
 */
export async function PUT(request: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    // TODO: Implement rate limiting (20 requests per minute)
    
    // Authenticate user
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;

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

    const validationResult = markAsReadSchema.safeParse(body);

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

    const { notificationIds, markAll } = validationResult.data;

    // Build where clause
    const where: Record<string, unknown> = {
      userId,
      read: false,
    };

    // If specific IDs provided and not marking all
    if (!markAll && notificationIds && notificationIds.length > 0) {
      where.id = { in: notificationIds };
    }

    // If marking specific IDs, verify they belong to the user
    if (!markAll && notificationIds && notificationIds.length > 0) {
      const validNotifications = await prisma.notification.findMany({
        where: {
          id: { in: notificationIds },
          userId,
        },
        select: { id: true },
      });

      const validIds = validNotifications.map((n) => n.id);
      const invalidIds = notificationIds.filter((id) => !validIds.includes(id));

      if (invalidIds.length > 0) {
        return NextResponse.json(
          { 
            success: false, 
            error: 'Invalid notification IDs',
            message: `Some notifications do not belong to you: ${invalidIds.join(', ')}`
          },
          { status: 403 }
        );
      }

      where.id = { in: validIds };
    }

    // Count notifications to be marked
    const countToMark = await prisma.notification.count({ where });

    if (countToMark === 0) {
      const unreadCount = await prisma.notification.count({
        where: {
          userId,
          read: false,
        },
      });

      return NextResponse.json(
        { 
          success: true, 
          data: {
            markedCount: 0,
            unreadCount,
          },
          message: 'No notifications to mark as read'
        },
        { status: 200 }
      );
    }

    // Mark notifications as read
    await prisma.notification.updateMany({
      where,
      data: {
        read: true,
      },
    });

    // Get remaining unread count
    const unreadCount = await prisma.notification.count({
      where: {
        userId,
        read: false,
      },
    });

    return NextResponse.json(
      { 
        success: true, 
        data: {
          markedCount: countToMark,
          unreadCount,
        },
        message: `${countToMark} notification${countToMark === 1 ? '' : 's'} marked as read`
      },
      { status: 200 }
    );

  } catch (error) {
    console.error('[PUT /api/notifications] Error:', error);
    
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
// DELETE Handler - Delete Notifications (Optional)
// ============================================================================

/**
 * DELETE /api/notifications
 * 
 * Body Parameters:
 * - notificationIds: Array of notification IDs to delete
 * 
 * Business Rules:
 * - Only deletes notifications belonging to the authenticated user
 * - Only read notifications can be deleted
 * 
 * Returns:
 * - Count of notifications deleted
 */
export async function DELETE(request: NextRequest): Promise<NextResponse<ApiResponse>> {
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

    // Parse request body
    let body: { notificationIds?: string[] };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON in request body' },
        { status: 400 }
      );
    }

    if (!body.notificationIds || !Array.isArray(body.notificationIds) || body.notificationIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'notificationIds array is required' },
        { status: 400 }
      );
    }

    // Verify all IDs are valid UUIDs and belong to user
    const validNotifications = await prisma.notification.findMany({
      where: {
        id: { in: body.notificationIds },
        userId,
        read: true, // Only allow deleting read notifications
      },
      select: { id: true },
    });

    const validIds = validNotifications.map((n) => n.id);

    if (validIds.length === 0) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'No valid notifications to delete',
          message: 'Notifications must be read before deletion'
        },
        { status: 400 }
      );
    }

    // Delete notifications
    const deleteResult = await prisma.notification.deleteMany({
      where: {
        id: { in: validIds },
        userId,
      },
    });

    return NextResponse.json(
      { 
        success: true, 
        data: {
          deletedCount: deleteResult.count,
        },
        message: `${deleteResult.count} notification${deleteResult.count === 1 ? '' : 's'} deleted`
      },
      { status: 200 }
    );

  } catch (error) {
    console.error('[DELETE /api/notifications] Error:', error);
    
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

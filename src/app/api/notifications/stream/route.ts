/**
 * ShiftGenie 2.0 - Server-Sent Events Notification Stream
 * 
 * This endpoint provides real-time notification updates to connected clients
 * using Server-Sent Events (SSE). It handles connection lifecycle, heartbeat
 * pings, and graceful reconnection.
 * 
 * @route GET /api/notifications/stream
 */

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  addConnection,
  removeConnection,
  cleanupStaleConnections,
  formatSSEMessage,
} from '@/lib/notifications/sse';
import type { ClientConnection } from '@/lib/notifications/sse';

// =============================================================================
// Configuration
// =============================================================================

const HEARTBEAT_INTERVAL = 30000; // 30 seconds
const CONNECTION_TIMEOUT = 5 * 60 * 1000; // 5 minutes

// Run cleanup every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupStaleConnections, 5 * 60 * 1000);
}

// =============================================================================
// Route Handler
// =============================================================================

export async function GET(request: NextRequest): Promise<Response> {
  // Check authentication
  const session = await getServerSession(authOptions);
  
  if (!session?.user?.id) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  const userId = session.user.id;

  // Check if real-time notifications are enabled
  const realtimeEnabled = process.env.ENABLE_REALTIME_NOTIFICATIONS !== 'false';
  
  if (!realtimeEnabled) {
    return new Response(
      JSON.stringify({ error: 'Real-time notifications are disabled' }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  // Create the SSE stream
  const stream = new ReadableStream({
    start(controller) {
      // Send initial connection message
      controller.enqueue(
        formatSSEMessage({
          type: 'connected',
          userId,
          timestamp: new Date().toISOString(),
        })
      );

      // Add connection to active connections
      const connection: ClientConnection = {
        controller,
        userId,
        connectedAt: new Date(),
        lastActivity: new Date(),
      };

      addConnection(userId, connection);

      // Setup heartbeat interval
      const heartbeatInterval = setInterval(() => {
        try {
          controller.enqueue(
            formatSSEMessage({
              type: 'ping',
              timestamp: new Date().toISOString(),
            })
          );
        } catch {
          // Connection closed
        }
        
        // Check for connection timeout
        const now = new Date();
        if (now.getTime() - connection.lastActivity.getTime() > CONNECTION_TIMEOUT) {
          clearInterval(heartbeatInterval);
          removeConnection(userId, controller);
          try {
            controller.close();
          } catch {
            // Already closed
          }
        }
      }, HEARTBEAT_INTERVAL);

      // Handle client disconnect
      request.signal.addEventListener('abort', () => {
        clearInterval(heartbeatInterval);
        removeConnection(userId, controller);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });

      // Send any unread notifications on connect
      sendUnreadNotificationsOnConnect(userId, controller);
    },

    cancel() {
      console.log(`[SSE] Stream cancelled for user ${userId}`);
    },
  });

  // Return the SSE response
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

/**
 * Send unread notifications to client on initial connection
 */
async function sendUnreadNotificationsOnConnect(
  userId: string,
  controller: ReadableStreamDefaultController
): Promise<void> {
  try {
    const unreadNotifications = await prisma.notification.findMany({
      where: {
        userId,
        read: false,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 10,
    });

    if (unreadNotifications.length > 0) {
      controller.enqueue(
        formatSSEMessage({
          type: 'unread_notifications',
          notifications: unreadNotifications,
          count: unreadNotifications.length,
        })
      );
    }
  } catch (error) {
    console.error('[SSE] Error fetching unread notifications:', error);
  }
}

/**
 * POST handler - Not allowed for SSE endpoint
 */
export async function POST(): Promise<Response> {
  return new Response(
    JSON.stringify({ error: 'Method not allowed' }),
    {
      status: 405,
      headers: {
        'Content-Type': 'application/json',
        'Allow': 'GET',
      },
    }
  );
}

/**
 * OPTIONS handler - CORS preflight
 */
export async function OPTIONS(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  });
}

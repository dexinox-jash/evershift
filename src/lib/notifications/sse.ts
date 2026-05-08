/**
 * Server-Sent Events Notification Helpers
 * 
 * These functions are separated from the route file to avoid
 * TypeScript issues with route handler exports.
 */

import type { Notification } from '@/lib/types';

interface ClientConnection {
  controller: ReadableStreamDefaultController;
  userId: string;
  connectedAt: Date;
  lastActivity: Date;
}

// In-memory store for active connections
const activeConnections = new Map<string, ClientConnection[]>();

const MAX_CONNECTIONS_PER_USER = 3;
const CONNECTION_TIMEOUT = 5 * 60 * 1000; // 5 minutes

/**
 * Format a message for Server-Sent Events
 */
function formatSSEMessage(data: unknown): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`data: ${JSON.stringify(data)}\n\n`);
}

/**
 * Add a new client connection
 */
export function addConnection(userId: string, connection: ClientConnection): boolean {
  const userConnections = activeConnections.get(userId) || [];
  
  if (userConnections.length >= MAX_CONNECTIONS_PER_USER) {
    const oldest = userConnections.shift();
    if (oldest) {
      try {
        oldest.controller.close();
      } catch {
        // Connection already closed
      }
    }
  }
  
  userConnections.push(connection);
  activeConnections.set(userId, userConnections);
  
  console.log(`[SSE] User ${userId} connected. Total connections: ${userConnections.length}`);
  return true;
}

/**
 * Remove a client connection
 */
export function removeConnection(userId: string, controller: ReadableStreamDefaultController): void {
  const userConnections = activeConnections.get(userId) || [];
  const filtered = userConnections.filter((conn) => conn.controller !== controller);
  
  if (filtered.length === 0) {
    activeConnections.delete(userId);
  } else {
    activeConnections.set(userId, filtered);
  }
  
  console.log(`[SSE] User ${userId} disconnected. Remaining connections: ${filtered.length}`);
}

/**
 * Send a message to a specific user
 */
export function sendNotificationToUser(userId: string, notification: Notification): void {
  const userConnections = activeConnections.get(userId);
  
  if (!userConnections || userConnections.length === 0) {
    return;
  }

  const message = formatSSEMessage({
    type: 'notification',
    notification,
    timestamp: new Date().toISOString(),
  });

  userConnections.forEach((conn) => {
    try {
      conn.controller.enqueue(message);
      conn.lastActivity = new Date();
    } catch (error) {
      console.error(`[SSE] Error sending to user ${userId}:`, error);
    }
  });
}

/**
 * Broadcast a message to all connected users
 */
export function broadcastNotification(notification: Notification, excludeUserId?: string): void {
  activeConnections.forEach((connections, userId) => {
    if (excludeUserId && userId === excludeUserId) return;
    sendNotificationToUser(userId, notification);
  });
}

/**
 * Get active connection count
 */
export function getActiveConnectionCount(): number {
  let count = 0;
  activeConnections.forEach((conns) => {
    count += conns.length;
  });
  return count;
}

/**
 * Clean up stale connections
 */
export function cleanupStaleConnections(): void {
  const now = new Date();
  
  activeConnections.forEach((connections, userId) => {
    const active = connections.filter((conn) => {
      const isStale = now.getTime() - conn.lastActivity.getTime() > CONNECTION_TIMEOUT;
      
      if (isStale) {
        try {
          conn.controller.close();
        } catch {
          // Already closed
        }
        return false;
      }
      
      return true;
    });
    
    if (active.length === 0) {
      activeConnections.delete(userId);
    } else {
      activeConnections.set(userId, active);
    }
  });
  
  console.log(`[SSE] Cleanup complete. Active connections: ${getActiveConnectionCount()}`);
}

export { activeConnections, formatSSEMessage };
export type { ClientConnection };

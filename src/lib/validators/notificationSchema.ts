/**
 * ShiftGenie 2.0 - Notification Validation Schemas
 * Zod schemas for notification operations
 */

import { z } from 'zod';
import { NotifType } from '@prisma/client';

// ============================================================================
// Enums (defined locally since not all are in Prisma schema)
// ============================================================================

export enum NotificationType {
  SWAP_OFFER = 'SWAP_OFFER',
  SWAP_ACCEPTED = 'SWAP_ACCEPTED',
  SWAP_DECLINED = 'SWAP_DECLINED',
  SWAP_EXPIRED = 'SWAP_EXPIRED',
  SWAP_COMPLETED = 'SWAP_COMPLETED',
  APPROVAL_NEEDED = 'APPROVAL_NEEDED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  COIN_RECEIVED = 'COIN_RECEIVED',
  COIN_BURNED = 'COIN_BURNED',
  COIN_RESET = 'COIN_RESET',
  COIN_EXPIRING = 'COIN_EXPIRING',
  RESERVATION_CREATED = 'RESERVATION_CREATED',
  RESERVATION_EXTENDED = 'RESERVATION_EXTENDED',
  RESERVATION_EXPIRED = 'RESERVATION_EXPIRED',
  RESERVATION_RELEASED = 'RESERVATION_RELEASED',
  SHIFT_REMINDER = 'SHIFT_REMINDER',
  SYSTEM_ANNOUNCEMENT = 'SYSTEM_ANNOUNCEMENT',
}

export enum NotificationPriority {
  LOW = 'LOW',
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export const NotificationTypeEnum = z.nativeEnum(NotificationType);
export const NotificationPriorityEnum = z.nativeEnum(NotificationPriority);
export const NotifTypeEnum = z.nativeEnum(NotifType);

// ============================================================================
// Query Schemas
// ============================================================================

/**
 * Schema for notification list query parameters
 * GET /api/notifications
 */
export const notificationListQuerySchema = z.object({
  unreadOnly: z.enum(['true', 'false']).optional().default('false'),
  page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).optional().default('20'),
});

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;

// ============================================================================
// Update Schemas
// ============================================================================

/**
 * Schema for marking notifications as read
 * PUT /api/notifications
 */
export const markAsReadSchema = z.object({
  // Array of notification IDs to mark as read
  // If empty or not provided, marks ALL unread notifications as read
  notificationIds: z.array(z.string().uuid('Invalid notification ID format')).optional(),
  // Alternative: mark all as read
  markAll: z.boolean().optional().default(false),
});

export type MarkAsReadInput = z.infer<typeof markAsReadSchema>;

// ============================================================================
// Create Notification Schema (Internal use)
// ============================================================================

/**
 * Schema for creating a notification (used internally by services)
 */
export const createNotificationSchema = z.object({
  userId: z.string().uuid('Invalid user ID format'),
  type: NotificationTypeEnum,
  title: z.string().min(1, 'Title is required').max(100, 'Title must be at most 100 characters'),
  message: z.string().min(1, 'Message is required').max(500, 'Message must be at most 500 characters'),
  priority: NotificationPriorityEnum.default(NotificationPriority.NORMAL),
  actionUrl: z.string().url('Invalid URL format').optional().nullable(),
  metadata: z.record(z.unknown()).optional().nullable(),
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;

// ============================================================================
// Response Schemas
// ============================================================================

/**
 * Notification response schema
 */
export const notificationResponseSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  type: NotificationTypeEnum,
  title: z.string(),
  message: z.string(),
  priority: NotificationPriorityEnum,
  isRead: z.boolean(),
  actionUrl: z.string().nullable(),
  metadata: z.record(z.unknown()).nullable(),
  createdAt: z.date(),
  readAt: z.date().nullable(),
});

export type NotificationResponse = z.infer<typeof notificationResponseSchema>;

/**
 * Paginated notifications response
 */
export const paginatedNotificationsSchema = z.object({
  notifications: z.array(notificationResponseSchema),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number(),
    hasMore: z.boolean(),
  }),
  unreadCount: z.number(),
});

export type PaginatedNotifications = z.infer<typeof paginatedNotificationsSchema>;

// ============================================================================
// WebSocket/Realtime Schema (Future use)
// ============================================================================

/**
 * Schema for realtime notification payload
 */
export const realtimeNotificationSchema = z.object({
  type: z.literal('notification'),
  payload: notificationResponseSchema,
});

export type RealtimeNotification = z.infer<typeof realtimeNotificationSchema>;

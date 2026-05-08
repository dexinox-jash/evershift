/**
 * Notification Service - High-level notification operations
 * 
 * This module provides business logic for sending and managing notifications.
 */

import { prisma } from '@/lib/prisma';
import { Prisma, NotifType } from '@prisma/client';

export interface CreateNotificationInput {
  userId: string;
  type: NotifType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}

export interface NotificationFilters {
  userId?: string;
  type?: NotifType;
  read?: boolean;
  limit?: number;
  offset?: number;
}

/**
 * Create a new notification
 */
export async function createNotification(
  input: CreateNotificationInput
) {
  return prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      data: (input.data || {}) as Prisma.InputJsonValue,
      read: false,
    },
  });
}

/**
 * Get notifications for a user
 */
export async function getUserNotifications(
  userId: string,
  filters: Omit<NotificationFilters, 'userId'> = {}
) {
  const { type, read, limit = 50, offset = 0 } = filters;

  return prisma.notification.findMany({
    where: {
      userId,
      ...(type && { type }),
      ...(read !== undefined && { read }),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: offset,
  });
}

/**
 * Mark notification as read
 */
export async function markAsRead(notificationId: string, userId: string) {
  return prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId,
    },
    data: { read: true },
  });
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllAsRead(userId: string) {
  return prisma.notification.updateMany({
    where: {
      userId,
      read: false,
    },
    data: { read: true },
  });
}

/**
 * Get unread count for a user
 */
export async function getUnreadCount(userId: string): Promise<number> {
  return prisma.notification.count({
    where: {
      userId,
      read: false,
    },
  });
}

/**
 * Delete old notifications
 */
export async function cleanupOldNotifications(daysToKeep: number = 30) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

  return prisma.notification.deleteMany({
    where: {
      createdAt: {
        lt: cutoffDate,
      },
      read: true,
    },
  });
}

/**
 * Send offer received notification
 */
export async function notifyOfferReceived(
  userId: string,
  offerId: string,
  senderName: string
) {
  return createNotification({
    userId,
    type: NotifType.OFFER_RECEIVED,
    title: 'New Swap Offer',
    message: `${senderName} has sent you a shift swap offer`,
    data: { offerId },
  });
}

/**
 * Send offer accepted notification
 */
export async function notifyOfferAccepted(
  userId: string,
  offerId: string
) {
  return createNotification({
    userId,
    type: NotifType.OFFER_ACCEPTED,
    title: 'Offer Accepted',
    message: 'Your shift swap offer has been accepted',
    data: { offerId },
  });
}

/**
 * Send coins received notification
 */
export async function notifyCoinsReceived(
  userId: string,
  amount: number,
  reason: string
) {
  return createNotification({
    userId,
    type: NotifType.COINS_RECEIVED,
    title: 'ShiftCoins Received',
    message: `You received ${amount} ShiftCoins: ${reason}`,
    data: { amount, reason },
  });
}

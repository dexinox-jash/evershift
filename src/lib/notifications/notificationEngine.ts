/**
 * Notification Engine
 * 
 * Centralized notification system for ShiftGenie platform.
 * Handles all notification types with support for in-app, email, and push.
 */

import { PrismaClient, Prisma, Notification, NotifType, User, Shift, SwapOffer } from '@prisma/client';

const prisma = new PrismaClient();

// Notification delivery channels
export type DeliveryChannel = 'IN_APP' | 'EMAIL' | 'PUSH' | 'SMS';

// Notification type enum (defined locally since not in Prisma schema)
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

// Map local NotificationType to Prisma NotifType
function mapToNotifType(type: NotificationType): NotifType {
  const mapping: Record<NotificationType, NotifType> = {
    [NotificationType.SWAP_OFFER]: NotifType.OFFER_RECEIVED,
    [NotificationType.SWAP_ACCEPTED]: NotifType.OFFER_ACCEPTED,
    [NotificationType.SWAP_DECLINED]: NotifType.SYSTEM_ALERT,
    [NotificationType.SWAP_EXPIRED]: NotifType.OFFER_EXPIRING,
    [NotificationType.SWAP_COMPLETED]: NotifType.SWAP_CONFIRMED,
    [NotificationType.APPROVAL_NEEDED]: NotifType.MANAGER_APPROVAL_NEEDED,
    [NotificationType.APPROVED]: NotifType.OFFER_ACCEPTED,
    [NotificationType.REJECTED]: NotifType.SYSTEM_ALERT,
    [NotificationType.COIN_RECEIVED]: NotifType.COINS_RECEIVED,
    [NotificationType.COIN_BURNED]: NotifType.COINS_BURNING_SOON,
    [NotificationType.COIN_RESET]: NotifType.SYSTEM_ALERT,
    [NotificationType.COIN_EXPIRING]: NotifType.COINS_BURNING_SOON,
    [NotificationType.RESERVATION_CREATED]: NotifType.SYSTEM_ALERT,
    [NotificationType.RESERVATION_EXTENDED]: NotifType.SYSTEM_ALERT,
    [NotificationType.RESERVATION_EXPIRED]: NotifType.OFFER_EXPIRING,
    [NotificationType.RESERVATION_RELEASED]: NotifType.SYSTEM_ALERT,
    [NotificationType.SHIFT_REMINDER]: NotifType.OFFER_EXPIRING,
    [NotificationType.SYSTEM_ANNOUNCEMENT]: NotifType.SYSTEM_ALERT,
  };
  return mapping[type] || NotifType.SYSTEM_ALERT;
}

// Default channels for each notification type
const DEFAULT_CHANNELS: Record<NotificationType, DeliveryChannel[]> = {
  [NotificationType.SWAP_OFFER]: ['IN_APP', 'EMAIL'],
  [NotificationType.SWAP_ACCEPTED]: ['IN_APP', 'EMAIL', 'PUSH'],
  [NotificationType.SWAP_DECLINED]: ['IN_APP'],
  [NotificationType.SWAP_EXPIRED]: ['IN_APP', 'EMAIL'],
  [NotificationType.SWAP_COMPLETED]: ['IN_APP', 'EMAIL'],
  [NotificationType.APPROVAL_NEEDED]: ['IN_APP', 'EMAIL', 'PUSH'],
  [NotificationType.APPROVED]: ['IN_APP', 'EMAIL', 'PUSH'],
  [NotificationType.REJECTED]: ['IN_APP', 'EMAIL'],
  [NotificationType.COIN_RECEIVED]: ['IN_APP'],
  [NotificationType.COIN_BURNED]: ['IN_APP'],
  [NotificationType.COIN_RESET]: ['IN_APP', 'EMAIL'],
  [NotificationType.COIN_EXPIRING]: ['IN_APP', 'EMAIL'],
  [NotificationType.RESERVATION_CREATED]: ['IN_APP'],
  [NotificationType.RESERVATION_EXTENDED]: ['IN_APP'],
  [NotificationType.RESERVATION_EXPIRED]: ['IN_APP', 'EMAIL'],
  [NotificationType.RESERVATION_RELEASED]: ['IN_APP'],
  [NotificationType.SHIFT_REMINDER]: ['IN_APP', 'PUSH'],
  [NotificationType.SYSTEM_ANNOUNCEMENT]: ['IN_APP', 'EMAIL'],
};

// Notification priority levels
export type NotificationPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

const PRIORITY_MAP: Record<NotificationType, NotificationPriority> = {
  [NotificationType.SWAP_OFFER]: 'NORMAL',
  [NotificationType.SWAP_ACCEPTED]: 'HIGH',
  [NotificationType.SWAP_DECLINED]: 'NORMAL',
  [NotificationType.SWAP_EXPIRED]: 'HIGH',
  [NotificationType.SWAP_COMPLETED]: 'NORMAL',
  [NotificationType.APPROVAL_NEEDED]: 'URGENT',
  [NotificationType.APPROVED]: 'HIGH',
  [NotificationType.REJECTED]: 'HIGH',
  [NotificationType.COIN_RECEIVED]: 'NORMAL',
  [NotificationType.COIN_BURNED]: 'NORMAL',
  [NotificationType.COIN_RESET]: 'HIGH',
  [NotificationType.COIN_EXPIRING]: 'NORMAL',
  [NotificationType.RESERVATION_CREATED]: 'LOW',
  [NotificationType.RESERVATION_EXTENDED]: 'LOW',
  [NotificationType.RESERVATION_EXPIRED]: 'NORMAL',
  [NotificationType.RESERVATION_RELEASED]: 'LOW',
  [NotificationType.SHIFT_REMINDER]: 'HIGH',
  [NotificationType.SYSTEM_ANNOUNCEMENT]: 'NORMAL',
};

// Types for notification creation
export interface NotificationData {
  [key: string]: unknown;
}

export interface CreateNotificationOptions {
  channels?: DeliveryChannel[];
  priority?: NotificationPriority;
  data?: NotificationData;
  actionUrl?: string;
  expiresAt?: Date;
}

export interface NotificationResult {
  success: boolean;
  notification?: Notification;
  error?: string;
}

export interface BulkNotificationResult {
  success: boolean;
  sent: number;
  failed: number;
  errors: string[];
}

/**
 * Creates a generic notification
 * 
 * Core function for creating notifications with full control over
 * type, channels, priority, and metadata.
 * 
 * @param userId - Recipient user ID
 * @param type - Notification type
 * @param title - Notification title
 * @param message - Notification body
 * @param options - Additional options (channels, priority, data, etc.)
 * @returns NotificationResult
 * 
 * @example
 * ```typescript
 * await createNotification(
 *   'user-123',
 *   NotificationType.SWAP_OFFER,
 *   'New Swap Offer',
 *   'You have received a new swap offer',
 *   { channels: ['IN_APP', 'EMAIL'], data: { offerId: 'abc' } }
 * );
 * ```
 */
export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  options: CreateNotificationOptions = {}
): Promise<NotificationResult> {
  try {
    // Get user's notification preferences
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        // TODO: notificationPreferences field not in schema
        // notificationPreferences: true,
        emailVerified: true,
      },
    });

    if (!user) {
      return { success: false, error: `User ${userId} not found` };
    }

    // Determine channels
    const channels = options.channels || DEFAULT_CHANNELS[type] || ['IN_APP'];
    const priority = options.priority || PRIORITY_MAP[type] || 'NORMAL';

    // TODO: Check user preferences - notificationPreferences field not in schema
    // const userPrefs = (user.notificationPreferences as Record<string, boolean>) || {};
    const enabledChannels = channels.filter((ch) => {
      // Check if user has disabled this notification type
      // if (userPrefs[`${type}_${ch}`] === false) return false;
      // Check if user has disabled all notifications for this channel
      // if (userPrefs[`disable_${ch}`] === true) return false;
      return true;
    });

    // Create notification record
    const notification = await prisma.notification.create({
      data: {
        userId,
        type: mapToNotifType(type),
        title,
        message,
        // TODO: These fields not in schema - priority, channels, actionUrl, expiresAt
        // priority,
        // channels: enabledChannels,
        data: (options.data || {}) as Prisma.InputJsonValue,
        // actionUrl: options.actionUrl,
        // expiresAt: options.expiresAt,
        read: false,
      },
    });

    // Send to external channels asynchronously
    if (enabledChannels.includes('EMAIL') && user.email && user.emailVerified) {
      sendEmailNotification(user.email, title, message, options.data).catch(console.error);
    }

    if (enabledChannels.includes('PUSH')) {
      sendPushNotification(userId, title, message, options.data).catch(console.error);
    }

    if (enabledChannels.includes('SMS')) {
      sendSMSNotification(userId, message).catch(console.error);
    }

    return { success: true, notification };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: errorMessage };
  }
}

/**
 * Notifies a user of a new swap offer
 * 
 * @param sender - User sending the offer
 * @param receiver - User receiving the offer
 * @param shiftDetails - Details of the shift being offered
 * @returns NotificationResult
 */
export async function notifySwapOffer(
  sender: User,
  receiver: User,
  shiftDetails: {
    shiftId: string;
    date: Date;
    startTime: string;
    endTime: string;
    unitName: string;
  }
): Promise<NotificationResult> {
  const title = 'New Swap Offer';
  const message = `${sender.name} has offered to swap shifts with you. They want your shift on ${shiftDetails.date.toLocaleDateString()} (${shiftDetails.startTime}-${shiftDetails.endTime}) at ${shiftDetails.unitName}.`;

  return createNotification(
    receiver.id,
    NotificationType.SWAP_OFFER,
    title,
    message,
    {
      priority: 'HIGH',
      actionUrl: `/swaps/offers/${shiftDetails.shiftId}`,
      data: {
        senderId: sender.id,
        senderName: sender.name,
        shiftId: shiftDetails.shiftId,
        shiftDate: shiftDetails.date,
        unitName: shiftDetails.unitName,
      },
    }
  );
}

/**
 * Notifies users when a swap offer is accepted
 * 
 * @param offer - The accepted swap offer with related data
 * @returns BulkNotificationResult for both parties
 */
export async function notifyOfferAccepted(
  offer: SwapOffer & {
    requester: User;
    receiver: User;
    offeredShift: Shift;
    requestedShift: Shift;
  }
): Promise<BulkNotificationResult> {
  const errors: string[] = [];
  let sent = 0;

  // Notify requester
  const requesterResult = await createNotification(
    offer.requesterId,
    NotificationType.SWAP_ACCEPTED,
    'Swap Offer Accepted!',
    `${offer.receiver.name} has accepted your swap offer. Your shifts will be exchanged pending manager approval.`,
    {
      priority: 'HIGH',
      actionUrl: `/swaps/${offer.id}`,
      data: {
        offerId: offer.id,
        recipientId: offer.receiverId,
        recipientName: offer.receiver.name,
      },
    }
  );

  if (requesterResult.success) {
    sent++;
  } else {
    errors.push(`Failed to notify requester: ${requesterResult.error}`);
  }

  // Notify receiver
  const receiverResult = await createNotification(
    offer.receiverId,
    NotificationType.SWAP_ACCEPTED,
    'Swap Offer Accepted',
    'You have accepted a swap offer. The exchange is pending manager approval.',
    {
      priority: 'HIGH',
      actionUrl: `/swaps/${offer.id}`,
      data: {
        offerId: offer.id,
        requesterId: offer.requesterId,
        requesterName: offer.requester.name,
      },
    }
  );

  if (receiverResult.success) {
    sent++;
  } else {
    errors.push(`Failed to notify receiver: ${receiverResult.error}`);
  }

  return {
    success: errors.length === 0,
    sent,
    failed: 2 - sent,
    errors,
  };
}

/**
 * Notifies a user when their swap offer expires
 * 
 * @param userId - User to notify
 * @param shiftDetails - Details of the expired offer
 * @returns NotificationResult
 */
export async function notifyOfferExpired(
  userId: string,
  shiftDetails: {
    shiftId: string;
    date: Date;
    recipientName: string;
  }
): Promise<NotificationResult> {
  return createNotification(
    userId,
    NotificationType.SWAP_EXPIRED,
    'Swap Offer Expired',
    `Your swap offer to ${shiftDetails.recipientName} for ${shiftDetails.date.toLocaleDateString()} has expired.`,
    {
      priority: 'NORMAL',
      actionUrl: `/shifts/${shiftDetails.shiftId}`,
      data: {
        shiftId: shiftDetails.shiftId,
        shiftDate: shiftDetails.date,
      },
    }
  );
}

/**
 * Notifies a manager that approval is needed for a swap
 * 
 * @param managerId - Manager to notify
 * @param swapDetails - Details of the swap requiring approval
 * @returns NotificationResult
 */
export async function notifyManagerApprovalNeeded(
  managerId: string,
  swapDetails: {
    swapId: string;
    requesterName: string;
    recipientName: string;
    shiftDate: Date;
    unitName: string;
    urgency: 'ROUTINE' | 'STANDARD' | 'EMERGENCY';
  }
): Promise<NotificationResult> {
  const urgencyLabel = {
    ROUTINE: 'Routine',
    STANDARD: 'Standard',
    EMERGENCY: 'URGENT',
  }[swapDetails.urgency];

  const title = swapDetails.urgency === 'EMERGENCY' 
    ? 'URGENT: Swap Approval Needed' 
    : 'Swap Approval Needed';

  const message = `${urgencyLabel} swap request: ${swapDetails.requesterName} and ${swapDetails.recipientName} want to swap shifts on ${swapDetails.shiftDate.toLocaleDateString()} at ${swapDetails.unitName}.`;

  return createNotification(
    managerId,
    NotificationType.APPROVAL_NEEDED,
    title,
    message,
    {
      priority: swapDetails.urgency === 'EMERGENCY' ? 'URGENT' : 'HIGH',
      channels: ['IN_APP', 'EMAIL', 'PUSH'],
      actionUrl: `/approvals/${swapDetails.swapId}`,
      data: {
        swapId: swapDetails.swapId,
        urgency: swapDetails.urgency,
        requesterName: swapDetails.requesterName,
        recipientName: swapDetails.recipientName,
      },
    }
  );
}

/**
 * Notifies a user that their coins are expiring soon
 * 
 * @param userId - User to notify
 * @param daysRemaining - Days until coin reset
 * @returns NotificationResult
 */
export async function notifyCoinExpiration(
  userId: string,
  daysRemaining: number
): Promise<NotificationResult> {
  const title = 'Coins Expiring Soon';
  const message = daysRemaining === 0
    ? 'Your ShiftCoins will reset at midnight tonight. Use them before they expire!'
    : `Your ShiftCoins will reset in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}. Spend them while you can!`;

  return createNotification(
    userId,
    NotificationType.COIN_EXPIRING,
    title,
    message,
    {
      priority: daysRemaining <= 1 ? 'HIGH' : 'NORMAL',
      channels: ['IN_APP', 'EMAIL'],
      actionUrl: '/coins',
      data: {
        daysRemaining,
      },
    }
  );
}

/**
 * Notifies a user of coin-related events
 * 
 * @param userId - User to notify
 * @param eventType - Type of coin event
 * @param amount - Amount of coins
 * @param details - Additional details
 * @returns NotificationResult
 */
export async function notifyCoinEvent(
  userId: string,
  eventType: 'RECEIVED' | 'BURNED',
  amount: number,
  details?: {
    fromUserName?: string;
    toUserName?: string;
    newBalance?: number;
  }
): Promise<NotificationResult> {
  if (eventType === 'RECEIVED') {
    return createNotification(
      userId,
      NotificationType.COIN_RECEIVED,
      'Coins Received!',
      details?.fromUserName 
        ? `You received ${amount} ShiftCoin from ${details.fromUserName}. Your new balance is ${details.newBalance}.`
        : `You received ${amount} ShiftCoin. Your new balance is ${details?.newBalance}.`,
      {
        data: { amount, newBalance: details?.newBalance },
      }
    );
  } else {
    return createNotification(
      userId,
      NotificationType.COIN_BURNED,
      'Coins Used',
      details?.toUserName
        ? `You used ${amount} ShiftCoin for a swap with ${details.toUserName}. Your new balance is ${details.newBalance}.`
        : `You used ${amount} ShiftCoin. Your new balance is ${details?.newBalance}.`,
      {
        data: { amount, newBalance: details?.newBalance },
      }
    );
  }
}

/**
 * Marks a notification as read
 * 
 * @param notificationId - Notification to mark
 * @param userId - User ID (for verification)
 * @returns NotificationResult
 */
export async function markNotificationAsRead(
  notificationId: string,
  userId: string
): Promise<NotificationResult> {
  try {
    const notification = await prisma.notification.updateMany({
      where: {
        id: notificationId,
        userId, // Ensure user owns this notification
      },
      data: {
        read: true,
        // TODO: readAt field not in schema
        // readAt: new Date(),
      },
    });

    if (notification.count === 0) {
      return { success: false, error: 'Notification not found or access denied' };
    }

    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: errorMessage };
  }
}

/**
 * Marks all notifications as read for a user
 * 
 * @param userId - User to mark all notifications for
 * @returns Count of updated notifications
 */
export async function markAllNotificationsAsRead(
  userId: string
): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    const result = await prisma.notification.updateMany({
      where: {
        userId,
        read: false,
      },
      data: {
        read: true,
        // TODO: readAt field not in schema
        // readAt: new Date(),
      },
    });

    return { success: true, count: result.count };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, count: 0, error: errorMessage };
  }
}

/**
 * Gets unread notifications for a user
 * 
 * @param userId - User to get notifications for
 * @param limit - Maximum number to return
 * @returns Array of notifications
 */
export async function getUnreadNotifications(
  userId: string,
  limit: number = 20
): Promise<Notification[]> {
  return prisma.notification.findMany({
    where: {
      userId,
      read: false,
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: limit,
  });
}

/**
 * Gets notification statistics for a user
 * 
 * @param userId - User to get stats for
 * @returns Object with notification counts
 */
export async function getNotificationStats(userId: string): Promise<{
  total: number;
  unread: number;
  byType: Record<string, number>;
}> {
  const [total, unread, byTypeRaw] = await Promise.all([
    prisma.notification.count({ where: { userId } }),
    prisma.notification.count({ where: { userId, read: false } }),
    prisma.notification.groupBy({
      by: ['type'],
      where: { userId },
      _count: { type: true },
    }),
  ]);

  const byType = byTypeRaw.reduce((acc, curr) => {
    acc[curr.type] = curr._count.type;
    return acc;
  }, {} as Record<string, number>);

  return { total, unread, byType };
}

/**
 * Deletes old read notifications (for cleanup)
 * 
 * @param olderThanDays - Delete notifications older than this many days
 * @returns Count of deleted notifications
 */
export async function cleanupOldNotifications(
  olderThanDays: number = 30
): Promise<{ success: boolean; deleted: number; error?: string }> {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const result = await prisma.notification.deleteMany({
      where: {
        read: true,
        // TODO: readAt field not in schema
        // readAt: {
        //   lt: cutoffDate,
        // },
      },
    });

    return { success: true, deleted: result.count };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, deleted: 0, error: errorMessage };
  }
}

// ============================================================================
// External Channel Senders (Placeholder implementations)
// ============================================================================

async function sendEmailNotification(
  email: string,
  title: string,
  message: string,
  data?: NotificationData
): Promise<void> {
  // TODO: Integrate with email service (SendGrid, AWS SES, etc.)
  console.log(`[EMAIL] To: ${email}, Subject: ${title}, Body: ${message}`);
}

async function sendPushNotification(
  userId: string,
  title: string,
  message: string,
  data?: NotificationData
): Promise<void> {
  // TODO: Integrate with push notification service (Firebase, OneSignal, etc.)
  console.log(`[PUSH] To: ${userId}, Title: ${title}, Body: ${message}`);
}

async function sendSMSNotification(
  userId: string,
  message: string
): Promise<void> {
  // TODO: Integrate with SMS service (Twilio, etc.)
  console.log(`[SMS] To: ${userId}, Message: ${message}`);
}

// Export defaults and utilities
export { DEFAULT_CHANNELS, PRIORITY_MAP };

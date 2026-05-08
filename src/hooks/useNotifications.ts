/**
 * ShiftGenie 2.0 - Notification React Query Hooks
 * 
 * Custom hooks for notification operations using React Query.
 * Provides caching, invalidation, real-time updates with polling,
 * and Server-Sent Events integration.
 */

'use client';

import { useEffect, useRef, useCallback } from 'react';
import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryOptions,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import type {
  Notification,
  NotificationType,
  NotificationPriority,
  UnreadCount,
  ApiResponse,
} from '@/lib/types';

// =============================================================================
// Query Keys
// =============================================================================

export const notificationKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (filters: NotificationFilters) => [...notificationKeys.lists(), filters] as const,
  details: () => [...notificationKeys.all, 'detail'] as const,
  detail: (id: string) => [...notificationKeys.details(), id] as const,
  unread: () => [...notificationKeys.all, 'unread'] as const,
  unreadCount: () => [...notificationKeys.unread(), 'count'] as const,
  stats: () => [...notificationKeys.all, 'stats'] as const,
};

// =============================================================================
// Types
// =============================================================================

interface NotificationFilters {
  isRead?: boolean;
  type?: NotificationType;
  priority?: NotificationPriority;
  limit?: number;
}

interface NotificationStats {
  total: number;
  unread: number;
  byType: Record<NotificationType, number>;
  byPriority: Record<NotificationPriority, number>;
}

// =============================================================================
// API Functions
// =============================================================================

/**
 * Fetch notifications with optional filters
 */
async function fetchNotifications(filters: NotificationFilters = {}): Promise<Notification[]> {
  const params = new URLSearchParams();
  
  if (filters.isRead !== undefined) params.append('isRead', String(filters.isRead));
  if (filters.type) params.append('type', filters.type);
  if (filters.priority) params.append('priority', filters.priority);
  if (filters.limit) params.append('limit', String(filters.limit));

  const response = await fetch(`/api/notifications?${params.toString()}`);
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch notifications');
  }

  const result: ApiResponse<Notification[]> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to fetch notifications');
  }

  // Parse date strings back to Date objects
  return result.data.map((notification) => ({
    ...notification,
    createdAt: new Date(notification.createdAt),
    updatedAt: new Date(notification.updatedAt),
    readAt: notification.readAt ? new Date(notification.readAt) : null,
  }));
}

/**
 * Fetch unread notification count
 */
async function fetchUnreadCount(): Promise<UnreadCount> {
  const response = await fetch('/api/notifications/unread-count');
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch unread count');
  }

  const result: ApiResponse<UnreadCount> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to fetch unread count');
  }

  return result.data;
}

/**
 * Mark a notification as read
 */
async function markAsRead(id: string): Promise<Notification> {
  const response = await fetch(`/api/notifications/${id}/read`, {
    method: 'POST',
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Notification not found');
    }
    const error = await response.json();
    throw new Error(error.message || 'Failed to mark notification as read');
  }

  const result: ApiResponse<Notification> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to mark notification as read');
  }

  return {
    ...result.data,
    createdAt: new Date(result.data.createdAt),
    updatedAt: new Date(result.data.updatedAt),
    readAt: result.data.readAt ? new Date(result.data.readAt) : null,
  };
}

/**
 * Mark all notifications as read
 */
async function markAllAsRead(): Promise<{ count: number }> {
  const response = await fetch('/api/notifications/read-all', {
    method: 'POST',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to mark all notifications as read');
  }

  const result: ApiResponse<{ count: number }> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to mark all notifications as read');
  }

  return result.data;
}

/**
 * Delete a notification
 */
async function deleteNotification(id: string): Promise<void> {
  const response = await fetch(`/api/notifications/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Notification not found');
    }
    const error = await response.json();
    throw new Error(error.message || 'Failed to delete notification');
  }
}

/**
 * Fetch notification statistics
 */
async function fetchNotificationStats(): Promise<NotificationStats> {
  const response = await fetch('/api/notifications/stats');
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch notification stats');
  }

  const result: ApiResponse<NotificationStats> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to fetch notification stats');
  }

  return result.data;
}

// =============================================================================
// Query Hooks
// =============================================================================

/**
 * Hook to fetch notifications with optional filters
 */
export function useNotifications(
  filters: NotificationFilters = {},
  options?: Omit<UseQueryOptions<Notification[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: notificationKeys.list(filters),
    queryFn: () => fetchNotifications(filters),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 2 * 60 * 1000, // 2 minutes
    refetchInterval: 60 * 1000, // Poll every minute for updates
    ...options,
  });
}

/**
 * Hook to fetch unread notifications
 */
export function useUnreadNotifications(
  options?: Omit<UseQueryOptions<Notification[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: notificationKeys.list({ isRead: false }),
    queryFn: () => fetchNotifications({ isRead: false }),
    staleTime: 15 * 1000, // 15 seconds
    gcTime: 2 * 60 * 1000,
    refetchInterval: 30 * 1000, // Poll every 30 seconds
    ...options,
  });
}

/**
 * Hook to fetch unread notification count
 */
export function useUnreadCount(
  options?: Omit<UseQueryOptions<UnreadCount, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: fetchUnreadCount,
    staleTime: 10 * 1000, // 10 seconds
    gcTime: 2 * 60 * 1000,
    refetchInterval: 15 * 1000, // Poll every 15 seconds
    ...options,
  });
}

/**
 * Hook to fetch notification statistics
 */
export function useNotificationStats(
  options?: Omit<UseQueryOptions<NotificationStats, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: notificationKeys.stats(),
    queryFn: fetchNotificationStats,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000,
    ...options,
  });
}

// =============================================================================
// Mutation Hooks
// =============================================================================

/**
 * Hook to mark a notification as read
 */
export function useMarkAsRead(
  options?: Omit<UseMutationOptions<Notification, Error, string>, 'mutationFn'>
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markAsRead,
    onSuccess: (data, id) => {
      // Update the specific notification in cache
      queryClient.setQueryData(notificationKeys.detail(id), data);
      
      // Update notification lists optimistically
      queryClient.setQueriesData<Notification[]>(
        { queryKey: notificationKeys.lists() },
        (old) => {
          if (!old) return old;
          return old.map((n) => (n.id === id ? { ...n, ...data } : n));
        }
      );
      
      // Invalidate unread count
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      
      // Invalidate stats
      queryClient.invalidateQueries({ queryKey: notificationKeys.stats() });
    },
    ...options,
  });
}

/**
 * Hook to mark all notifications as read
 */
export function useMarkAllAsRead(
  options?: Omit<UseMutationOptions<{ count: number }, Error, void>, 'mutationFn'>
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markAllAsRead,
    onSuccess: () => {
      // Update all notification lists optimistically
      queryClient.setQueriesData<Notification[]>(
        { queryKey: notificationKeys.lists() },
        (old) => {
          if (!old) return old;
          return old.map((n) => ({ ...n, isRead: true, readAt: new Date() }));
        }
      );
      
      // Invalidate unread count
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      
      // Invalidate stats
      queryClient.invalidateQueries({ queryKey: notificationKeys.stats() });
    },
    ...options,
  });
}

/**
 * Hook to delete a notification
 */
export function useDeleteNotification(
  options?: Omit<UseMutationOptions<void, Error, string>, 'mutationFn'>
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteNotification,
    onSuccess: (_, id) => {
      // Remove from cache
      queryClient.removeQueries({ queryKey: notificationKeys.detail(id) });
      
      // Update notification lists
      queryClient.setQueriesData<Notification[]>(
        { queryKey: notificationKeys.lists() },
        (old) => {
          if (!old) return old;
          return old.filter((n) => n.id !== id);
        }
      );
      
      // Invalidate unread count
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      
      // Invalidate stats
      queryClient.invalidateQueries({ queryKey: notificationKeys.stats() });
    },
    ...options,
  });
}

// =============================================================================
// Real-time Hooks
// =============================================================================

/**
 * Hook to subscribe to real-time notifications via Server-Sent Events
 * Falls back to polling if SSE is not supported or fails
 */
export function useRealtimeNotifications(
  onNotification?: (notification: Notification) => void,
  options: { enabled?: boolean; pollingInterval?: number } = {}
) {
  const { enabled = true, pollingInterval = 30000 } = options;
  const queryClient = useQueryClient();
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { data: session } = useSession();

  const handleNewNotification = useCallback((notification: Notification) => {
    // Parse dates
    const parsedNotification = {
      ...notification,
      createdAt: new Date(notification.createdAt),
      updatedAt: new Date(notification.updatedAt),
      readAt: notification.readAt ? new Date(notification.readAt) : null,
    };

    // Update cache with new notification
    queryClient.setQueriesData<Notification[]>(
      { queryKey: notificationKeys.lists() },
      (old) => {
        if (!old) return [parsedNotification];
        // Prevent duplicates
        if (old.some((n) => n.id === parsedNotification.id)) return old;
        return [parsedNotification, ...old];
      }
    );

    // Invalidate unread count
    queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });

    // Call optional callback
    onNotification?.(parsedNotification);
  }, [queryClient, onNotification]);

  useEffect(() => {
    if (!enabled || !session?.user) return;

    // Check if SSE is enabled in environment
    const sseEnabled = process.env.NEXT_PUBLIC_ENABLE_SSE !== 'false';
    
    if (!sseEnabled) {
      // Fall back to polling
      const interval = setInterval(() => {
        queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
        queryClient.invalidateQueries({ queryKey: notificationKeys.list({ isRead: false }) });
      }, pollingInterval);

      return () => clearInterval(interval);
    }

    // Setup SSE connection
    const connect = () => {
      try {
        const eventSource = new EventSource('/api/notifications/stream');
        eventSourceRef.current = eventSource;

        eventSource.onopen = () => {
          console.log('[SSE] Connected to notification stream');
        };

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            
            if (data.type === 'notification') {
              handleNewNotification(data.notification);
            } else if (data.type === 'ping') {
              // Keep-alive ping, no action needed
            }
          } catch (error) {
            console.error('[SSE] Error parsing message:', error);
          }
        };

        eventSource.onerror = (error) => {
          console.error('[SSE] Connection error:', error);
          eventSource.close();
          
          // Attempt to reconnect after 5 seconds
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log('[SSE] Attempting to reconnect...');
            connect();
          }, 5000);
        };
      } catch (error) {
        console.error('[SSE] Failed to connect:', error);
      }
    };

    connect();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [enabled, session, handleNewNotification, pollingInterval, queryClient]);

  return {
    isConnected: !!eventSourceRef.current,
  };
}

// =============================================================================
// Prefetch Helpers
// =============================================================================

/**
 * Prefetch notifications
 */
export function prefetchNotifications(
  queryClient: ReturnType<typeof useQueryClient>,
  filters: NotificationFilters = {}
) {
  return queryClient.prefetchQuery({
    queryKey: notificationKeys.list(filters),
    queryFn: () => fetchNotifications(filters),
    staleTime: 30 * 1000,
  });
}

/**
 * Prefetch unread count
 */
export function prefetchUnreadCount(
  queryClient: ReturnType<typeof useQueryClient>
) {
  return queryClient.prefetchQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: fetchUnreadCount,
    staleTime: 10 * 1000,
  });
}

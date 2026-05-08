/**
 * ShiftGenie 2.0 - Shift React Query Hooks
 * 
 * Custom hooks for shift operations using React Query.
 * Provides caching, invalidation, and optimistic updates.
 */

'use client';

import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryOptions,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import type {
  Shift,
  ShiftWithSwapInfo,
  CreateShiftInput,
  UpdateShiftInput,
  ShiftFilters,
  PaginatedResponse,
  ApiResponse,
  CalendarEvent,
} from '@/lib/types';

// =============================================================================
// Query Keys
// =============================================================================

export const shiftKeys = {
  all: ['shifts'] as const,
  lists: () => [...shiftKeys.all, 'list'] as const,
  list: (filters: ShiftFilters) => [...shiftKeys.lists(), filters] as const,
  details: () => [...shiftKeys.all, 'detail'] as const,
  detail: (id: string) => [...shiftKeys.details(), id] as const,
  calendar: () => [...shiftKeys.all, 'calendar'] as const,
  calendarRange: (start: Date, end: Date) => [...shiftKeys.calendar(), { start, end }] as const,
  userShifts: (userId: string) => [...shiftKeys.all, 'user', userId] as const,
  available: () => [...shiftKeys.all, 'available'] as const,
};

// =============================================================================
// API Functions
// =============================================================================

/**
 * Fetch all shifts with optional filters
 */
async function fetchShifts(filters: ShiftFilters = {}): Promise<Shift[]> {
  const params = new URLSearchParams();
  
  if (filters.userId) params.append('userId', filters.userId);
  if (filters.department) params.append('department', filters.department);
  if (filters.status) params.append('status', filters.status);
  if (filters.type) params.append('type', filters.type);
  if (filters.startDate) params.append('startDate', filters.startDate.toISOString());
  if (filters.endDate) params.append('endDate', filters.endDate.toISOString());
  if (filters.isAvailable !== undefined) params.append('isAvailable', String(filters.isAvailable));

  const response = await fetch(`/api/shifts?${params.toString()}`);
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch shifts');
  }

  const result: ApiResponse<Shift[]> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to fetch shifts');
  }

  // Parse date strings back to Date objects
  return result.data.map((shift) => ({
    ...shift,
    startTime: new Date(shift.startTime),
    endTime: new Date(shift.endTime),
    createdAt: new Date(shift.createdAt),
    updatedAt: new Date(shift.updatedAt),
  }));
}

/**
 * Fetch a single shift by ID
 */
async function fetchShift(id: string): Promise<ShiftWithSwapInfo> {
  const response = await fetch(`/api/shifts/${id}`);
  
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Shift not found');
    }
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch shift');
  }

  const result: ApiResponse<ShiftWithSwapInfo> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to fetch shift');
  }

  return {
    ...result.data,
    startTime: new Date(result.data.startTime),
    endTime: new Date(result.data.endTime),
    createdAt: new Date(result.data.createdAt),
    updatedAt: new Date(result.data.updatedAt),
  };
}

/**
 * Create a new shift
 */
async function createShift(input: CreateShiftInput): Promise<Shift> {
  const response = await fetch('/api/shifts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to create shift');
  }

  const result: ApiResponse<Shift> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to create shift');
  }

  return {
    ...result.data,
    startTime: new Date(result.data.startTime),
    endTime: new Date(result.data.endTime),
    createdAt: new Date(result.data.createdAt),
    updatedAt: new Date(result.data.updatedAt),
  };
}

/**
 * Update an existing shift
 */
async function updateShift({ id, data }: { id: string; data: UpdateShiftInput }): Promise<Shift> {
  const response = await fetch(`/api/shifts/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Shift not found');
    }
    const error = await response.json();
    throw new Error(error.message || 'Failed to update shift');
  }

  const result: ApiResponse<Shift> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to update shift');
  }

  return {
    ...result.data,
    startTime: new Date(result.data.startTime),
    endTime: new Date(result.data.endTime),
    createdAt: new Date(result.data.createdAt),
    updatedAt: new Date(result.data.updatedAt),
  };
}

/**
 * Delete a shift
 */
async function deleteShift(id: string): Promise<void> {
  const response = await fetch(`/api/shifts/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Shift not found');
    }
    const error = await response.json();
    throw new Error(error.message || 'Failed to delete shift');
  }
}

/**
 * Fetch calendar events for a date range
 */
async function fetchCalendarEvents(start: Date, end: Date): Promise<CalendarEvent[]> {
  const params = new URLSearchParams({
    start: start.toISOString(),
    end: end.toISOString(),
  });

  const response = await fetch(`/api/shifts/calendar?${params.toString()}`);
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch calendar events');
  }

  const result: ApiResponse<CalendarEvent[]> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to fetch calendar events');
  }

  return result.data.map((event) => ({
    ...event,
    start: new Date(event.start),
    end: new Date(event.end),
  }));
}

/**
 * Fetch available shifts for swap
 */
async function fetchAvailableShifts(): Promise<Shift[]> {
  const response = await fetch('/api/shifts/available');
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch available shifts');
  }

  const result: ApiResponse<Shift[]> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to fetch available shifts');
  }

  return result.data.map((shift) => ({
    ...shift,
    startTime: new Date(shift.startTime),
    endTime: new Date(shift.endTime),
    createdAt: new Date(shift.createdAt),
    updatedAt: new Date(shift.updatedAt),
  }));
}

// =============================================================================
// Query Hooks
// =============================================================================

/**
 * Hook to fetch all shifts with optional filters
 */
export function useShifts(
  filters: ShiftFilters = {},
  options?: Omit<UseQueryOptions<Shift[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: shiftKeys.list(filters),
    queryFn: () => fetchShifts(filters),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    ...options,
  });
}

/**
 * Hook to fetch a single shift by ID
 */
export function useShift(
  id: string | null,
  options?: Omit<UseQueryOptions<ShiftWithSwapInfo, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: shiftKeys.detail(id || ''),
    queryFn: () => fetchShift(id!),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    ...options,
  });
}

/**
 * Hook to fetch calendar events for a date range
 */
export function useCalendarEvents(
  start: Date,
  end: Date,
  options?: Omit<UseQueryOptions<CalendarEvent[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: shiftKeys.calendarRange(start, end),
    queryFn: () => fetchCalendarEvents(start, end),
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000,
    ...options,
  });
}

/**
 * Hook to fetch available shifts for swap
 */
export function useAvailableShifts(
  options?: Omit<UseQueryOptions<Shift[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: shiftKeys.available(),
    queryFn: fetchAvailableShifts,
    staleTime: 1 * 60 * 1000, // 1 minute
    gcTime: 5 * 60 * 1000,
    ...options,
  });
}

// =============================================================================
// Mutation Hooks
// =============================================================================

/**
 * Hook to create a new shift
 */
export function useCreateShift(
  options?: Omit<UseMutationOptions<Shift, Error, CreateShiftInput>, 'mutationFn'>
) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: createShift,
    onSuccess: (data) => {
      // Invalidate and refetch shifts list
      queryClient.invalidateQueries({ queryKey: shiftKeys.lists() });
      
      // Add the new shift to the cache
      queryClient.setQueryData(shiftKeys.detail(data.id), data);
      
      // Invalidate user's shifts
      if (session?.user?.id) {
        queryClient.invalidateQueries({ 
          queryKey: shiftKeys.userShifts(session.user.id) 
        });
      }
      
      // Invalidate calendar events
      queryClient.invalidateQueries({ queryKey: shiftKeys.calendar() });
    },
    ...options,
  });
}

/**
 * Hook to update an existing shift
 */
export function useUpdateShift(
  options?: Omit<
    UseMutationOptions<Shift, Error, { id: string; data: UpdateShiftInput }>,
    'mutationFn'
  >
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateShift,
    onSuccess: (data, variables) => {
      // Update the specific shift in cache
      queryClient.setQueryData(shiftKeys.detail(variables.id), data);
      
      // Invalidate shift lists
      queryClient.invalidateQueries({ queryKey: shiftKeys.lists() });
      
      // Invalidate calendar events
      queryClient.invalidateQueries({ queryKey: shiftKeys.calendar() });
    },
    ...options,
  });
}

/**
 * Hook to delete a shift
 */
export function useDeleteShift(
  options?: Omit<UseMutationOptions<void, Error, string>, 'mutationFn'>
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteShift,
    onSuccess: (_, id) => {
      // Remove the shift from cache
      queryClient.removeQueries({ queryKey: shiftKeys.detail(id) });
      
      // Invalidate shift lists
      queryClient.invalidateQueries({ queryKey: shiftKeys.lists() });
      
      // Invalidate calendar events
      queryClient.invalidateQueries({ queryKey: shiftKeys.calendar() });
    },
    ...options,
  });
}

// =============================================================================
// Prefetch Helpers
// =============================================================================

/**
 * Prefetch a shift by ID
 */
export function prefetchShift(queryClient: ReturnType<typeof useQueryClient>, id: string) {
  return queryClient.prefetchQuery({
    queryKey: shiftKeys.detail(id),
    queryFn: () => fetchShift(id),
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Prefetch shifts with filters
 */
export function prefetchShifts(
  queryClient: ReturnType<typeof useQueryClient>,
  filters: ShiftFilters = {}
) {
  return queryClient.prefetchQuery({
    queryKey: shiftKeys.list(filters),
    queryFn: () => fetchShifts(filters),
    staleTime: 5 * 60 * 1000,
  });
}

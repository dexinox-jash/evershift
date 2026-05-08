/**
 * ShiftGenie 2.0 - Swap Offer React Query Hooks
 * 
 * Custom hooks for swap offer operations using React Query.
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
  SwapOffer,
  SwapOfferWithDetails,
  CreateSwapOfferInput,
  RespondToSwapOfferInput,
  ApiResponse,
} from '@/lib/types';
import { SwapOfferStatus } from '@/lib/types';

// =============================================================================
// Query Keys
// =============================================================================

export const swapOfferKeys = {
  all: ['swapOffers'] as const,
  lists: () => [...swapOfferKeys.all, 'list'] as const,
  list: (filters: SwapOfferFilters) => [...swapOfferKeys.lists(), filters] as const,
  details: () => [...swapOfferKeys.all, 'detail'] as const,
  detail: (id: string) => [...swapOfferKeys.details(), id] as const,
  sent: () => [...swapOfferKeys.all, 'sent'] as const,
  received: () => [...swapOfferKeys.all, 'received'] as const,
  pending: () => [...swapOfferKeys.all, 'pending'] as const,
  stats: () => [...swapOfferKeys.all, 'stats'] as const,
};

// =============================================================================
// Types
// =============================================================================

interface SwapOfferFilters {
  status?: SwapOfferStatus;
  asRequester?: boolean;
  asRecipient?: boolean;
}

interface SwapOfferStats {
  totalSent: number;
  totalReceived: number;
  pendingSent: number;
  pendingReceived: number;
  accepted: number;
  declined: number;
  successRate: number;
}

// =============================================================================
// API Functions
// =============================================================================

/**
 * Fetch all swap offers with optional filters
 */
async function fetchSwapOffers(filters: SwapOfferFilters = {}): Promise<SwapOfferWithDetails[]> {
  const params = new URLSearchParams();
  
  if (filters.status) params.append('status', filters.status);
  if (filters.asRequester !== undefined) params.append('asRequester', String(filters.asRequester));
  if (filters.asRecipient !== undefined) params.append('asRecipient', String(filters.asRecipient));

  const response = await fetch(`/api/swap-offers?${params.toString()}`);
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch swap offers');
  }

  const result: ApiResponse<SwapOfferWithDetails[]> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to fetch swap offers');
  }

  // Parse date strings back to Date objects
  return result.data.map((offer) => ({
    ...offer,
    createdAt: new Date(offer.createdAt),
    updatedAt: new Date(offer.updatedAt),
    respondedAt: offer.respondedAt ? new Date(offer.respondedAt) : null,
    approvedAt: offer.approvedAt ? new Date(offer.approvedAt) : null,
    requesterShift: {
      ...offer.requesterShift,
      startTime: new Date(offer.requesterShift.startTime),
      endTime: new Date(offer.requesterShift.endTime),
      createdAt: new Date(offer.requesterShift.createdAt),
      updatedAt: new Date(offer.requesterShift.updatedAt),
    },
    recipientShift: offer.recipientShift
      ? {
          ...offer.recipientShift,
          startTime: new Date(offer.recipientShift.startTime),
          endTime: new Date(offer.recipientShift.endTime),
          createdAt: new Date(offer.recipientShift.createdAt),
          updatedAt: new Date(offer.recipientShift.updatedAt),
        }
      : null,
  }));
}

/**
 * Fetch a single swap offer by ID
 */
async function fetchSwapOffer(id: string): Promise<SwapOfferWithDetails> {
  const response = await fetch(`/api/swap-offers/${id}`);
  
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Swap offer not found');
    }
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch swap offer');
  }

  const result: ApiResponse<SwapOfferWithDetails> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to fetch swap offer');
  }

  return {
    ...result.data,
    createdAt: new Date(result.data.createdAt),
    updatedAt: new Date(result.data.updatedAt),
    respondedAt: result.data.respondedAt ? new Date(result.data.respondedAt) : null,
    approvedAt: result.data.approvedAt ? new Date(result.data.approvedAt) : null,
    requesterShift: {
      ...result.data.requesterShift,
      startTime: new Date(result.data.requesterShift.startTime),
      endTime: new Date(result.data.requesterShift.endTime),
      createdAt: new Date(result.data.requesterShift.createdAt),
      updatedAt: new Date(result.data.requesterShift.updatedAt),
    },
    recipientShift: result.data.recipientShift
      ? {
          ...result.data.recipientShift,
          startTime: new Date(result.data.recipientShift.startTime),
          endTime: new Date(result.data.recipientShift.endTime),
          createdAt: new Date(result.data.recipientShift.createdAt),
          updatedAt: new Date(result.data.recipientShift.updatedAt),
        }
      : null,
  };
}

/**
 * Create a new swap offer
 */
async function createSwapOffer(input: CreateSwapOfferInput): Promise<SwapOffer> {
  const response = await fetch('/api/swap-offers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to create swap offer');
  }

  const result: ApiResponse<SwapOffer> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to create swap offer');
  }

  return {
    ...result.data,
    createdAt: new Date(result.data.createdAt),
    updatedAt: new Date(result.data.updatedAt),
    respondedAt: result.data.respondedAt ? new Date(result.data.respondedAt) : null,
    approvedAt: result.data.approvedAt ? new Date(result.data.approvedAt) : null,
  };
}

/**
 * Accept a swap offer
 */
async function acceptSwapOffer(offerId: string): Promise<SwapOffer> {
  const response = await fetch(`/api/swap-offers/${offerId}/respond`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accept: true }),
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Swap offer not found');
    }
    if (response.status === 410) {
      throw new Error('Swap offer has expired');
    }
    const error = await response.json();
    throw new Error(error.message || 'Failed to accept swap offer');
  }

  const result: ApiResponse<SwapOffer> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to accept swap offer');
  }

  return {
    ...result.data,
    createdAt: new Date(result.data.createdAt),
    updatedAt: new Date(result.data.updatedAt),
    respondedAt: result.data.respondedAt ? new Date(result.data.respondedAt) : null,
    approvedAt: result.data.approvedAt ? new Date(result.data.approvedAt) : null,
  };
}

/**
 * Decline a swap offer
 */
async function declineSwapOffer({ 
  offerId, 
  message 
}: { 
  offerId: string; 
  message?: string 
}): Promise<SwapOffer> {
  const response = await fetch(`/api/swap-offers/${offerId}/respond`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accept: false, message }),
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Swap offer not found');
    }
    const error = await response.json();
    throw new Error(error.message || 'Failed to decline swap offer');
  }

  const result: ApiResponse<SwapOffer> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to decline swap offer');
  }

  return {
    ...result.data,
    createdAt: new Date(result.data.createdAt),
    updatedAt: new Date(result.data.updatedAt),
    respondedAt: result.data.respondedAt ? new Date(result.data.respondedAt) : null,
    approvedAt: result.data.approvedAt ? new Date(result.data.approvedAt) : null,
  };
}

/**
 * Cancel a swap offer (by requester)
 */
async function cancelSwapOffer(offerId: string): Promise<SwapOffer> {
  const response = await fetch(`/api/swap-offers/${offerId}/cancel`, {
    method: 'POST',
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Swap offer not found');
    }
    if (response.status === 403) {
      throw new Error('Only the requester can cancel this offer');
    }
    const error = await response.json();
    throw new Error(error.message || 'Failed to cancel swap offer');
  }

  const result: ApiResponse<SwapOffer> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to cancel swap offer');
  }

  return {
    ...result.data,
    createdAt: new Date(result.data.createdAt),
    updatedAt: new Date(result.data.updatedAt),
    respondedAt: result.data.respondedAt ? new Date(result.data.respondedAt) : null,
    approvedAt: result.data.approvedAt ? new Date(result.data.approvedAt) : null,
  };
}

/**
 * Fetch swap offer statistics
 */
async function fetchSwapOfferStats(): Promise<SwapOfferStats> {
  const response = await fetch('/api/swap-offers/stats');
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch swap offer stats');
  }

  const result: ApiResponse<SwapOfferStats> = await response.json();
  
  if (!result.success || !result.data) {
    throw new Error(result.error?.message || 'Failed to fetch swap offer stats');
  }

  return result.data;
}

// =============================================================================
// Query Hooks
// =============================================================================

/**
 * Hook to fetch all swap offers with optional filters
 */
export function useSwapOffers(
  filters: SwapOfferFilters = {},
  options?: Omit<UseQueryOptions<SwapOfferWithDetails[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: swapOfferKeys.list(filters),
    queryFn: () => fetchSwapOffers(filters),
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000, // 5 minutes
    ...options,
  });
}

/**
 * Hook to fetch a single swap offer by ID
 */
export function useSwapOffer(
  id: string | null,
  options?: Omit<UseQueryOptions<SwapOfferWithDetails, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: swapOfferKeys.detail(id || ''),
    queryFn: () => fetchSwapOffer(id!),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
    ...options,
  });
}

/**
 * Hook to fetch pending swap offers
 */
export function usePendingSwapOffers(
  options?: Omit<UseQueryOptions<SwapOfferWithDetails[], Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: swapOfferKeys.pending(),
    queryFn: () => fetchSwapOffers({ status: SwapOfferStatus.PENDING }),
    staleTime: 1 * 60 * 1000, // 1 minute
    gcTime: 3 * 60 * 1000,
    ...options,
  });
}

/**
 * Hook to fetch swap offer statistics
 */
export function useSwapOfferStats(
  options?: Omit<UseQueryOptions<SwapOfferStats, Error>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: swapOfferKeys.stats(),
    queryFn: fetchSwapOfferStats,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000,
    ...options,
  });
}

// =============================================================================
// Mutation Hooks
// =============================================================================

/**
 * Hook to create a new swap offer
 */
export function useCreateOffer(
  options?: Omit<UseMutationOptions<SwapOffer, Error, CreateSwapOfferInput>, 'mutationFn'>
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createSwapOffer,
    onSuccess: (data) => {
      // Invalidate swap offer lists
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.lists() });
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.sent() });
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.pending() });
      
      // Add the new offer to the cache
      queryClient.setQueryData(swapOfferKeys.detail(data.id), data);
      
      // Invalidate shift data (shift is now pending swap)
      queryClient.invalidateQueries({ queryKey: ['shifts'] });
      
      // Invalidate stats
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.stats() });
    },
    ...options,
  });
}

/**
 * Hook to accept a swap offer
 */
export function useAcceptOffer(
  options?: Omit<UseMutationOptions<SwapOffer, Error, string>, 'mutationFn'>
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: acceptSwapOffer,
    onSuccess: (data, offerId) => {
      // Optimistically update the cache
      queryClient.setQueryData(swapOfferKeys.detail(offerId), (old: SwapOfferWithDetails | undefined) => {
        if (!old) return old;
        return { ...old, ...data, canRespond: false };
      });
      
      // Invalidate swap offer lists
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.lists() });
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.received() });
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.pending() });
      
      // Invalidate shift data (shifts have been swapped)
      queryClient.invalidateQueries({ queryKey: ['shifts'] });
      
      // Invalidate stats
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.stats() });
      
      // Invalidate notifications (new notification created)
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    ...options,
  });
}

/**
 * Hook to decline a swap offer
 */
export function useDeclineOffer(
  options?: Omit<
    UseMutationOptions<SwapOffer, Error, { offerId: string; message?: string }>,
    'mutationFn'
  >
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: declineSwapOffer,
    onSuccess: (data, variables) => {
      // Optimistically update the cache
      queryClient.setQueryData(swapOfferKeys.detail(variables.offerId), (old: SwapOfferWithDetails | undefined) => {
        if (!old) return old;
        return { ...old, ...data, canRespond: false };
      });
      
      // Invalidate swap offer lists
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.lists() });
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.received() });
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.pending() });
      
      // Invalidate shift data (shift is available again)
      queryClient.invalidateQueries({ queryKey: ['shifts'] });
      
      // Invalidate stats
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.stats() });
      
      // Invalidate notifications
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    ...options,
  });
}

/**
 * Hook to cancel a swap offer (by requester)
 */
export function useCancelOffer(
  options?: Omit<UseMutationOptions<SwapOffer, Error, string>, 'mutationFn'>
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cancelSwapOffer,
    onSuccess: (data, offerId) => {
      // Remove from cache
      queryClient.removeQueries({ queryKey: swapOfferKeys.detail(offerId) });
      
      // Invalidate swap offer lists
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.lists() });
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.sent() });
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.pending() });
      
      // Invalidate shift data (shift is available again)
      queryClient.invalidateQueries({ queryKey: ['shifts'] });
      
      // Invalidate stats
      queryClient.invalidateQueries({ queryKey: swapOfferKeys.stats() });
    },
    ...options,
  });
}

// =============================================================================
// Prefetch Helpers
// =============================================================================

/**
 * Prefetch a swap offer by ID
 */
export function prefetchSwapOffer(
  queryClient: ReturnType<typeof useQueryClient>,
  id: string
) {
  return queryClient.prefetchQuery({
    queryKey: swapOfferKeys.detail(id),
    queryFn: () => fetchSwapOffer(id),
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Prefetch pending swap offers
 */
export function prefetchPendingSwapOffers(
  queryClient: ReturnType<typeof useQueryClient>
) {
  return queryClient.prefetchQuery({
    queryKey: swapOfferKeys.pending(),
    queryFn: () => fetchSwapOffers({ status: SwapOfferStatus.PENDING }),
    staleTime: 1 * 60 * 1000,
  });
}

/**
 * ShiftGenie 2.0 - Swap Offer Validation Schemas
 * Zod schemas for swap offer creation and management
 */

import { z } from 'zod';
import { OfferStatus } from '@prisma/client';

// ============================================================================
// Enums
// ============================================================================

export const SwapOfferStatusEnum = z.nativeEnum(OfferStatus);

// ============================================================================
// Create Swap Offer Schema
// ============================================================================

/**
 * Schema for creating a new swap offer
 * POST /api/swaps/offer
 */
export const createSwapOfferSchema = z.object({
  requestedShiftId: z.string().uuid('Invalid requested shift ID format'),
  offeredShiftId: z.string().uuid('Invalid offered shift ID format'),
}).refine(
  (data) => data.requestedShiftId !== data.offeredShiftId,
  {
    message: 'Cannot offer to swap a shift with itself',
    path: ['offeredShiftId'],
  }
);

export type CreateSwapOfferInput = z.infer<typeof createSwapOfferSchema>;

// ============================================================================
// Offer ID Parameter Schema
// ============================================================================

/**
 * Schema for offer ID route parameter
 */
export const offerIdParamSchema = z.object({
  id: z.string().uuid('Invalid offer ID format'),
});

export type OfferIdParam = z.infer<typeof offerIdParamSchema>;

// ============================================================================
// Accept Offer Schema
// ============================================================================

/**
 * Schema for accepting a swap offer
 * PUT /api/swaps/offer/[id]/accept
 */
export const acceptOfferSchema = z.object({
  // Optional message to sender
  message: z.string().max(500, 'Message must be at most 500 characters').optional(),
});

export type AcceptOfferInput = z.infer<typeof acceptOfferSchema>;

// ============================================================================
// Decline Offer Schema
// ============================================================================

/**
 * Schema for declining a swap offer
 * PUT /api/swaps/offer/[id]/decline
 */
export const declineOfferSchema = z.object({
  // Optional reason for declining
  reason: z.string().max(500, 'Reason must be at most 500 characters').optional(),
});

export type DeclineOfferInput = z.infer<typeof declineOfferSchema>;

// ============================================================================
// Response Schemas
// ============================================================================

/**
 * Swap offer response schema
 */
export const swapOfferResponseSchema = z.object({
  id: z.string().uuid(),
  status: SwapOfferStatusEnum,
  requestedShiftId: z.string().uuid(),
  offeredShiftId: z.string().uuid(),
  requesterId: z.string().uuid(),
  receiverId: z.string().uuid(),
  reservationExpiresAt: z.date(),
  createdAt: z.date(),
  updatedAt: z.date(),
  requestedShift: z.object({
    id: z.string().uuid(),
    date: z.date(),
    startTime: z.string(),
    endTime: z.string(),
    unitCode: z.string(),
    shiftType: z.string(),
    owner: z.object({
      id: z.string().uuid(),
      name: z.string().nullable(),
      email: z.string(),
    }),
  }),
  offeredShift: z.object({
    id: z.string().uuid(),
    date: z.date(),
    startTime: z.string(),
    endTime: z.string(),
    unitCode: z.string(),
    shiftType: z.string(),
    owner: z.object({
      id: z.string().uuid(),
      name: z.string().nullable(),
      email: z.string(),
    }),
  }),
});

export type SwapOfferResponse = z.infer<typeof swapOfferResponseSchema>;

/**
 * Match score response schema
 */
export const matchScoreSchema = z.object({
  shiftId: z.string().uuid(),
  score: z.number().min(0).max(100),
  breakdown: z.object({
    durationScore: z.number(),
    unitScore: z.number(),
    dateScore: z.number(),
    payTierScore: z.number(),
  }),
  shift: z.object({
    id: z.string().uuid(),
    date: z.date(),
    startTime: z.string(),
    endTime: z.string(),
    durationHours: z.number(),
    unitCode: z.string(),
    shiftType: z.string(),
    payTier: z.string(),
    owner: z.object({
      id: z.string().uuid(),
      name: z.string().nullable(),
      email: z.string(),
    }),
  }),
});

export type MatchScore = z.infer<typeof matchScoreSchema>;

/**
 * Swap history record schema
 */
export const swapHistorySchema = z.object({
  id: z.string().uuid(),
  swapOfferId: z.string().uuid(),
  originalShiftId: z.string().uuid(),
  newShiftId: z.string().uuid(),
  originalOwnerId: z.string().uuid(),
  newOwnerId: z.string().uuid(),
  coinsExchanged: z.number(),
  completedAt: z.date(),
});

export type SwapHistory = z.infer<typeof swapHistorySchema>;

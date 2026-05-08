/**
 * ShiftGenie 2.0 - Shift Validation Schemas
 * Zod schemas for shift creation, editing, and query validation
 */

import { z } from 'zod';
import { ShiftType, ShiftStatus, PayTier } from '@prisma/client';

// ============================================================================
// Enums
// ============================================================================

// Local enum definition (not in Prisma schema)
export enum RequiredRole {
  RN = 'RN',
  LPN = 'LPN',
  CNA = 'CNA',
}

export const ShiftTypeEnum = z.nativeEnum(ShiftType);
export const RequiredRoleEnum = z.nativeEnum(RequiredRole);
export const ShiftStatusEnum = z.nativeEnum(ShiftStatus);
export const PayTierEnum = z.nativeEnum(PayTier);

// ============================================================================
// Base Schemas
// ============================================================================

/**
 * Time string in HH:MM format (24-hour)
 */
const timeStringSchema = z.string().regex(
  /^([01]\d|2[0-3]):([0-5]\d)$/,
  'Time must be in HH:MM format (24-hour)'
);

/**
 * Date string in YYYY-MM-DD format
 */
const dateStringSchema = z.string().regex(
  /^\d{4}-\d{2}-\d{2}$/,
  'Date must be in YYYY-MM-DD format'
);

/**
 * Unit code validation (alphanumeric, 2-10 characters)
 */
const unitCodeSchema = z.string()
  .min(2, 'Unit code must be at least 2 characters')
  .max(10, 'Unit code must be at most 10 characters')
  .regex(/^[A-Z0-9]+$/, 'Unit code must be uppercase alphanumeric');

// ============================================================================
// Create Shift Schema
// ============================================================================

/**
 * Schema for creating a new shift posting
 * POST /api/shifts
 */
export const createShiftSchema = z.object({
  date: dateStringSchema,
  startTime: timeStringSchema,
  endTime: timeStringSchema,
  unitCode: unitCodeSchema,
  shiftType: ShiftTypeEnum,
  requiredRole: RequiredRoleEnum,
  payTier: PayTierEnum.default(PayTier.BASE),
  flexibility: z.object({
    acceptableUnits: z.array(unitCodeSchema).max(3, 'Maximum 3 acceptable units'),
    dateFlexibilityDays: z.number().int().min(0).max(7).default(0),
    shiftTypeFlexibility: z.boolean().default(false),
  }).optional(),
}).refine(
  (data) => {
    // Ensure endTime is after startTime
    const [startHour, startMin] = data.startTime.split(':').map(Number);
    const [endHour, endMin] = data.endTime.split(':').map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    return endMinutes > startMinutes;
  },
  {
    message: 'End time must be after start time',
    path: ['endTime'],
  }
);

export type CreateShiftInput = z.infer<typeof createShiftSchema>;

// ============================================================================
// Update Shift Schema
// ============================================================================

/**
 * Schema for updating an existing shift
 * PUT /api/shifts/[id]
 * All fields are optional for partial updates
 */
export const updateShiftSchema = z.object({
  date: dateStringSchema.optional(),
  startTime: timeStringSchema.optional(),
  endTime: timeStringSchema.optional(),
  unitCode: unitCodeSchema.optional(),
  shiftType: ShiftTypeEnum.optional(),
  requiredRole: RequiredRoleEnum.optional(),
  payTier: PayTierEnum.optional(),
  flexibility: z.object({
    acceptableUnits: z.array(unitCodeSchema).max(3),
    dateFlexibilityDays: z.number().int().min(0).max(7),
    shiftTypeFlexibility: z.boolean(),
  }).optional().or(z.null()),
}).refine(
  (data) => {
    // If both startTime and endTime are provided, validate order
    if (data.startTime && data.endTime) {
      const [startHour, startMin] = data.startTime.split(':').map(Number);
      const [endHour, endMin] = data.endTime.split(':').map(Number);
      const startMinutes = startHour * 60 + startMin;
      const endMinutes = endHour * 60 + endMin;
      return endMinutes > startMinutes;
    }
    return true;
  },
  {
    message: 'End time must be after start time',
    path: ['endTime'],
  }
);

export type UpdateShiftInput = z.infer<typeof updateShiftSchema>;

// ============================================================================
// Query Schemas
// ============================================================================

/**
 * Schema for shift list query parameters
 * GET /api/shifts?status=&dateFrom=&dateTo=
 */
export const shiftListQuerySchema = z.object({
  status: ShiftStatusEnum.optional(),
  dateFrom: dateStringSchema.optional(),
  dateTo: dateStringSchema.optional(),
  unitCode: unitCodeSchema.optional(),
  includeOthers: z.enum(['true', 'false']).optional().default('false'),
  page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).optional().default('20'),
});

export type ShiftListQuery = z.infer<typeof shiftListQuerySchema>;

/**
 * Schema for shift ID parameter
 */
export const shiftIdParamSchema = z.object({
  id: z.string().uuid('Invalid shift ID format'),
});

export type ShiftIdParam = z.infer<typeof shiftIdParamSchema>;

// ============================================================================
// Match Query Schema
// ============================================================================

/**
 * Schema for swap matches query parameters
 * GET /api/swaps/matches?shiftId=
 */
export const swapMatchesQuerySchema = z.object({
  shiftId: z.string().uuid('Invalid shift ID format'),
  maxResults: z.string().regex(/^\d+$/).transform(Number).optional().default('10'),
});

export type SwapMatchesQuery = z.infer<typeof swapMatchesQuerySchema>;

// ============================================================================
// Response Schemas (for documentation/validation)
// ============================================================================

/**
 * Base shift response schema
 */
export const shiftResponseSchema = z.object({
  id: z.string().uuid(),
  date: z.date(),
  startTime: z.string(),
  endTime: z.string(),
  durationHours: z.number(),
  unitCode: z.string(),
  shiftType: ShiftTypeEnum,
  requiredRole: RequiredRoleEnum,
  payTier: PayTierEnum,
  status: ShiftStatusEnum,
  ownerId: z.string().uuid(),
  owner: z.object({
    id: z.string().uuid(),
    name: z.string().nullable(),
    email: z.string(),
    image: z.string().nullable(),
  }),
  flexibility: z.object({
    acceptableUnits: z.array(z.string()),
    dateFlexibilityDays: z.number(),
    shiftTypeFlexibility: z.boolean(),
  }).nullable(),
  reservationExpiresAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type ShiftResponse = z.infer<typeof shiftResponseSchema>;

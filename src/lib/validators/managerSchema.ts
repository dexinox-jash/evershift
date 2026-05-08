/**
 * Manager API Validation Schemas
 * Zod validators for all manager-related API inputs
 */

import { z } from 'zod';
import { OfferStatus, UserRole } from '@prisma/client';

// Local enum definition (not in Prisma schema)
export enum RequestTier {
  STANDARD = 'STANDARD',
  PRIORITY = 'PRIORITY',
  URGENT = 'URGENT',
}

// ============================================================================
// Swap Approval/Rejection Schemas
// ============================================================================

export const approveSwapSchema = z.object({
  note: z.string().max(500, 'Note cannot exceed 500 characters').optional(),
});

export const rejectSwapSchema = z.object({
  reason: z
    .string()
    .min(1, 'Rejection reason is required')
    .max(500, 'Reason cannot exceed 500 characters'),
});

export const bulkApproveSchema = z.object({
  swapIds: z
    .array(z.string().uuid('Invalid swap ID format'))
    .min(1, 'At least one swap ID is required')
    .max(50, 'Cannot process more than 50 swaps at once'),
});

// ============================================================================
// Team Member Schemas
// ============================================================================

export const updateTeamMemberSchema = z.object({
  qualifiedUnits: z
    .array(z.string().min(1, 'Unit code cannot be empty'))
    .optional(),
  role: z.nativeEnum(UserRole).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
  maxWeeklyHours: z
    .number()
    .int()
    .min(1, 'Minimum 1 hour')
    .max(80, 'Maximum 80 hours')
    .optional(),
  coinBalance: z.number().int().min(0).optional(),
});

export const teamQuerySchema = z.object({
  role: z.nativeEnum(UserRole).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
  search: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ============================================================================
// Facility Settings Schemas
// ============================================================================

export const autoApproveRulesSchema = z.object({
  maxHoursDifference: z.number().int().min(0).max(12).default(2),
  requireSameUnit: z.boolean().default(true),
  requireSameRole: z.boolean().default(true),
  maxDaysInFuture: z.number().int().min(1).max(90).default(30),
  minStaffingRatio: z.number().min(0.5).max(2).default(1),
});

export const updateSettingsSchema = z.object({
  autoApproveEnabled: z.boolean().optional(),
  autoApproveRules: autoApproveRulesSchema.optional(),
  requireEqualHours: z.boolean().optional(),
  allowCrossUnit: z.boolean().optional(),
  maxActiveRequests: z.number().int().min(1).max(20).optional(),
  coinExpirationDays: z.number().int().min(7).max(365).optional(),
  notificationPreferences: z
    .object({
      emailOnSwapRequest: z.boolean().optional(),
      emailOnApproval: z.boolean().optional(),
      emailOnRejection: z.boolean().optional(),
      dailyDigest: z.boolean().optional(),
    })
    .optional(),
});

// ============================================================================
// Unit Code Schemas
// ============================================================================

export const requiredRoleSchema = z.object({
  role: z.nativeEnum(UserRole),
  minCount: z.number().int().min(0).default(1),
});

export const createUnitSchema = z.object({
  code: z
    .string()
    .min(1, 'Unit code is required')
    .max(20, 'Unit code cannot exceed 20 characters')
    .regex(/^[A-Z0-9-]+$/, 'Unit code must be uppercase alphanumeric with hyphens only'),
  name: z
    .string()
    .min(1, 'Unit name is required')
    .max(100, 'Unit name cannot exceed 100 characters'),
  description: z.string().max(500).optional(),
  requiredRoles: z.array(requiredRoleSchema).default([]),
  capacity: z.number().int().min(1).optional(),
});

export const updateUnitSchema = z.object({
  code: z
    .string()
    .min(1)
    .max(20)
    .regex(/^[A-Z0-9-]+$/)
    .optional(),
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  requiredRoles: z.array(requiredRoleSchema).optional(),
  capacity: z.number().int().min(1).optional(),
  isActive: z.boolean().optional(),
});

// ============================================================================
// Pending Approvals Query Schema
// ============================================================================

export const pendingQuerySchema = z.object({
  tier: z.nativeEnum(RequestTier).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['urgency', 'createdAt', 'shiftStart']).default('urgency'),
});

// ============================================================================
// Analytics Query Schema
// ============================================================================

export const analyticsQuerySchema = z.object({
  period: z.enum(['day', 'week', 'month', 'quarter', 'year']).default('week'),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

// ============================================================================
// Type Exports
// ============================================================================

export type ApproveSwapInput = z.infer<typeof approveSwapSchema>;
export type RejectSwapInput = z.infer<typeof rejectSwapSchema>;
export type BulkApproveInput = z.infer<typeof bulkApproveSchema>;
export type UpdateTeamMemberInput = z.infer<typeof updateTeamMemberSchema>;
export type TeamQueryInput = z.infer<typeof teamQuerySchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
export type CreateUnitInput = z.infer<typeof createUnitSchema>;
export type UpdateUnitInput = z.infer<typeof updateUnitSchema>;
export type PendingQueryInput = z.infer<typeof pendingQuerySchema>;
export type AnalyticsQueryInput = z.infer<typeof analyticsQuerySchema>;

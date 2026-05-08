/**
 * ShiftGenie 2.0 - Central TypeScript Types
 * 
 * This file contains all shared TypeScript types, interfaces, and enums
 * used throughout the application. All types are strictly typed with no 'any'.
 */

import { z } from 'zod';

// =============================================================================
// Enums
// =============================================================================

/**
 * User roles within the platform
 */
export enum UserRole {
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  NURSE = 'NURSE',
  STAFF = 'STAFF',
}

/**
 * Shift status states
 */
export enum ShiftStatus {
  AVAILABLE = 'AVAILABLE',
  ASSIGNED = 'ASSIGNED',
  PENDING_SWAP = 'PENDING_SWAP',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

/**
 * Shift types for nursing schedules
 */
export enum ShiftType {
  DAY = 'DAY',
  EVENING = 'EVENING',
  NIGHT = 'NIGHT',
  WEEKEND_DAY = 'WEEKEND_DAY',
  WEEKEND_NIGHT = 'WEEKEND_NIGHT',
  ON_CALL = 'ON_CALL',
  HOLIDAY = 'HOLIDAY',
}

/**
 * Swap offer status states
 */
export enum SwapOfferStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

/**
 * Notification types
 */
export enum NotificationType {
  SWAP_REQUEST = 'SWAP_REQUEST',
  SWAP_ACCEPTED = 'SWAP_ACCEPTED',
  SWAP_DECLINED = 'SWAP_DECLINED',
  SHIFT_ASSIGNED = 'SHIFT_ASSIGNED',
  SHIFT_CANCELLED = 'SHIFT_CANCELLED',
  SHIFT_REMINDER = 'SHIFT_REMINDER',
  SYSTEM_ANNOUNCEMENT = 'SYSTEM_ANNOUNCEMENT',
  APPROVAL_REQUIRED = 'APPROVAL_REQUIRED',
}

/**
 * Notification priority levels
 */
export enum NotificationPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

/**
 * Department types
 */
export enum Department {
  EMERGENCY = 'EMERGENCY',
  ICU = 'ICU',
  MEDICAL_SURGICAL = 'MEDICAL_SURGICAL',
  PEDIATRICS = 'PEDIATRICS',
  MATERNITY = 'MATERNITY',
  ONCOLOGY = 'ONCOLOGY',
  CARDIOLOGY = 'CARDIOLOGY',
  ORTHOPEDICS = 'ORTHOPEDICS',
  PSYCHIATRY = 'PSYCHIATRY',
  REHABILITATION = 'REHABILITATION',
  OTHER = 'OTHER',
}

// =============================================================================
// Base Types
// =============================================================================

/**
 * Base entity with common fields
 */
export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Pagination metadata
 */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

/**
 * Paginated response wrapper
 */
export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

// =============================================================================
// User Types
// =============================================================================

/**
 * User entity
 */
export interface User extends BaseEntity {
  email: string;
  name: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  department: Department;
  phoneNumber: string | null;
  employeeId: string;
  profileImage: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
  preferences: UserPreferences;
}

/**
 * User preferences
 */
export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  notificationsEnabled: boolean;
  emailNotifications: boolean;
  pushNotifications: boolean;
  timezone: string;
  locale: string;
}

/**
 * User with sensitive fields (for internal use)
 */
export interface UserWithSensitive extends User {
  passwordHash: string;
  emailVerified: Date | null;
  resetToken: string | null;
  resetTokenExpiry: Date | null;
}

/**
 * Public user profile (for display to other users)
 */
export interface PublicUserProfile {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  department: Department;
  profileImage: string | null;
}

/**
 * User creation input
 */
export interface CreateUserInput {
  email: string;
  password: string;
  name: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  department: Department;
  phoneNumber?: string;
  employeeId: string;
}

/**
 * User update input
 */
export interface UpdateUserInput {
  name?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  department?: Department;
  profileImage?: string;
  preferences?: Partial<UserPreferences>;
}

// =============================================================================
// Shift Types
// =============================================================================

/**
 * Shift entity
 */
export interface Shift extends BaseEntity {
  userId: string;
  user: PublicUserProfile;
  startTime: Date;
  endTime: Date;
  type: ShiftType;
  status: ShiftStatus;
  department: Department;
  notes: string | null;
  isRecurring: boolean;
  recurringPattern: RecurringPattern | null;
  location: string | null;
  breakDuration: number; // in minutes
  matchScore?: number; // Optional match score for swap compatibility (0-100)
}

/**
 * Recurring shift pattern
 */
export interface RecurringPattern {
  frequency: 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
  interval: number;
  daysOfWeek: number[]; // 0 = Sunday, 6 = Saturday
  endDate: Date | null;
  occurrences: number | null;
}

/**
 * Shift creation input
 */
export interface CreateShiftInput {
  userId: string;
  startTime: Date;
  endTime: Date;
  type: ShiftType;
  department: Department;
  notes?: string;
  isRecurring?: boolean;
  recurringPattern?: RecurringPattern;
  location?: string;
  breakDuration?: number;
}

/**
 * Shift update input
 */
export interface UpdateShiftInput {
  startTime?: Date;
  endTime?: Date;
  type?: ShiftType;
  status?: ShiftStatus;
  department?: Department;
  notes?: string;
  location?: string;
  breakDuration?: number;
}

/**
 * Shift filter options
 */
export interface ShiftFilters {
  userId?: string;
  department?: Department;
  status?: ShiftStatus;
  type?: ShiftType;
  startDate?: Date;
  endDate?: Date;
  isAvailable?: boolean;
}

/**
 * Shift with swap offer info
 */
export interface ShiftWithSwapInfo extends Shift {
  hasActiveSwapOffer: boolean;
  activeSwapOfferId: string | null;
}

// =============================================================================
// Swap Offer Types
// =============================================================================

/**
 * Swap offer entity
 */
export interface SwapOffer extends BaseEntity {
  requesterId: string;
  requester: PublicUserProfile;
  requesterShiftId: string;
  requesterShift: Shift;
  recipientId: string;
  recipient: PublicUserProfile;
  recipientShiftId: string | null;
  recipientShift: Shift | null;
  status: SwapOfferStatus;
  message: string | null;
  respondedAt: Date | null;
  approvedById: string | null;
  approvedBy: PublicUserProfile | null;
  approvedAt: Date | null;
  requiresApproval: boolean;
}

/**
 * Swap offer creation input
 */
export interface CreateSwapOfferInput {
  requesterShiftId: string;
  recipientId: string;
  recipientShiftId?: string;
  message?: string;
}

/**
 * Swap offer response input
 */
export interface RespondToSwapOfferInput {
  offerId: string;
  accept: boolean;
  message?: string;
}

/**
 * Swap offer with detailed info
 */
export interface SwapOfferWithDetails extends SwapOffer {
  canCancel: boolean;
  canRespond: boolean;
  timeUntilExpiry: number | null; // in milliseconds
}

// =============================================================================
// Notification Types
// =============================================================================

/**
 * Notification entity
 */
export interface Notification extends BaseEntity {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  priority: NotificationPriority;
  isRead: boolean;
  readAt: Date | null;
  actionUrl: string | null;
  metadata: NotificationMetadata | null;
  senderId: string | null;
  sender: PublicUserProfile | null;
}

/**
 * Notification metadata
 */
export interface NotificationMetadata {
  shiftId?: string;
  swapOfferId?: string;
  department?: Department;
  [key: string]: string | number | boolean | undefined;
}

/**
 * Notification preferences
 */
export interface NotificationPreferences {
  swapRequests: boolean;
  swapResponses: boolean;
  shiftReminders: boolean;
  systemAnnouncements: boolean;
  approvalRequests: boolean;
}

/**
 * Unread notification count
 */
export interface UnreadCount {
  count: number;
  hasUrgent: boolean;
}

// =============================================================================
// API Response Types
// =============================================================================

/**
 * Standard API error response
 */
export interface ApiError {
  code: string;
  message: string;
  details: Record<string, string[]> | null;
  stack?: string;
}

/**
 * Standard API response wrapper
 */
export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: ApiError | null;
  timestamp: string;
}

/**
 * API error codes
 */
export enum ApiErrorCode {
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  CONFLICT = 'CONFLICT',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  BAD_REQUEST = 'BAD_REQUEST',
  RATE_LIMITED = 'RATE_LIMITED',
}

// =============================================================================
// Form Types
// =============================================================================

/**
 * Form field error
 */
export interface FormFieldError {
  field: string;
  message: string;
}

/**
 * Form submission state
 */
export interface FormState<T> {
  data: T | null;
  errors: FormFieldError[];
  isSubmitting: boolean;
  isSuccess: boolean;
}

// =============================================================================
// Calendar Types
// =============================================================================

/**
 * Calendar event for display
 */
export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  type: ShiftType;
  status: ShiftStatus;
  extendedProps: {
    shiftId: string;
    userId: string;
    userName: string;
    department: Department;
    hasSwapOffer: boolean;
    swapOfferId: string | null;
  };
}

/**
 * Calendar view options
 */
export type CalendarView = 'day' | 'week' | 'month' | 'agenda';

// =============================================================================
// Statistics Types
// =============================================================================

/**
 * User shift statistics
 */
export interface UserShiftStats {
  totalShifts: number;
  completedShifts: number;
  upcomingShifts: number;
  totalHours: number;
  swapsInitiated: number;
  swapsReceived: number;
  swapSuccessRate: number;
}

/**
 * Department statistics
 */
export interface DepartmentStats {
  department: Department;
  totalStaff: number;
  totalShifts: number;
  openShifts: number;
  pendingSwaps: number;
  coverageRate: number;
}

// =============================================================================
// Zod Schemas for Validation
// =============================================================================

/**
 * User preferences schema
 */
export const userPreferencesSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']),
  notificationsEnabled: z.boolean(),
  emailNotifications: z.boolean(),
  pushNotifications: z.boolean(),
  timezone: z.string(),
  locale: z.string(),
});

/**
 * Create shift schema
 */
export const createShiftSchema = z.object({
  userId: z.string().uuid(),
  startTime: z.date(),
  endTime: z.date(),
  type: z.nativeEnum(ShiftType),
  department: z.nativeEnum(Department),
  notes: z.string().optional(),
  isRecurring: z.boolean().optional(),
  location: z.string().optional(),
  breakDuration: z.number().min(0).optional(),
});

/**
 * Create swap offer schema
 */
export const createSwapOfferSchema = z.object({
  requesterShiftId: z.string().uuid(),
  recipientId: z.string().uuid(),
  recipientShiftId: z.string().uuid().optional(),
  message: z.string().max(500).optional(),
});

/**
 * Login credentials schema
 */
export const loginCredentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

// =============================================================================
// Utility Types
// =============================================================================

/**
 * Nullable type helper
 */
export type Nullable<T> = T | null;

/**
 * Optional type helper
 */
export type Optional<T> = T | undefined;

/**
 * Deep partial type
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/**
 * Extract ID type from entity
 */
export type EntityId<T extends BaseEntity> = T['id'];

// Export all types as a namespace for convenience
export namespace ShiftGenie {
  export type User = import('./types').User;
  export type Shift = import('./types').Shift;
  export type SwapOffer = import('./types').SwapOffer;
  export type Notification = import('./types').Notification;
}

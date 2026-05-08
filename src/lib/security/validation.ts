/**
 * Input Validation and Sanitization Utilities for ShiftGenie
 * 
 * Features:
 * - XSS prevention through input sanitization
 * - SQL injection prevention (complements Prisma's protection)
 * - Content validation for shift reasons (PHI detection)
 * - Email and password validation
 * - Healthcare-specific content filters
 */

import { z } from 'zod';

// ============================================================================
// XSS Prevention
// ============================================================================

/**
 * HTML entities to escape for XSS prevention
 */
const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
  '/': '&#x2F;',
  '`': '&#x60;',
  '=': '&#x3D;',
};

/**
 * Escape HTML special characters to prevent XSS
 */
export function escapeHtml(input: string): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[&<>"'`=/]/g, (char) => HTML_ESCAPE_MAP[char] || char);
}

/**
 * Remove HTML tags completely (for plain text fields)
 */
export function stripHtml(input: string): string {
  if (typeof input !== 'string') return '';
  return input.replace(/<[^>]*>/g, '');
}

/**
 * Sanitize a string for safe display
 * - Strips HTML tags
 * - Escapes remaining special characters
 */
export function sanitizeString(input: string): string {
  if (typeof input !== 'string') return '';
  return escapeHtml(stripHtml(input));
}

/**
 * Sanitize an object's string properties recursively
 */
export function sanitizeObject<T extends Record<string, unknown>>(obj: T): T {
  const sanitized = { ...obj };
  
  for (const key in sanitized) {
    const value = sanitized[key];
    if (typeof value === 'string') {
      (sanitized as Record<string, unknown>)[key] = sanitizeString(value);
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      (sanitized as Record<string, unknown>)[key] = sanitizeObject(value as Record<string, unknown>);
    } else if (Array.isArray(value)) {
      (sanitized as Record<string, unknown>)[key] = value.map(item =>
        typeof item === 'string' ? sanitizeString(item) :
        typeof item === 'object' && item !== null ? sanitizeObject(item as Record<string, unknown>) :
        item
      );
    }
  }
  
  return sanitized;
}

// ============================================================================
// SQL Injection Prevention
// ============================================================================

/**
 * SQL injection patterns to detect
 * Note: Prisma provides strong protection, but we add additional checks
 */
const SQL_INJECTION_PATTERNS = [
  // Union-based attacks
  /(\%27)|(\')|(\-\-)|(\%23)|(#)/i,
  // OR/AND based attacks
  /((\%3D)|(=))[^\n]*((\%27)|(\')|(\-\-)|(\%3B)|(;))/i,
  // Union select
  /\w*((\%27)|(\'))((\%6F)|o|(\%4F))((\%72)|r|(\%52))/i,
  // EXEC/EXECUTE
  /((\%27)|(\'))union/i,
  // Multiple queries
  /exec(\s|\+)+(s|x)p\w+/i,
  // DROP/DELETE/UPDATE/INSERT
  /\b(DROP|DELETE|UPDATE|INSERT|ALTER|CREATE|TRUNCATE)\b/i,
];

/**
 * Check if input contains potential SQL injection patterns
 * Returns true if suspicious patterns found
 */
export function containsSqlInjection(input: string): boolean {
  if (typeof input !== 'string') return false;
  return SQL_INJECTION_PATTERNS.some(pattern => pattern.test(input));
}

/**
 * Sanitize input to prevent SQL injection
 * - Removes null bytes
 * - Escapes special characters
 */
export function sanitizeForSql(input: string): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/\x00/g, '') // Remove null bytes
    .replace(/[;]/g, '')  // Remove semicolons
    .trim();
}

// ============================================================================
// PHI (Protected Health Information) Detection
// ============================================================================

/**
 * Patterns that may indicate PHI in shift reasons
 * Healthcare applications must prevent PHI in non-secure fields
 */
const PHI_PATTERNS = {
  // SSN patterns
  ssn: /\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b/g,
  
  // Phone numbers
  phone: /\b\(?\d{3}\)?[-\s]?\d{3}[-\s]?\d{4}\b/g,
  
  // Medical record numbers (common formats)
  medicalRecordNumber: /\b(MRN|mrn)[#:\s]?\d{5,}\b/gi,
  
  // Date of birth patterns
  dob: /\b(0[1-9]|1[0-2])[\/\-](0[1-9]|[12]\d|3[01])[\/\-](19|20)\d{2}\b/g,
  
  // Email addresses
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
  
  // Patient names (basic pattern - heuristic)
  patientName: /\b(patient|pt)[\s:]+[A-Z][a-z]+\s+[A-Z][a-z]+\b/gi,
  
  // Insurance policy numbers
  insurance: /\b(policy|ins|insurance)[#:\s]?\d{5,}\b/gi,
};

/**
 * Check if text contains potential PHI
 * Returns array of detected PHI types
 */
export function detectPHI(text: string): string[] {
  if (typeof text !== 'string') return [];
  
  const detected: string[] = [];
  
  for (const [type, pattern] of Object.entries(PHI_PATTERNS)) {
    if (pattern.test(text)) {
      detected.push(type);
    }
  }
  
  return detected;
}

/**
 * Check if text contains PHI (boolean)
 */
export function containsPHI(text: string): boolean {
  return detectPHI(text).length > 0;
}

/**
 * Sanitize text by removing potential PHI
 * Use with caution - may remove legitimate content
 */
export function sanitizePHI(text: string): string {
  if (typeof text !== 'string') return '';
  
  let sanitized = text;
  
  // Replace SSNs
  sanitized = sanitized.replace(PHI_PATTERNS.ssn, '[REDACTED-SSN]');
  
  // Replace phone numbers
  sanitized = sanitized.replace(PHI_PATTERNS.phone, '[REDACTED-PHONE]');
  
  // Replace medical record numbers
  sanitized = sanitized.replace(PHI_PATTERNS.medicalRecordNumber, '[REDACTED-MRN]');
  
  // Replace dates of birth
  sanitized = sanitized.replace(PHI_PATTERNS.dob, '[REDACTED-DOB]');
  
  // Replace emails
  sanitized = sanitized.replace(PHI_PATTERNS.email, '[REDACTED-EMAIL]');
  
  // Replace insurance numbers
  sanitized = sanitized.replace(PHI_PATTERNS.insurance, '[REDACTED-INSURANCE]');
  
  return sanitized;
}

// ============================================================================
// Zod Validators with Sanitization
// ============================================================================

/**
 * Custom Zod string transformer that sanitizes input
 */
export const sanitizedString = z.string().transform((val) => sanitizeString(val));

/**
 * Zod validator for shift reasons with PHI detection
 */
export const shiftReasonSchema = z
  .string()
  .min(1, 'Reason is required')
  .max(500, 'Reason must be 500 characters or less')
  .refine(
    (val) => !containsSqlInjection(val),
    'Input contains potentially dangerous characters'
  )
  .refine(
    (val) => !containsPHI(val),
    'Reason may contain protected health information (PHI). Please remove patient-specific details.'
  )
  .transform((val) => sanitizeString(val));

/**
 * Zod validator for email addresses
 */
export const emailSchema = z
  .string()
  .min(1, 'Email is required')
  .email('Invalid email address')
  .max(255, 'Email must be 255 characters or less')
  .transform((val) => val.toLowerCase().trim());

/**
 * Zod validator for passwords
 * Enforces strong password requirements
 */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be 128 characters or less')
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
    'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
  );

/**
 * Zod validator for names
 */
export const nameSchema = z
  .string()
  .min(1, 'Name is required')
  .max(100, 'Name must be 100 characters or less')
  .regex(
    /^[a-zA-Z\s\-'\.]+$/,
    'Name can only contain letters, spaces, hyphens, apostrophes, and periods'
  )
  .transform((val) => sanitizeString(val.trim()));

/**
 * Zod validator for invite codes
 */
export const inviteCodeSchema = z
  .string()
  .length(8, 'Invite code must be 8 characters')
  .regex(
    /^[A-Z0-9]+$/,
    'Invite code can only contain uppercase letters and numbers'
  );

/**
 * Zod validator for UUIDs
 */
export const uuidSchema = z
  .string()
  .uuid('Invalid UUID format');

/**
 * Zod validator for dates (ISO 8601)
 */
export const isoDateSchema = z
  .string()
  .datetime('Invalid date format');

/**
 * Zod validator for positive integers
 */
export const positiveIntSchema = z
  .number()
  .int()
  .positive('Value must be positive');

// ============================================================================
// Content Validation Helpers
// ============================================================================

/**
 * Validate that content doesn't contain malicious scripts
 */
export function validateNoScripts(content: string): boolean {
  if (typeof content !== 'string') return false;
  
  const scriptPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /on\w+\s*=/gi, // Event handlers like onclick=
    /<iframe/gi,
    /<object/gi,
    /<embed/gi,
  ];
  
  return !scriptPatterns.some(pattern => pattern.test(content));
}

/**
 * Validate file upload (for avatar uploads, etc.)
 */
export function validateFileUpload(
  file: File,
  options: {
    maxSizeMB?: number;
    allowedTypes?: string[];
  } = {}
): { valid: boolean; error?: string } {
  const { maxSizeMB = 5, allowedTypes = ['image/jpeg', 'image/png', 'image/webp'] } = options;
  
  // Check file size
  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    return { valid: false, error: `File size must be less than ${maxSizeMB}MB` };
  }
  
  // Check file type
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: `File type must be one of: ${allowedTypes.join(', ')}` };
  }
  
  return { valid: true };
}

/**
 * Validate URL for safety
 */
export function validateUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    // Only allow http and https protocols
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// ============================================================================
// Request Validation Helpers
// ============================================================================

/**
 * Validate request origin for CSRF protection
 * Compares request origin against allowed origins
 */
export function validateOrigin(
  requestOrigin: string | null,
  allowedOrigins: string[]
): boolean {
  if (!requestOrigin) return false;
  
  return allowedOrigins.some(origin => {
    // Exact match
    if (origin === requestOrigin) return true;
    
    // Wildcard subdomain match
    if (origin.startsWith('*.')) {
      const domain = origin.slice(2);
      return requestOrigin.endsWith(domain);
    }
    
    return false;
  });
}

/**
 * Extract and validate bearer token from Authorization header
 */
export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

// ============================================================================
// Export all utilities
// ============================================================================

export default {
  // XSS prevention
  escapeHtml,
  stripHtml,
  sanitizeString,
  sanitizeObject,
  
  // SQL injection prevention
  containsSqlInjection,
  sanitizeForSql,
  
  // PHI detection
  detectPHI,
  containsPHI,
  sanitizePHI,
  
  // Zod schemas
  sanitizedString,
  shiftReasonSchema,
  emailSchema,
  passwordSchema,
  nameSchema,
  inviteCodeSchema,
  uuidSchema,
  isoDateSchema,
  positiveIntSchema,
  
  // Content validation
  validateNoScripts,
  validateFileUpload,
  validateUrl,
  
  // Request validation
  validateOrigin,
  extractBearerToken,
};

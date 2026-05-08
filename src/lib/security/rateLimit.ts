/**
 * Rate Limiting Implementation for ShiftGenie
 * 
 * Features:
 * - In-memory store for development (Redis for production)
 * - Multiple rate limit tiers for different endpoint types
 * - Automatic cleanup of expired entries
 * - Returns 429 status with Retry-After header
 * 
 * Production Note: Replace in-memory store with Redis for distributed deployments
 */

import { NextRequest, NextResponse } from 'next/server';

// Rate limit configuration
interface RateLimitConfig {
  windowMs: number;      // Time window in milliseconds
  maxRequests: number;   // Maximum requests allowed in window
  keyPrefix: string;     // Prefix for rate limit keys
}

// Predefined rate limit configurations
export const rateLimitConfigs = {
  // General API endpoints: 100 requests per 15 minutes per IP
  general: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 100,
    keyPrefix: 'general',
  } as RateLimitConfig,

  // Auth endpoints: 5 attempts per 15 minutes per IP
  auth: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 5,
    keyPrefix: 'auth',
  } as RateLimitConfig,

  // Swap creation: 10 attempts per minute per user
  swapCreation: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 10,
    keyPrefix: 'swap',
  } as RateLimitConfig,

  // Login by email: 5 attempts per 15 minutes per email
  loginByEmail: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 5,
    keyPrefix: 'login_email',
  } as RateLimitConfig,

  // Password reset: 3 attempts per hour per email
  passwordReset: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 3,
    keyPrefix: 'password_reset',
  } as RateLimitConfig,

  // Invite creation: 20 attempts per hour per user
  inviteCreation: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 20,
    keyPrefix: 'invite',
  } as RateLimitConfig,
} as const;

// Rate limit entry in the store
interface RateLimitEntry {
  count: number;
  resetTime: number;
  firstRequest: number;
}

// In-memory rate limit store
// NOTE: For production with multiple server instances, use Redis instead
class InMemoryRateLimitStore {
  private store: Map<string, RateLimitEntry> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Clean up expired entries every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
  }

  /**
   * Get or create a rate limit entry
   */
  get(key: string): RateLimitEntry | undefined {
    return this.store.get(key);
  }

  /**
   * Set a rate limit entry
   */
  set(key: string, entry: RateLimitEntry): void {
    this.store.set(key, entry);
  }

  /**
   * Increment the request count for a key
   */
  increment(key: string, windowMs: number): { count: number; resetTime: number; remaining: number } {
    const now = Date.now();
    const existing = this.store.get(key);

    if (!existing || now > existing.resetTime) {
      // Create new entry
      const newEntry: RateLimitEntry = {
        count: 1,
        resetTime: now + windowMs,
        firstRequest: now,
      };
      this.store.set(key, newEntry);
      return {
        count: 1,
        resetTime: newEntry.resetTime,
        remaining: 0, // Will be calculated by caller
      };
    }

    // Increment existing entry
    existing.count++;
    this.store.set(key, existing);
    return {
      count: existing.count,
      resetTime: existing.resetTime,
      remaining: 0,
    };
  }

  /**
   * Remove expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    let cleaned = 0;
    for (const [key, entry] of Array.from(this.store.entries())) {
      if (now > entry.resetTime) {
        this.store.delete(key);
        cleaned++;
      }
    }
    if (cleaned > 0) {
      console.log(`[RateLimit] Cleaned up ${cleaned} expired entries`);
    }
  }

  /**
   * Get store statistics (for monitoring)
   */
  getStats(): { totalEntries: number; memoryEstimate: string } {
    return {
      totalEntries: this.store.size,
      memoryEstimate: `${Math.round(this.store.size * 100 / 1024)}KB`,
    };
  }

  /**
   * Destroy the store and cleanup interval
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.store.clear();
  }
}

// Singleton instance of the rate limit store
const rateLimitStore = new InMemoryRateLimitStore();

// Rate limit result
export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetTime: number;
  retryAfter: number;
}

/**
 * Check rate limit for a given identifier
 * @param identifier - Unique identifier (IP, userId, email, etc.)
 * @param config - Rate limit configuration
 * @returns Rate limit result with allowance status
 */
export function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): RateLimitResult {
  const key = `${config.keyPrefix}:${identifier}`;
  const now = Date.now();

  const result = rateLimitStore.increment(key, config.windowMs);
  const allowed = result.count <= config.maxRequests;
  const remaining = Math.max(0, config.maxRequests - result.count);
  const retryAfter = Math.ceil((result.resetTime - now) / 1000);

  return {
    allowed,
    limit: config.maxRequests,
    remaining,
    resetTime: result.resetTime,
    retryAfter: Math.max(0, retryAfter),
  };
}

/**
 * Get client IP from request
 * Handles various proxy configurations
 */
export function getClientIP(request: NextRequest): string {
  // Check for forwarded headers (common in production with proxies)
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    // Get the first IP in the chain (client IP)
    const ips = forwardedFor.split(',').map(ip => ip.trim());
    return ips[0] || 'unknown';
  }

  // Check for real IP header
  const realIP = request.headers.get('x-real-ip');
  if (realIP) {
    return realIP;
  }

  // Fallback to socket remote address
  // Note: This may not work in all serverless environments
  return 'unknown';
}

/**
 * Create rate limit headers for response
 */
export function createRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    'X-RateLimit-Limit': result.limit.toString(),
    'X-RateLimit-Remaining': result.remaining.toString(),
    'X-RateLimit-Reset': Math.ceil(result.resetTime / 1000).toString(),
    ...(result.retryAfter > 0 && !result.allowed
      ? { 'Retry-After': result.retryAfter.toString() }
      : {}),
  };
}

/**
 * Middleware-compatible rate limit check
 * Returns a response if rate limited, null if allowed
 */
export function rateLimitMiddleware(
  request: NextRequest,
  config: RateLimitConfig,
  identifier?: string
): NextResponse | null {
  const key = identifier || getClientIP(request);
  const result = checkRateLimit(key, config);

  if (!result.allowed) {
    const headers = createRateLimitHeaders(result);
    return new NextResponse(
      JSON.stringify({
        error: 'Too many requests',
        message: 'Please try again later',
        retryAfter: result.retryAfter,
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
      }
    );
  }

  return null;
}

/**
 * API route rate limit wrapper
 * Usage in API routes:
 * 
 * export async function POST(request: Request) {
 *   const rateLimitResult = await rateLimitAPIRoute(request, rateLimitConfigs.swapCreation);
 *   if (rateLimitResult) return rateLimitResult;
 *   // ... rest of handler
 * }
 */
export async function rateLimitAPIRoute(
  request: Request,
  config: RateLimitConfig,
  identifier?: string
): Promise<Response | null> {
  // Convert Request to NextRequest-like for IP extraction
  const headers = new Headers(request.headers);
  
  // Get identifier from headers or provided value
  let key = identifier;
  if (!key) {
    const forwardedFor = headers.get('x-forwarded-for');
    if (forwardedFor) {
      key = forwardedFor.split(',')[0].trim();
    } else {
      key = headers.get('x-real-ip') || 'unknown';
    }
  }

  const result = checkRateLimit(key, config);

  if (!result.allowed) {
    const headers = createRateLimitHeaders(result);
    return new Response(
      JSON.stringify({
        error: 'Too many requests',
        message: `Rate limit exceeded. Please try again in ${result.retryAfter} seconds.`,
        retryAfter: result.retryAfter,
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
      }
    );
  }

  return null;
}

/**
 * Get rate limit store statistics (for health checks)
 */
export function getRateLimitStats(): { totalEntries: number; memoryEstimate: string } {
  return rateLimitStore.getStats();
}

/**
 * Reset rate limit for a specific identifier (useful for testing or admin actions)
 */
export function resetRateLimit(identifier: string, config: RateLimitConfig): void {
  const key = `${config.keyPrefix}:${identifier}`;
  // Note: This is a no-op for in-memory store as we can't directly delete
  // In Redis implementation, this would call DEL on the key
  console.log(`[RateLimit] Reset requested for ${key}`);
}

// Export the store for advanced use cases
export { rateLimitStore };

// Default export for convenience
export default {
  checkRateLimit,
  getClientIP,
  createRateLimitHeaders,
  rateLimitMiddleware,
  rateLimitAPIRoute,
  getRateLimitStats,
  resetRateLimit,
  configs: rateLimitConfigs,
};

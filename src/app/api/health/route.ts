/**
 * Health Check API Endpoint for ShiftGenie
 * 
 * Features:
 * - System status monitoring
 * - Database connection check
 * - Rate limiting status
 * - Timestamp and version info
 * - Used for uptime monitoring and load balancer health checks
 */

import { NextResponse } from 'next/server';
import { checkDatabaseHealth, getDatabaseStats } from '@/lib/prisma';
import { getRateLimitStats } from '@/lib/security/rateLimit';

// ============================================================================
// Configuration
// ============================================================================

/**
 * Application version from package.json or environment
 */
const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0';

/**
 * Environment identifier
 */
const ENVIRONMENT = process.env.NODE_ENV || 'development';

/**
 * Build timestamp (set during build)
 */
const BUILD_TIMESTAMP = process.env.BUILD_TIMESTAMP || new Date().toISOString();

// ============================================================================
// Health Check Types
// ============================================================================

interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  environment: string;
  uptime: number;
  checks: {
    database: {
      status: 'healthy' | 'degraded' | 'unhealthy';
      responseTime: number;
      details?: {
        activeConnections?: number;
      };
    };
    memory: {
      status: 'healthy' | 'warning' | 'critical';
      used: number;
      total: number;
      percentage: number;
    };
    rateLimit: {
      status: 'healthy';
      entries: number;
      memoryEstimate: string;
    };
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get memory usage statistics
 */
function getMemoryStats(): { used: number; total: number; percentage: number } {
  const used = process.memoryUsage();
  const total = used.heapTotal;
  const usedHeap = used.heapUsed;
  
  return {
    used: Math.round(usedHeap / 1024 / 1024), // MB
    total: Math.round(total / 1024 / 1024), // MB
    percentage: Math.round((usedHeap / total) * 100),
  };
}

/**
 * Determine memory status based on usage
 */
function getMemoryStatus(percentage: number): 'healthy' | 'warning' | 'critical' {
  if (percentage < 70) return 'healthy';
  if (percentage < 85) return 'warning';
  return 'critical';
}

/**
 * Calculate overall health status
 */
function calculateOverallStatus(checks: HealthCheckResult['checks']): 'healthy' | 'degraded' | 'unhealthy' {
  // Database is critical
  if (checks.database.status === 'unhealthy') {
    return 'unhealthy';
  }
  
  // Memory warning degrades service
  if (checks.memory.status === 'critical') {
    return 'unhealthy';
  }
  
  if (checks.memory.status === 'warning' || checks.database.status === 'degraded') {
    return 'degraded';
  }
  
  return 'healthy';
}

// ============================================================================
// API Route Handlers
// ============================================================================

/**
 * GET /api/health
 * 
 * Returns comprehensive health check information.
 * Used by monitoring systems, load balancers, and uptime checkers.
 * 
 * Response codes:
 * - 200: All systems healthy
 * - 200 (with degraded status): Some non-critical issues
 * - 503: Critical system failure (database down, etc.)
 */
export async function GET(): Promise<NextResponse> {
  const startTime = Date.now();
  
  try {
    // Check database health
    const dbStartTime = Date.now();
    const dbConnected = await checkDatabaseHealth();
    const dbResponseTime = Date.now() - dbStartTime;
    const dbStats = dbConnected ? await getDatabaseStats() : null;
    
    // Get memory stats
    const memoryStats = getMemoryStats();
    
    // Get rate limit stats
    const rateLimitStats = getRateLimitStats();
    
    // Build health check result
    const healthCheck: HealthCheckResult = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: APP_VERSION,
      environment: ENVIRONMENT,
      uptime: process.uptime(),
      checks: {
        database: {
          status: dbConnected ? 'healthy' : 'unhealthy',
          responseTime: dbResponseTime,
          ...(dbStats?.activeConnections && {
            details: {
              activeConnections: dbStats.activeConnections,
            },
          }),
        },
        memory: {
          status: getMemoryStatus(memoryStats.percentage),
          used: memoryStats.used,
          total: memoryStats.total,
          percentage: memoryStats.percentage,
        },
        rateLimit: {
          status: 'healthy',
          entries: rateLimitStats.totalEntries,
          memoryEstimate: rateLimitStats.memoryEstimate,
        },
      },
    };
    
    // Calculate overall status
    healthCheck.status = calculateOverallStatus(healthCheck.checks);
    
    // Determine HTTP status code
    let statusCode = 200;
    if (healthCheck.status === 'unhealthy') {
      statusCode = 503; // Service Unavailable
    }
    
    // Add cache headers to prevent caching
    const headers = new Headers({
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    });
    
    return NextResponse.json(healthCheck, { 
      status: statusCode,
      headers,
    });
    
  } catch (error) {
    console.error('Health check failed:', error);
    
    // Return unhealthy status on error
    return NextResponse.json(
      {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        version: APP_VERSION,
        environment: ENVIRONMENT,
        uptime: process.uptime(),
        error: 'Health check execution failed',
        checks: {
          database: { status: 'unhealthy', responseTime: 0 },
          memory: { status: 'critical', used: 0, total: 0, percentage: 100 },
          rateLimit: { status: 'healthy', entries: 0, memoryEstimate: '0KB' },
        },
      },
      { 
        status: 503,
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      }
    );
  }
}

/**
 * HEAD /api/health
 * 
 * Lightweight health check for load balancers.
 * Returns only status code, no body.
 */
export async function HEAD(): Promise<NextResponse> {
  try {
    const dbConnected = await checkDatabaseHealth();
    
    if (!dbConnected) {
      return new NextResponse(null, { status: 503 });
    }
    
    return new NextResponse(null, { status: 200 });
  } catch {
    return new NextResponse(null, { status: 503 });
  }
}

// ============================================================================
// Additional Endpoints for Detailed Monitoring
// ============================================================================

/**
 * GET /api/health/detailed
 * 
 * Returns detailed health information including:
 * - All checks from basic endpoint
 * - Environment variables (sanitized)
 * - Dependency versions
 * - Recent error counts
 * 
 * Note: This endpoint should be protected in production
 */
export async function POST(request: Request): Promise<NextResponse> {
  // Check for admin token or secret
  const authHeader = request.headers.get('authorization');
  const secretToken = process.env.HEALTH_CHECK_SECRET;
  
  if (secretToken && authHeader !== `Bearer ${secretToken}`) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }
  
  // Return detailed health info
  const basicHealth = await GET();
  const basicData = await basicHealth.json();
  
  const detailedHealth = {
    ...basicData,
    details: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      pid: process.pid,
      buildTimestamp: BUILD_TIMESTAMP,
      env: {
        NODE_ENV: process.env.NODE_ENV,
        // Don't expose sensitive env vars
        HAS_DATABASE_URL: !!process.env.DATABASE_URL,
        HAS_NEXTAUTH_SECRET: !!process.env.NEXTAUTH_SECRET,
        HAS_SUPABASE_URL: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
      },
    },
  };
  
  return NextResponse.json(detailedHealth);
}

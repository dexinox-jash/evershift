/**
 * Cron Job API Endpoint for ShiftGenie
 * 
 * Features:
 * - Protected by secret header
 * - Scheduled task execution
 * - Job result tracking
 * - Error handling and reporting
 * 
 * Triggered by external cron service (Vercel Cron, Upstash, etc.)
 */

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { addCoins, COIN_REWARDS } from '@/lib/coins/coinManager';
import { createNotification } from '@/lib/notifications/notificationService';

// ============================================================================
// Configuration
// ============================================================================

/**
 * Cron secret for authentication
 * Must match the secret configured in your cron service
 */
const CRON_SECRET = process.env.CRON_SECRET;

/**
 * Job execution timeout (milliseconds)
 */
const JOB_TIMEOUT = 30000; // 30 seconds

// ============================================================================
// Job Types
// ============================================================================

type JobName = 'checkExpiredReservations' | 'resetMonthlyCoins' | 'notifyCoinExpiration';

interface JobResult {
  name: JobName;
  success: boolean;
  executedAt: string;
  duration: number;
  affectedCount?: number;
  error?: string;
}

interface CronResponse {
  success: boolean;
  timestamp: string;
  jobs: JobResult[];
  summary: {
    total: number;
    successful: number;
    failed: number;
  };
}

// ============================================================================
// Job Implementations
// ============================================================================

/**
 * Check and expire old swap reservations
 * Releases coins back to reservers when reservations expire
 * NOTE: swapReservation model not implemented yet - stubbed for build
 */
async function checkExpiredReservations(): Promise<{ success: boolean; affectedCount: number; error?: string }> {
  // TODO: Implement when swapReservation model is added to schema
  return { success: true, affectedCount: 0 };
}

/**
 * Reset monthly coin bonuses for all users
 * Typically run at the start of each month
 * NOTE: coinTransaction model not implemented yet - stubbed for build
 */
async function resetMonthlyCoins(): Promise<{ success: boolean; affectedCount: number; error?: string }> {
  // TODO: Implement when coinTransaction model is added to schema
  return { success: true, affectedCount: 0 };
}

/**
 * Notify users about expiring coins
 * Sends reminders before coins expire
 * NOTE: lastLoginAt field not implemented yet - stubbed for build
 */
async function notifyCoinExpiration(): Promise<{ success: boolean; affectedCount: number; error?: string }> {
  // TODO: Implement when lastLoginAt field is added to User model
  return { success: true, affectedCount: 0 };
}

// ============================================================================
// Job Executor
// ============================================================================

/**
 * Execute a job with timeout
 */
async function executeJob(
  name: JobName,
  jobFn: () => Promise<{ success: boolean; affectedCount: number; error?: string }>
): Promise<JobResult> {
  const startTime = Date.now();
  
  try {
    // Create a timeout promise
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Job timeout')), JOB_TIMEOUT);
    });
    
    // Race between job and timeout
    const result = await Promise.race([
      jobFn(),
      timeoutPromise,
    ]);
    
    const duration = Date.now() - startTime;
    
    return {
      name,
      success: result.success,
      executedAt: new Date().toISOString(),
      duration,
      affectedCount: result.affectedCount,
      ...(result.error && { error: result.error }),
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    
    return {
      name,
      success: false,
      executedAt: new Date().toISOString(),
      duration,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// ============================================================================
// API Route Handler
// ============================================================================

/**
 * POST /api/cron
 * 
 * Executes scheduled cron jobs.
 * Protected by CRON_SECRET header.
 * 
 * Headers required:
 * - Authorization: Bearer <CRON_SECRET>
 * 
 * Query parameters:
 * - jobs: Comma-separated list of jobs to run (optional, defaults to all)
 * 
 * Example:
 * POST /api/cron?jobs=checkExpiredReservations,notifyCoinExpiration
 * Authorization: Bearer your-secret-token
 */
export async function POST(request: Request): Promise<NextResponse> {
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  const expectedAuth = `Bearer ${CRON_SECRET}`;
  
  if (!CRON_SECRET) {
    console.error('CRON_SECRET not configured');
    return NextResponse.json(
      { error: 'Cron not configured', message: 'CRON_SECRET environment variable is not set' },
      { status: 500 }
    );
  }
  
  if (authHeader !== expectedAuth) {
    console.warn('Invalid cron authorization attempt');
    return NextResponse.json(
      { error: 'Unauthorized', message: 'Invalid or missing authorization' },
      { status: 401 }
    );
  }
  
  // Parse query parameters
  const url = new URL(request.url);
  const requestedJobs = url.searchParams.get('jobs')?.split(',').filter(Boolean) as JobName[] | undefined;
  
  // Define available jobs
  const availableJobs: Record<JobName, () => Promise<{ success: boolean; affectedCount: number; error?: string }>> = {
    checkExpiredReservations,
    resetMonthlyCoins,
    notifyCoinExpiration,
  };
  
  // Determine which jobs to run
  const jobsToRun: JobName[] = requestedJobs && requestedJobs.length > 0
    ? requestedJobs.filter(job => job in availableJobs)
    : Object.keys(availableJobs) as JobName[];
  
  if (requestedJobs && jobsToRun.length !== requestedJobs.length) {
    const invalidJobs = requestedJobs.filter(job => !(job in availableJobs));
    return NextResponse.json(
      { error: 'Invalid job names', invalidJobs, validJobs: Object.keys(availableJobs) },
      { status: 400 }
    );
  }
  
  // Execute jobs
  const results: JobResult[] = [];
  
  for (const jobName of jobsToRun) {
    console.log(`[Cron] Executing job: ${jobName}`);
    const result = await executeJob(jobName, availableJobs[jobName]);
    results.push(result);
    
    if (result.success) {
      console.log(`[Cron] Job ${jobName} completed: ${result.affectedCount} items affected`);
    } else {
      console.error(`[Cron] Job ${jobName} failed: ${result.error}`);
    }
  }
  
  // Build response
  const response: CronResponse = {
    success: results.every(r => r.success),
    timestamp: new Date().toISOString(),
    jobs: results,
    summary: {
      total: results.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
    },
  };
  
  // Return appropriate status code
  const statusCode = response.summary.failed === 0 ? 200 : 
                     response.summary.successful > 0 ? 207 : // Partial success
                     500;
  
  return NextResponse.json(response, { status: statusCode });
}

/**
 * GET /api/cron
 * 
 * Returns information about available cron jobs.
 * Protected by CRON_SECRET.
 */
export async function GET(request: Request): Promise<NextResponse> {
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  const expectedAuth = `Bearer ${CRON_SECRET}`;
  
  if (!CRON_SECRET) {
    return NextResponse.json(
      { error: 'Cron not configured' },
      { status: 500 }
    );
  }
  
  if (authHeader !== expectedAuth) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }
  
  return NextResponse.json({
    availableJobs: [
      {
        name: 'checkExpiredReservations',
        description: 'Check and expire old swap reservations, refund coins',
        schedule: '0 */6 * * *', // Every 6 hours
      },
      {
        name: 'resetMonthlyCoins',
        description: 'Award monthly coin bonuses to active users',
        schedule: '0 0 1 * *', // First day of each month
      },
      {
        name: 'notifyCoinExpiration',
        description: 'Notify users about expiring coins',
        schedule: '0 9 * * 1', // Every Monday at 9 AM
      },
    ],
    usage: {
      method: 'POST',
      headers: { Authorization: 'Bearer <CRON_SECRET>' },
      queryParams: {
        jobs: 'Optional comma-separated list of jobs to run. If omitted, all jobs run.',
      },
    },
  });
}

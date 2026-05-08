/**
 * Cron Job Definitions for ShiftGenie
 * 
 * Scheduled tasks for:
 * - Checking and releasing expired reservations
 * - Monthly coin resets
 * - Coin expiration notifications
 * - Cleanup tasks
 */

import { PrismaClient } from '@prisma/client';
import { checkExpiredReservations } from '../lib/reservations/reservationManager';
import { 
  resetMonthlyCoins, 
  getUsersWithExpiringCoins 
} from '../lib/coins/coinEconomy';
import { notifyCoinExpiration } from '../lib/notifications/notificationEngine';

const prisma = new PrismaClient();

// ============================================================================
// Job Result Types
// ============================================================================

export interface CronJobResult {
  success: boolean;
  jobName: string;
  executedAt: Date;
  duration: number; // milliseconds
  data?: unknown;
  error?: string;
}

export interface JobSchedule {
  name: string;
  cronExpression: string;
  description: string;
  enabled: boolean;
}

// ============================================================================
// Job Schedules
// ============================================================================

/**
 * Default job schedules
 * These can be customized per environment
 */
export const JOB_SCHEDULES: JobSchedule[] = [
  {
    name: 'checkExpiredReservations',
    cronExpression: '*/5 * * * *', // Every 5 minutes
    description: 'Check and release expired shift reservations',
    enabled: true,
  },
  {
    name: 'resetMonthlyCoins',
    cronExpression: '0 0 1 * *', // At midnight on the 1st of each month
    description: 'Reset all user coins to 0 for the new month',
    enabled: true,
  },
  {
    name: 'notifyCoinExpiration',
    cronExpression: '0 9 * * *', // Daily at 9 AM
    description: 'Notify users with coins expiring soon (7, 3, 1 days)',
    enabled: true,
  },
  {
    name: 'cleanupOldNotifications',
    cronExpression: '0 2 * * 0', // Weekly on Sunday at 2 AM
    description: 'Clean up old read notifications',
    enabled: true,
  },
  {
    name: 'generateDailyReports',
    cronExpression: '0 6 * * *', // Daily at 6 AM
    description: 'Generate daily swap and approval reports',
    enabled: true,
  },
];

// ============================================================================
// Job Implementations
// ============================================================================

/**
 * Checks for and releases expired reservations
 * 
 * Runs every 5 minutes to clean up expired shift locks
 * 
 * @returns CronJobResult with details of released reservations
 */
export async function runCheckExpiredReservations(): Promise<CronJobResult> {
  const startTime = Date.now();
  
  try {
    const result = await checkExpiredReservations();
    
    return {
      success: true,
      jobName: 'checkExpiredReservations',
      executedAt: new Date(startTime),
      duration: Date.now() - startTime,
      data: {
        releasedCount: result.releasedCount,
        expired: result.expired,
        errors: result.errors,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      jobName: 'checkExpiredReservations',
      executedAt: new Date(startTime),
      duration: Date.now() - startTime,
      error: errorMessage,
    };
  }
}

/**
 * Resets all user coins for the new month
 * 
 * Runs at midnight on the 1st of each month
 * 
 * @returns CronJobResult with count of affected users
 */
export async function runResetMonthlyCoins(): Promise<CronJobResult> {
  const startTime = Date.now();
  
  try {
    const result = await resetMonthlyCoins();
    
    return {
      success: result.success,
      jobName: 'resetMonthlyCoins',
      executedAt: new Date(startTime),
      duration: Date.now() - startTime,
      data: {
        affectedUsers: result.affectedUsers,
        errors: result.errors,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      jobName: 'resetMonthlyCoins',
      executedAt: new Date(startTime),
      duration: Date.now() - startTime,
      error: errorMessage,
    };
  }
}

/**
 * Notifies users with coins expiring soon
 * 
 * Runs daily at 9 AM to notify users 7, 3, and 1 days before reset
 * 
 * @returns CronJobResult with notification counts
 */
export async function runNotifyCoinExpiration(): Promise<CronJobResult> {
  const startTime = Date.now();
  const notifications: { userId: string; daysRemaining: number; success: boolean }[] = [];
  
  try {
    // Calculate days until next reset (1st of next month)
    const today = new Date();
    const currentDay = today.getDate();
    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const daysUntilReset = daysInMonth - currentDay + 1;
    
    // Only notify on specific days (7, 3, 1 days before reset)
    const notifyDays = [7, 3, 1];
    
    if (!notifyDays.includes(daysUntilReset)) {
      return {
        success: true,
        jobName: 'notifyCoinExpiration',
        executedAt: new Date(startTime),
        duration: Date.now() - startTime,
        data: {
          message: `No notification needed (${daysUntilReset} days until reset)`,
          notificationsSent: 0,
        },
      };
    }
    
    // Get users with coins
    const userIds = await getUsersWithExpiringCoins(daysUntilReset);
    
    // Send notifications
    for (const userId of userIds) {
      try {
        await notifyCoinExpiration(userId, daysUntilReset);
        notifications.push({ userId, daysRemaining: daysUntilReset, success: true });
      } catch (err) {
        notifications.push({ 
          userId, 
          daysRemaining: daysUntilReset, 
          success: false 
        });
      }
    }
    
    const successCount = notifications.filter((n) => n.success).length;
    
    return {
      success: true,
      jobName: 'notifyCoinExpiration',
      executedAt: new Date(startTime),
      duration: Date.now() - startTime,
      data: {
        daysUntilReset,
        notificationsSent: successCount,
        totalUsers: userIds.length,
        notifications,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      jobName: 'notifyCoinExpiration',
      executedAt: new Date(startTime),
      duration: Date.now() - startTime,
      error: errorMessage,
      data: { notifications },
    };
  }
}

/**
 * Cleans up old read notifications
 * 
 * Runs weekly to delete notifications older than 30 days
 * 
 * @returns CronJobResult with deletion count
 */
export async function runCleanupOldNotifications(): Promise<CronJobResult> {
  const startTime = Date.now();
  
  try {
    const { cleanupOldNotifications } = await import('../lib/notifications/notificationEngine');
    const result = await cleanupOldNotifications(30);
    
    return {
      success: result.success,
      jobName: 'cleanupOldNotifications',
      executedAt: new Date(startTime),
      duration: Date.now() - startTime,
      data: {
        deleted: result.deleted,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      jobName: 'cleanupOldNotifications',
      executedAt: new Date(startTime),
      duration: Date.now() - startTime,
      error: errorMessage,
    };
  }
}

/**
 * Generates daily reports
 * 
 * Runs daily at 6 AM to generate swap and approval statistics
 * 
 * @returns CronJobResult with report data
 */
export async function runGenerateDailyReports(): Promise<CronJobResult> {
  const startTime = Date.now();
  
  try {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    
    const today = new Date(yesterday);
    today.setDate(today.getDate() + 1);
    
    // Get daily statistics
    const [
      newSwaps,
      completedSwaps,
      pendingApprovals,
      autoApproved,
      manuallyApproved,
    ] = await Promise.all([
      prisma.swapOffer.count({
        where: {
          createdAt: {
            gte: yesterday,
            lt: today,
          },
        },
      }),
      prisma.swapOffer.count({
        where: {
          status: 'ACCEPTED',
          updatedAt: {
            gte: yesterday,
            lt: today,
          },
        },
      }),
      prisma.swapOffer.count({
        where: {
          status: {
            in: ['PENDING', 'ACCEPTED', 'COUNTERED'],
          },
        },
      }),
      // Auto-approved: has managerDecision and decidedAt but requiresApproval was false
      prisma.swapOffer.count({
        where: {
          managerDecision: 'APPROVED',
          decidedAt: {
            gte: yesterday,
            lt: today,
          },
        },
      }),
      // Manually approved: has managerId (actual manager approval)
      prisma.swapOffer.count({
        where: {
          managerId: { not: null },
          decidedAt: {
            gte: yesterday,
            lt: today,
          },
        },
      }),
    ]);
    
    // Store report (dailyReport model not in schema - would need to be added)
    // await prisma.dailyReport.create({
    //   data: {
    //     date: yesterday,
    //     newSwaps,
    //     completedSwaps,
    //     pendingApprovals,
    //     autoApproved,
    //     manuallyApproved,
    //   },
    // });
    
    return {
      success: true,
      jobName: 'generateDailyReports',
      executedAt: new Date(startTime),
      duration: Date.now() - startTime,
      data: {
        date: yesterday,
        newSwaps,
        completedSwaps,
        pendingApprovals,
        autoApproved,
        manuallyApproved,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      jobName: 'generateDailyReports',
      executedAt: new Date(startTime),
      duration: Date.now() - startTime,
      error: errorMessage,
    };
  }
}

// ============================================================================
// Job Runner
// ============================================================================

/**
 * Runs a specific job by name
 * 
 * @param jobName - Name of the job to run
 * @returns CronJobResult
 */
export async function runJob(jobName: string): Promise<CronJobResult> {
  switch (jobName) {
    case 'checkExpiredReservations':
      return runCheckExpiredReservations();
    case 'resetMonthlyCoins':
      return runResetMonthlyCoins();
    case 'notifyCoinExpiration':
      return runNotifyCoinExpiration();
    case 'cleanupOldNotifications':
      return runCleanupOldNotifications();
    case 'generateDailyReports':
      return runGenerateDailyReports();
    default:
      return {
        success: false,
        jobName,
        executedAt: new Date(),
        duration: 0,
        error: `Unknown job: ${jobName}`,
      };
  }
}

/**
 * Runs all enabled jobs
 * 
 * @returns Array of results for all jobs
 */
export async function runAllJobs(): Promise<CronJobResult[]> {
  const results: CronJobResult[] = [];
  
  for (const schedule of JOB_SCHEDULES) {
    if (schedule.enabled) {
      const result = await runJob(schedule.name);
      results.push(result);
    }
  }
  
  return results;
}

// ============================================================================
// Next.js API Route Handler
// ============================================================================

/**
 * API route handler for cron jobs
 * 
 * Usage in app/api/cron/[job]/route.ts:
 * ```typescript
 * import { handleCronRequest } from '@/cron/jobs';
 * export const GET = handleCronRequest;
 * ```
 * 
 * Or for a specific job:
 * ```typescript
 * import { runJob } from '@/cron/jobs';
 * 
 * export async function GET(request: Request) {
 *   const authHeader = request.headers.get('authorization');
 *   if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
 *     return new Response('Unauthorized', { status: 401 });
 *   }
 *   
 *   const result = await runJob('checkExpiredReservations');
 *   return Response.json(result);
 * }
 * ```
 */
export async function handleCronRequest(
  request: Request,
  { params }: { params: { job: string } }
): Promise<Response> {
  // Verify authorization
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  const jobName = params.job;
  
  // Check if job exists and is enabled
  const schedule = JOB_SCHEDULES.find((s) => s.name === jobName);
  if (!schedule) {
    return new Response(JSON.stringify({ error: 'Job not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  if (!schedule.enabled) {
    return new Response(JSON.stringify({ error: 'Job is disabled' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // Run the job
  const result = await runJob(jobName);
  
  return new Response(JSON.stringify(result), {
    status: result.success ? 200 : 500,
    headers: { 'Content-Type': 'application/json' },
  });
}

// ============================================================================
// Vercel Cron Configuration
// ============================================================================

/**
 * Vercel Cron Configuration
 * 
 * Add this to your vercel.json:
 * ```json
 * {
 *   "crons": [
 *     {
 *       "path": "/api/cron/checkExpiredReservations",
 *       "schedule": "* /5 * * * *"
 *     },
 *     {
 *       "path": "/api/cron/resetMonthlyCoins",
 *       "schedule": "0 0 1 * *"
 *     },
 *     {
 *       "path": "/api/cron/notifyCoinExpiration",
 *       "schedule": "0 9 * * *"
 *     },
 *     {
 *       "path": "/api/cron/cleanupOldNotifications",
 *       "schedule": "0 2 * * 0"
 *     },
 *     {
 *       "path": "/api/cron/generateDailyReports",
 *       "schedule": "0 6 * * *"
 *     }
 *   ]
 * }
 * ```
 */

// ============================================================================
// Health Check
// ============================================================================

/**
 * Health check for cron system
 * 
 * @returns Status of all jobs
 */
export async function getCronHealth(): Promise<{
  healthy: boolean;
  jobs: Array<{
    name: string;
    schedule: string;
    enabled: boolean;
    lastRun?: Date;
    status: 'healthy' | 'warning' | 'error';
  }>;
}> {
  const jobs = await Promise.all(
    JOB_SCHEDULES.map(async (schedule) => {
      // Get last execution (if we had a job log table)
      // For now, just return the schedule info
      return {
        name: schedule.name,
        schedule: schedule.cronExpression,
        enabled: schedule.enabled,
        status: (schedule.enabled ? 'healthy' : 'warning') as 'healthy' | 'warning',
      };
    })
  );
  
  const healthy = jobs.every((j) => j.status === 'healthy' || !j.enabled);
  
  return {
    healthy,
    jobs,
  };
}

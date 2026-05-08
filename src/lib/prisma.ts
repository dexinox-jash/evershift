/**
 * Prisma Client Configuration for ShiftGenie
 * 
 * Features:
 * - Singleton pattern for development hot-reload
 * - Connection pooling configuration
 * - Query logging for development
 * - Row Level Security (RLS) setup documentation
 * - Health check utilities
 */

import { PrismaClient } from '@prisma/client';

// ============================================================================
// Prisma Client Singleton
// ============================================================================

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Prisma client with logging configuration
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? [
            { emit: 'event', level: 'query' },
            { emit: 'stdout', level: 'error' },
            { emit: 'stdout', level: 'warn' },
          ]
        : [{ emit: 'stdout', level: 'error' }],
    
    // Connection pooling configuration
    // Adjust based on your database plan and traffic
    datasourceUrl: process.env.DATABASE_URL,
  });

// Store in global for hot-reload in development
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

// ============================================================================
// Query Logging (Development Only)
// ============================================================================

if (process.env.NODE_ENV === 'development') {
  // @ts-expect-error - Prisma query event type
  prisma.$on('query', (e: { query: string; params: string; duration: number }) => {
    console.log('Query: ' + e.query);
    console.log('Params: ' + e.params);
    console.log('Duration: ' + e.duration + 'ms');
    console.log('---');
  });
}

// ============================================================================
// Connection Health Check
// ============================================================================

/**
 * Check database connection health
 * Returns true if connected, false otherwise
 */
export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    // Simple query to check connection
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    console.error('Database health check failed:', error);
    return false;
  }
}

/**
 * Get database connection statistics
 */
export async function getDatabaseStats(): Promise<{
  connected: boolean;
  poolSize?: number;
  activeConnections?: number;
}> {
  try {
    const connected = await checkDatabaseHealth();
    
    if (!connected) {
      return { connected: false };
    }
    
    // Get connection pool stats (PostgreSQL specific)
    // Note: This requires appropriate permissions
    const stats = await prisma.$queryRaw`
      SELECT 
        count(*) as active_connections
      FROM pg_stat_activity 
      WHERE datname = current_database()
    ` as Array<{ active_connections: bigint }>;
    
    return {
      connected: true,
      activeConnections: Number(stats[0]?.active_connections || 0),
    };
  } catch (error) {
    console.error('Failed to get database stats:', error);
    return { connected: false };
  }
}

// ============================================================================
// Row Level Security (RLS) Setup Documentation
// ============================================================================

/**
 * ROW LEVEL SECURITY SETUP FOR SUPABASE
 * 
 * This section documents the RLS policies that should be applied when using
 * Supabase PostgreSQL. Run these SQL commands in your Supabase SQL editor.
 * 
 * Note: RLS must be enabled on each table individually.
 */

export const RLS_SETUP_SQL = `
-- ============================================================================
-- Row Level Security Setup for ShiftGenie
-- Run these commands in Supabase SQL Editor
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Account" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Facility" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FacilityMember" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Shift" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SwapRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SwapReservation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CoinTransaction" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Invite" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VerificationToken" ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- User Table Policies
-- ============================================================================

-- Users can read their own data
CREATE POLICY "Users can read own data" ON "User"
  FOR SELECT USING (auth.uid()::text = id);

-- Users can update their own data (limited fields)
CREATE POLICY "Users can update own profile" ON "User"
  FOR UPDATE USING (auth.uid()::text = id)
  WITH CHECK (auth.uid()::text = id);

-- Only admins can delete users (handled in application layer)
-- No DELETE policy for users

-- ============================================================================
-- Facility Table Policies
-- ============================================================================

-- Anyone can read facility basic info
CREATE POLICY "Anyone can read facilities" ON "Facility"
  FOR SELECT USING (true);

-- Only facility admins can update their facility
CREATE POLICY "Facility admins can update" ON "Facility"
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM "FacilityMember" 
      WHERE "FacilityMember"."facilityId" = "Facility".id 
      AND "FacilityMember"."userId" = auth.uid()::text
      AND "FacilityMember".role IN ('ADMIN', 'OWNER')
    )
  );

-- Only owners can delete facilities
CREATE POLICY "Facility owners can delete" ON "Facility"
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM "FacilityMember" 
      WHERE "FacilityMember"."facilityId" = "Facility".id 
      AND "FacilityMember"."userId" = auth.uid()::text
      AND "FacilityMember".role = 'OWNER'
    )
  );

-- ============================================================================
-- FacilityMember Table Policies
-- ============================================================================

-- Members can read their own memberships
CREATE POLICY "Members can read own memberships" ON "FacilityMember"
  FOR SELECT USING ("userId" = auth.uid()::text);

-- Facility admins can read all members of their facility
CREATE POLICY "Admins can read facility members" ON "FacilityMember"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "FacilityMember" AS fm
      WHERE fm."facilityId" = "FacilityMember"."facilityId"
      AND fm."userId" = auth.uid()::text
      AND fm.role IN ('ADMIN', 'OWNER')
    )
  );

-- Only admins can create/update/delete members
CREATE POLICY "Admins can manage members" ON "FacilityMember"
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM "FacilityMember" AS fm
      WHERE fm."facilityId" = "FacilityMember"."facilityId"
      AND fm."userId" = auth.uid()::text
      AND fm.role IN ('ADMIN', 'OWNER')
    )
  );

-- ============================================================================
-- Shift Table Policies
-- ============================================================================

-- Users can read shifts in their facilities
CREATE POLICY "Users can read facility shifts" ON "Shift"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "FacilityMember"
      WHERE "FacilityMember"."facilityId" = "Shift"."facilityId"
      AND "FacilityMember"."userId" = auth.uid()::text
    )
  );

-- Users can read their own assigned shifts
CREATE POLICY "Users can read own shifts" ON "Shift"
  FOR SELECT USING ("assignedToId" = auth.uid()::text);

-- Admins can create shifts
CREATE POLICY "Admins can create shifts" ON "Shift"
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM "FacilityMember"
      WHERE "FacilityMember"."facilityId" = "Shift"."facilityId"
      AND "FacilityMember"."userId" = auth.uid()::text
      AND "FacilityMember".role IN ('ADMIN', 'OWNER', 'MANAGER')
    )
  );

-- Admins can update shifts
CREATE POLICY "Admins can update shifts" ON "Shift"
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM "FacilityMember"
      WHERE "FacilityMember"."facilityId" = "Shift"."facilityId"
      AND "FacilityMember"."userId" = auth.uid()::text
      AND "FacilityMember".role IN ('ADMIN', 'OWNER', 'MANAGER')
    )
  );

-- ============================================================================
-- SwapRequest Table Policies
-- ============================================================================

-- Users can read swap requests in their facilities
CREATE POLICY "Users can read facility swaps" ON "SwapRequest"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "FacilityMember"
      WHERE "FacilityMember"."facilityId" = "SwapRequest"."facilityId"
      AND "FacilityMember"."userId" = auth.uid()::text
    )
  );

-- Users can create swap requests for their own shifts
CREATE POLICY "Users can create own swap requests" ON "SwapRequest"
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Shift"
      WHERE "Shift".id = "SwapRequest"."requesterShiftId"
      AND "Shift"."assignedToId" = auth.uid()::text
    )
  );

-- Requester and admins can update swap requests
CREATE POLICY "Requester can update own swaps" ON "SwapRequest"
  FOR UPDATE USING (
    "requesterId" = auth.uid()::text OR
    EXISTS (
      SELECT 1 FROM "FacilityMember"
      WHERE "FacilityMember"."facilityId" = "SwapRequest"."facilityId"
      AND "FacilityMember"."userId" = auth.uid()::text
      AND "FacilityMember".role IN ('ADMIN', 'OWNER', 'MANAGER')
    )
  );

-- ============================================================================
-- SwapReservation Table Policies
// ============================================================================

-- Users can read their own reservations
CREATE POLICY "Users can read own reservations" ON "SwapReservation"
  FOR SELECT USING ("reserverId" = auth.uid()::text);

-- Users can create reservations
CREATE POLICY "Users can create reservations" ON "SwapReservation"
  FOR INSERT WITH CHECK ("reserverId" = auth.uid()::text);

-- Users can cancel their own reservations
CREATE POLICY "Users can cancel own reservations" ON "SwapReservation"
  FOR DELETE USING ("reserverId" = auth.uid()::text);

-- ============================================================================
-- CoinTransaction Table Policies
// ============================================================================

-- Users can read their own transactions
CREATE POLICY "Users can read own transactions" ON "CoinTransaction"
  FOR SELECT USING ("userId" = auth.uid()::text);

-- Only system can create transactions (handled via service role)
CREATE POLICY "System can create transactions" ON "CoinTransaction"
  FOR INSERT WITH CHECK (false); -- Application layer only

-- ============================================================================
-- Invite Table Policies
// ============================================================================

-- Admins can read invites for their facility
CREATE POLICY "Admins can read facility invites" ON "Invite"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "FacilityMember"
      WHERE "FacilityMember"."facilityId" = "Invite"."facilityId"
      AND "FacilityMember"."userId" = auth.uid()::text
      AND "FacilityMember".role IN ('ADMIN', 'OWNER')
    )
  );

-- Admins can create invites
CREATE POLICY "Admins can create invites" ON "Invite"
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM "FacilityMember"
      WHERE "FacilityMember"."facilityId" = "Invite"."facilityId"
      AND "FacilityMember"."userId" = auth.uid()::text
      AND "FacilityMember".role IN ('ADMIN', 'OWNER')
    )
  );

-- Admins can delete invites
CREATE POLICY "Admins can delete invites" ON "Invite"
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM "FacilityMember"
      WHERE "FacilityMember"."facilityId" = "Invite"."facilityId"
      AND "FacilityMember"."userId" = auth.uid()::text
      AND "FacilityMember".role IN ('ADMIN', 'OWNER')
    )
  );
`;

/**
 * Print RLS setup instructions
 */
export function printRLSInstructions(): void {
  console.log('='.repeat(80));
  console.log('ROW LEVEL SECURITY SETUP INSTRUCTIONS');
  console.log('='.repeat(80));
  console.log('');
  console.log('To enable Row Level Security in Supabase:');
  console.log('');
  console.log('1. Go to your Supabase dashboard');
  console.log('2. Open the SQL Editor');
  console.log('3. Create a new query');
  console.log('4. Copy and paste the SQL from RLS_SETUP_SQL');
  console.log('5. Run the query');
  console.log('');
  console.log('The SQL commands are available in:');
  console.log('  import { RLS_SETUP_SQL } from "@/lib/prisma"');
  console.log('');
  console.log('='.repeat(80));
}

// ============================================================================
// Connection Pooling Configuration
// ============================================================================

/**
 * Connection pooling settings for different environments
 */
export const CONNECTION_POOL_CONFIG = {
  development: {
    min: 2,
    max: 10,
    acquireTimeoutMillis: 30000,
    createTimeoutMillis: 30000,
    destroyTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    reapIntervalMillis: 1000,
  },
  production: {
    min: 5,
    max: 20,
    acquireTimeoutMillis: 60000,
    createTimeoutMillis: 60000,
    destroyTimeoutMillis: 10000,
    idleTimeoutMillis: 60000,
    reapIntervalMillis: 1000,
  },
};

/**
 * Get connection pool config for current environment
 */
export function getConnectionPoolConfig() {
  return CONNECTION_POOL_CONFIG[
    process.env.NODE_ENV === 'production' ? 'production' : 'development'
  ];
}

// ============================================================================
// Graceful Shutdown
// ============================================================================

/**
 * Disconnect Prisma client gracefully
 * Call this when shutting down the application
 */
export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
  console.log('Prisma client disconnected');
}

// Handle graceful shutdown
if (typeof process !== 'undefined') {
  process.on('beforeExit', async () => {
    await disconnectPrisma();
  });
  
  process.on('SIGINT', async () => {
    await disconnectPrisma();
    process.exit(0);
  });
  
  process.on('SIGTERM', async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

// ============================================================================
// Export
// ============================================================================

export default prisma;

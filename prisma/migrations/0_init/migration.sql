-- ShiftGenie 2.0 - Initial Database Migration
-- PostgreSQL Schema for shift-bartering platform

-- ============================================================================
-- CREATE ENUMS
-- ============================================================================

CREATE TYPE "user_role" AS ENUM ('NURSE', 'MANAGER', 'ADMIN');
CREATE TYPE "shift_type" AS ENUM ('DAY', 'EVENING', 'NIGHT');
CREATE TYPE "pay_tier" AS ENUM ('BASE', 'WEEKEND_DAY', 'WEEKEND_NIGHT', 'HOLIDAY');
CREATE TYPE "shift_status" AS ENUM ('AVAILABLE', 'RESERVED', 'PENDING_APPROVAL', 'CONFIRMED', 'ARCHIVED', 'CANCELLED');
CREATE TYPE "offer_status" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'COUNTERED', 'SUPERSEDED');
CREATE TYPE "notif_type" AS ENUM ('OFFER_RECEIVED', 'OFFER_ACCEPTED', 'OFFER_EXPIRING', 'SWAP_CONFIRMED', 'COINS_RECEIVED', 'COINS_BURNING_SOON', 'MANAGER_APPROVAL_NEEDED', 'SYSTEM_ALERT');
CREATE TYPE "swap_type" AS ENUM ('DIRECT', 'CIRCULAR');

-- ============================================================================
-- CREATE TABLES
-- ============================================================================

-- Users table (core user model)
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_verified" TIMESTAMP(3),
    "name" TEXT,
    "image" TEXT,
    "password" TEXT,
    "role" "user_role" NOT NULL DEFAULT 'NURSE',
    "employee_id" TEXT,
    "qualified_units" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferred_units" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "never_units" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reported_role" TEXT,
    "shift_coins" INTEGER NOT NULL DEFAULT 0,
    "last_coin_reset" TIMESTAMP(3),
    "total_coins_earned" INTEGER NOT NULL DEFAULT 0,
    "total_coins_burned" INTEGER NOT NULL DEFAULT 0,
    "active_request_count" INTEGER NOT NULL DEFAULT 0,
    "last_swap_date" TIMESTAMP(3),
    "cooldown_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "facility_id" TEXT,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- Facilities table
CREATE TABLE "facilities" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "invite_code" TEXT NOT NULL,
    "manager_id" TEXT NOT NULL,
    "auto_approve_enabled" BOOLEAN NOT NULL DEFAULT false,
    "auto_approve_rules" JSONB,
    "approval_tier" TEXT NOT NULL DEFAULT 'MANAGER',
    "require_equal_hours" BOOLEAN NOT NULL DEFAULT true,
    "allow_cross_unit" BOOLEAN NOT NULL DEFAULT false,
    "max_active_requests" INTEGER NOT NULL DEFAULT 3,
    "coin_expiration_days" INTEGER NOT NULL DEFAULT 90,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "facilities_pkey" PRIMARY KEY ("id")
);

-- Unit codes table
CREATE TABLE "unit_codes" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "required_roles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "facility_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "unit_codes_pkey" PRIMARY KEY ("id")
);

-- Shifts table
CREATE TABLE "shifts" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "facility_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3) NOT NULL,
    "duration_hours" DOUBLE PRECISION NOT NULL,
    "shift_type" "shift_type" NOT NULL,
    "unit_code" TEXT NOT NULL,
    "pay_tier" "pay_tier" NOT NULL DEFAULT 'BASE',
    "required_role" TEXT NOT NULL,
    "flexibility" JSONB,
    "status" "shift_status" NOT NULL DEFAULT 'AVAILABLE',
    "request_reason" TEXT,
    "reservation_held_by" TEXT,
    "reservation_expires_at" TIMESTAMP(3),
    "reservation_offered_shift_id" TEXT,
    "requires_approval" BOOLEAN NOT NULL DEFAULT false,
    "approved_by" TEXT,
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shifts_pkey" PRIMARY KEY ("id")
);

-- Swap offers table
CREATE TABLE "swap_offers" (
    "id" TEXT NOT NULL,
    "requested_shift_id" TEXT NOT NULL,
    "offered_shift_id" TEXT NOT NULL,
    "requester_id" TEXT NOT NULL,
    "responder_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "receiver_id" TEXT NOT NULL,
    "status" "offer_status" NOT NULL DEFAULT 'PENDING',
    "counter_offer_id" TEXT,
    "is_counter_offer" BOOLEAN NOT NULL DEFAULT false,
    "validation_snapshot" JSONB,
    "manager_id" TEXT,
    "manager_decision" TEXT,
    "manager_note" TEXT,
    "decided_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "swap_offers_pkey" PRIMARY KEY ("id")
);

-- Swap histories table
CREATE TABLE "swap_histories" (
    "id" TEXT NOT NULL,
    "nurse_a_id" TEXT NOT NULL,
    "nurse_b_id" TEXT NOT NULL,
    "shift_a_given_id" TEXT NOT NULL,
    "shift_a_received_id" TEXT NOT NULL,
    "swap_type" "swap_type" NOT NULL DEFAULT 'DIRECT',
    "facility_id" TEXT NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "coins_exchanged" INTEGER NOT NULL DEFAULT 0,
    "confirmed_by_a" BOOLEAN NOT NULL DEFAULT false,
    "confirmed_by_b" BOOLEAN NOT NULL DEFAULT false,
    "no_show_flag" BOOLEAN NOT NULL DEFAULT false,
    "no_show_reported_by" TEXT,
    "no_show_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "swap_histories_pkey" PRIMARY KEY ("id")
);

-- Notifications table
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "notif_type" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "data" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- NextAuth tables
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_account_id" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "session_token" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "verification_tokens" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- ============================================================================
-- CREATE UNIQUE INDEXES
-- ============================================================================

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "facilities_invite_code_key" ON "facilities"("invite_code");
CREATE UNIQUE INDEX "unit_codes_facility_id_code_key" ON "unit_codes"("facility_id", "code");
CREATE UNIQUE INDEX "swap_offers_requested_shift_id_offered_shift_id_key" ON "swap_offers"("requested_shift_id", "offered_shift_id");
CREATE UNIQUE INDEX "sessions_session_token_key" ON "sessions"("session_token");
CREATE UNIQUE INDEX "accounts_provider_provider_account_id_key" ON "accounts"("provider", "provider_account_id");
CREATE UNIQUE INDEX "verification_tokens_token_key" ON "verification_tokens"("token");
CREATE UNIQUE INDEX "verification_tokens_identifier_token_key" ON "verification_tokens"("identifier", "token");

-- ============================================================================
-- CREATE INDEXES FOR PERFORMANCE
-- ============================================================================

-- Users indexes
CREATE INDEX "users_email_idx" ON "users"("email");
CREATE INDEX "users_facility_id_idx" ON "users"("facility_id");
CREATE INDEX "users_role_idx" ON "users"("role");
CREATE INDEX "users_employee_id_idx" ON "users"("employee_id");

-- Facilities indexes
CREATE INDEX "facilities_invite_code_idx" ON "facilities"("invite_code");
CREATE INDEX "facilities_manager_id_idx" ON "facilities"("manager_id");

-- Unit codes indexes
CREATE INDEX "unit_codes_facility_id_idx" ON "unit_codes"("facility_id");

-- Shifts indexes
CREATE INDEX "shifts_facility_id_date_idx" ON "shifts"("facility_id", "date");
CREATE INDEX "shifts_owner_id_status_idx" ON "shifts"("owner_id", "status");
CREATE INDEX "shifts_status_idx" ON "shifts"("status");
CREATE INDEX "shifts_unit_code_idx" ON "shifts"("unit_code");
CREATE INDEX "shifts_shift_type_idx" ON "shifts"("shift_type");
CREATE INDEX "shifts_reservation_held_by_idx" ON "shifts"("reservation_held_by");
CREATE INDEX "shifts_requires_approval_status_idx" ON "shifts"("requires_approval", "status");

-- Swap offers indexes
CREATE INDEX "swap_offers_sender_id_idx" ON "swap_offers"("sender_id");
CREATE INDEX "swap_offers_receiver_id_idx" ON "swap_offers"("receiver_id");
CREATE INDEX "swap_offers_status_idx" ON "swap_offers"("status");
CREATE INDEX "swap_offers_requested_shift_id_idx" ON "swap_offers"("requested_shift_id");
CREATE INDEX "swap_offers_offered_shift_id_idx" ON "swap_offers"("offered_shift_id");
CREATE INDEX "swap_offers_expires_at_idx" ON "swap_offers"("expires_at");
CREATE INDEX "swap_offers_manager_id_idx" ON "swap_offers"("manager_id");

-- Swap histories indexes
CREATE INDEX "swap_histories_nurse_a_id_idx" ON "swap_histories"("nurse_a_id");
CREATE INDEX "swap_histories_nurse_b_id_idx" ON "swap_histories"("nurse_b_id");
CREATE INDEX "swap_histories_facility_id_idx" ON "swap_histories"("facility_id");
CREATE INDEX "swap_histories_completed_at_idx" ON "swap_histories"("completed_at");
CREATE INDEX "swap_histories_swap_type_idx" ON "swap_histories"("swap_type");

-- Notifications indexes
CREATE INDEX "notifications_user_id_read_idx" ON "notifications"("user_id", "read");
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");
CREATE INDEX "notifications_type_idx" ON "notifications"("type");

-- NextAuth indexes
CREATE INDEX "accounts_user_id_idx" ON "accounts"("user_id");
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- ============================================================================
-- ADD FOREIGN KEY CONSTRAINTS
-- ============================================================================

-- Users foreign keys
ALTER TABLE "users" ADD CONSTRAINT "users_facility_id_fkey" 
    FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Facilities foreign keys
ALTER TABLE "facilities" ADD CONSTRAINT "facilities_manager_id_fkey" 
    FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Unit codes foreign keys
ALTER TABLE "unit_codes" ADD CONSTRAINT "unit_codes_facility_id_fkey" 
    FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Shifts foreign keys
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_owner_id_fkey" 
    FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "shifts" ADD CONSTRAINT "shifts_facility_id_fkey" 
    FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "shifts" ADD CONSTRAINT "shifts_approved_by_fkey" 
    FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Swap offers foreign keys
ALTER TABLE "swap_offers" ADD CONSTRAINT "swap_offers_requested_shift_id_fkey" 
    FOREIGN KEY ("requested_shift_id") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "swap_offers" ADD CONSTRAINT "swap_offers_offered_shift_id_fkey" 
    FOREIGN KEY ("offered_shift_id") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "swap_offers" ADD CONSTRAINT "swap_offers_sender_id_fkey" 
    FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "swap_offers" ADD CONSTRAINT "swap_offers_receiver_id_fkey" 
    FOREIGN KEY ("receiver_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "swap_offers" ADD CONSTRAINT "swap_offers_manager_id_fkey" 
    FOREIGN KEY ("manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Swap histories foreign keys
ALTER TABLE "swap_histories" ADD CONSTRAINT "swap_histories_nurse_a_id_fkey" 
    FOREIGN KEY ("nurse_a_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "swap_histories" ADD CONSTRAINT "swap_histories_nurse_b_id_fkey" 
    FOREIGN KEY ("nurse_b_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "swap_histories" ADD CONSTRAINT "swap_histories_shift_a_given_id_fkey" 
    FOREIGN KEY ("shift_a_given_id") REFERENCES "shifts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "swap_histories" ADD CONSTRAINT "swap_histories_shift_a_received_id_fkey" 
    FOREIGN KEY ("shift_a_received_id") REFERENCES "shifts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "swap_histories" ADD CONSTRAINT "swap_histories_facility_id_fkey" 
    FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Notifications foreign keys
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" 
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- NextAuth foreign keys
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" 
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" 
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ============================================================================
-- ADD COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON TABLE "users" IS 'Core user accounts for nurses, managers, and admins';
COMMENT ON TABLE "facilities" IS 'Healthcare facilities (nursing homes, clinics, etc.)';
COMMENT ON TABLE "unit_codes" IS 'Department/unit codes within facilities';
COMMENT ON TABLE "shifts" IS 'Individual shift postings available for swap';
COMMENT ON TABLE "swap_offers" IS 'Trade offers between nurses for shift swaps';
COMMENT ON TABLE "swap_histories" IS 'Completed swap transactions for audit trail';
COMMENT ON TABLE "notifications" IS 'User notification messages';
COMMENT ON TABLE "accounts" IS 'NextAuth.js OAuth accounts';
COMMENT ON TABLE "sessions" IS 'NextAuth.js active sessions';
COMMENT ON TABLE "verification_tokens" IS 'NextAuth.js email verification tokens';

COMMENT ON COLUMN "users"."shift_coins" IS 'Virtual currency for shift swap incentives';
COMMENT ON COLUMN "users"."qualified_units" IS 'Array of unit codes the nurse is qualified to work';
COMMENT ON COLUMN "shifts"."flexibility" IS 'JSON object with swap flexibility preferences';
COMMENT ON COLUMN "swap_offers"."validation_snapshot" IS 'JSON snapshot of validation results at offer creation';

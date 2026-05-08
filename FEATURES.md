# ShiftGenie 2.0 Features

> Comprehensive documentation of all platform features, user flows, and business rules.

---

## 📋 Table of Contents

1. [ShiftCoin Economy](#1-shiftcoin-economy-)
2. [Reservation Lock System](#2-reservation-lock-system-)
3. [Smart Matching Engine](#3-smart-matching-engine-)
4. [Tiered Approval System](#4-tiered-approval-system-)
5. [Unit Competency Gating](#5-unit-competency-gating-)
6. [24-Hour Check-in Protocol](#6-24-hour-check-in-protocol-)
7. [Rate Limiting & Anti-Gaming](#7-rate-limiting--anti-gaming-)
8. [User Flows](#8-user-flows)
9. [Business Rules Summary](#9-business-rules-summary)

---

## 1. ShiftCoin Economy 🪙

### Overview

ShiftCoin is the virtual currency that powers fair shift trading in ShiftGenie. It creates an economic incentive system that values shifts based on demand, time, and desirability.

### ShiftCoin Valuation Formula

```typescript
interface ShiftValueParams {
  baseValue: number;           // Base ShiftCoin value for shift type
  dayOfWeek: number;           // 0-6 (Sunday-Saturday)
  isHoliday: boolean;          // Hospital-recognized holiday
  timeOfDay: 'day' | 'evening' | 'night';
  unitDemand: 'low' | 'medium' | 'high';
  noticePeriod: number;        // Days until shift
}

function calculateShiftCoin(params: ShiftValueParams): number {
  let value = params.baseValue;
  
  // Day of week multiplier
  const weekendMultiplier = [0, 6].includes(params.dayOfWeek) ? 1.5 : 1.0;
  value *= weekendMultiplier;
  
  // Holiday bonus
  if (params.isHoliday) value *= 2.0;
  
  // Time of day multiplier
  const timeMultipliers = { day: 1.0, evening: 1.25, night: 1.5 };
  value *= timeMultipliers[params.timeOfDay];
  
  // Unit demand multiplier
  const demandMultipliers = { low: 0.8, medium: 1.0, high: 1.3 };
  value *= demandMultipliers[params.unitDemand];
  
  // Urgency penalty (shifts posted with short notice cost more)
  if (params.noticePeriod < 7) {
    value *= (1 + (7 - params.noticePeriod) * 0.1);
  }
  
  return Math.round(value);
}
```

### ShiftCoin Earning Methods

| Method | ShiftCoin Earned | Description |
|--------|------------------|-------------|
| **Base Shift** | 10-50 | Standard shift completion |
| **Weekend Shift** | +50% | Saturday/Sunday shifts |
| **Holiday Shift** | +100% | Recognized hospital holidays |
| **Night Shift** | +50% | 11 PM - 7 AM shifts |
| **High Demand Unit** | +30% | Units with staffing shortages |
| **Last Minute Pickup** | +20% | Shifts within 24 hours |
| **Trade Completion** | 5 | Successful trade as seller |
| **Perfect Attendance** | 100 | Monthly bonus (no call-outs) |

### ShiftCoin Spending

| Action | ShiftCoin Cost | Description |
|--------|----------------|-------------|
| **Request Trade** | Variable | Based on shift value calculation |
| **Reservation Hold** | 10% | Temporary hold during reservation |
| **Cancel After Reserve** | 50% | Penalty for cancellation |
| **No-Show Penalty** | 200% | Full shift value + penalty |

### ShiftCoin Ledger

```typescript
interface ShiftCoinLedger {
  userId: string;
  balance: number;           // Current available balance
  totalEarned: number;       // Lifetime earnings
  totalSpent: number;        // Lifetime spending
  transactions: ShiftCoinTransaction[];
}

interface ShiftCoinTransaction {
  id: string;
  type: 'EARNED' | 'SPENT' | 'REFUNDED' | 'PENALTY';
  amount: number;
  description: string;
  relatedTradeId?: string;
  createdAt: Date;
}
```

---

## 2. Reservation Lock System 🔒

### Overview

The Reservation Lock System prevents race conditions and ensures fair access to desirable shifts. When a nurse expresses interest in a trade, they get an exclusive 15-minute window to complete the request.

### How It Works

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    RESERVATION LIFECYCLE                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│   AVAILABLE ──► RESERVED ──► COMPLETED                                  │
│      │            │            │                                         │
│      │            │            └── Trade request submitted               │
│      │            │                Competency verified                   │
│      │            │                ShiftCoin deducted                    │
│      │            │                                                     │
│      │            └── 15-minute exclusive window                        │
│      │                Competency check performed                        │
│      │                ShiftCoin hold placed                             │
│      │                                                                 │
│      └── Trade visible to all nurses                                   │
│          No holds or reservations                                      │
│                                                                          │
│   CANCELLED ◄── EXPIRED                                                 │
│      │            │                                                     │
│      │            └── 15 minutes elapsed                                │
│      │                No action taken                                   │
│      │                Lock released                                     │
│      │                ShiftCoin refunded                                │
│      │                                                                 │
│      └── User cancels reservation                                      │
│          Lock released immediately                                      │
│          Partial ShiftCoin penalty                                      │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Redis Lock Implementation

```typescript
interface ReservationLock {
  tradeOfferId: string;
  buyerId: string;
  reservedAt: Date;
  expiresAt: Date;  // reservedAt + 15 minutes
  shiftCoinHold: number;
}

// Redis key pattern
const LOCK_KEY = `trade:lock:${tradeOfferId}`;

// Acquire lock
async function acquireReservationLock(
  tradeOfferId: string, 
  buyerId: string,
  shiftCoinHold: number
): Promise<boolean> {
  const lock: ReservationLock = {
    tradeOfferId,
    buyerId,
    reservedAt: new Date(),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    shiftCoinHold,
  };
  
  // NX = Only set if not exists
  // EX = Expire in seconds
  const result = await redis.set(
    LOCK_KEY,
    JSON.stringify(lock),
    'NX',
    'EX',
    15 * 60  // 15 minutes
  );
  
  return result === 'OK';
}

// Release lock
async function releaseReservationLock(
  tradeOfferId: string,
  buyerId: string
): Promise<void> {
  const lockData = await redis.get(LOCK_KEY);
  
  if (lockData) {
    const lock: ReservationLock = JSON.parse(lockData);
    
    // Verify the releasing user owns the lock
    if (lock.buyerId === buyerId) {
      await redis.del(LOCK_KEY);
    }
  }
}
```

### Lock Status Display

```typescript
interface LockStatusUI {
  status: 'available' | 'reserved_by_you' | 'reserved_by_other';
  timeRemaining?: number;  // Seconds remaining if reserved
  reservedByName?: string; // Masked name if reserved by other
}

// UI States
// Available: "Request Trade" button enabled
// Reserved by you: "Complete Request" with countdown timer
// Reserved by other: "Reserved" badge with "Check back in X min"
```

---

## 3. Smart Matching Engine 🧠

### Overview

The Smart Matching Engine uses nurse preferences, historical data, and unit requirements to suggest optimal shift trades. It learns from successful trades and improves recommendations over time.

### Matching Algorithm

```typescript
interface MatchScoreParams {
  buyer: User;
  seller: User;
  shift: Shift;
  tradeOffer: TradeOffer;
  buyerPreferences: UserPreferences;
}

interface MatchResult {
  score: number;           // 0-100 match score
  reasons: MatchReason[];  // Why this match is recommended
}

function calculateMatchScore(params: MatchScoreParams): MatchResult {
  let score = 0;
  const reasons: MatchReason[] = [];
  
  // 1. Competency Match (30 points)
  const competencyScore = calculateCompetencyMatch(
    params.buyer.competencies,
    params.shift.requiredCompetencies
  );
  score += competencyScore * 0.3;
  if (competencyScore === 100) {
    reasons.push({ type: 'competency', message: 'Fully qualified for this unit' });
  }
  
  // 2. Schedule Compatibility (25 points)
  const scheduleScore = checkScheduleCompatibility(
    params.buyer.id,
    params.shift.startTime,
    params.shift.endTime
  );
  score += scheduleScore * 0.25;
  if (scheduleScore === 100) {
    reasons.push({ type: 'schedule', message: 'No scheduling conflicts' });
  }
  
  // 3. Preference Alignment (20 points)
  const preferenceScore = calculatePreferenceAlignment(
    params.buyerPreferences,
    params.shift
  );
  score += preferenceScore * 0.2;
  if (preferenceScore > 80) {
    reasons.push({ type: 'preference', message: 'Matches your shift preferences' });
  }
  
  // 4. Historical Success (15 points)
  const historyScore = calculateHistoricalSuccess(
    params.buyer.id,
    params.shift.unitId
  );
  score += historyScore * 0.15;
  if (historyScore > 70) {
    reasons.push({ type: 'history', message: 'You excel in this unit' });
  }
  
  // 5. Proximity Bonus (10 points)
  const proximityScore = calculateProximityBonus(
    params.buyer.preferredUnits,
    params.shift.unitId
  );
  score += proximityScore * 0.1;
  
  return { score: Math.round(score), reasons };
}
```

### Preference Learning

```typescript
interface UserPreferences {
  preferredUnits: string[];           // Units they like working
  preferredShiftTypes: string[];      // Day/evening/night preferences
  preferredDays: number[];            // Days of week (0-6)
  maxShiftDuration: number;           // Maximum hours per shift
  minRestBetweenShifts: number;       // Minimum hours between shifts
  maxWeeklyHours: number;             // Weekly hour limit
}

// Learn from successful trades
async function updatePreferencesFromTrade(
  userId: string,
  trade: Trade
): Promise<void> {
  const tradeHistory = await getTradeHistory(userId);
  
  // Analyze patterns in successful trades
  const patterns = analyzePatterns(tradeHistory);
  
  // Update preferences based on patterns
  await prisma.userPreferences.update({
    where: { userId },
    data: {
      preferredUnits: patterns.topUnits,
      preferredShiftTypes: patterns.topShiftTypes,
      // ... other preferences
    },
  });
}
```

### Recommendation API

```typescript
// GET /api/trades/recommendations
interface RecommendationsResponse {
  recommendations: {
    tradeOffer: TradeOffer;
    matchScore: number;
    reasons: MatchReason[];
  }[];
  totalAvailable: number;
}

// Query parameters
interface RecommendationsQuery {
  limit?: number;      // Default: 10
  minScore?: number;   // Default: 50
  unitId?: string;     // Filter by unit
}
```

---

## 4. Tiered Approval System ✅

### Overview

The Tiered Approval System automates trade approvals based on risk assessment while ensuring manager oversight for complex or high-risk trades.

### Approval Tiers

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     APPROVAL TIER MATRIX                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  TIER 1: AUTO-APPROVE (No Manager Review)                               │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ • Both nurses fully competent for target units                  │   │
│  │ • No staffing impact (both units remain adequately staffed)     │   │
│  │ • Trade requested > 48 hours before shift start                 │   │
│  │ • Neither nurse has recent attendance issues                    │   │
│  │ • ShiftCoin balances sufficient                                 │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│  Result: Immediate approval, trade completes within seconds               │
│                                                                          │
│  TIER 2: MANAGER NOTIFICATION (Auto-approve with notification)          │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ • One unit may be temporarily understaffed after trade          │   │
│  │ • Trade requested 24-48 hours before shift start                │   │
│  │ • Nurse has 1-2 call-outs in past 30 days                       │   │
│  │ • First-time trade between these nurses                         │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│  Result: Auto-approved, manager notified for awareness                    │
│                                                                          │
│  TIER 3: MANAGER APPROVAL REQUIRED (Manual review)                      │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ • Significant staffing impact predicted                         │   │
│  │ • Trade requested < 24 hours before shift start                 │   │
│  │ • Nurse has 3+ call-outs in past 30 days                        │   │
│  │ • Competency verification needed                                │   │
│  │ • Overtime implications                                         │   │
│  │ • Unit policy violations                                        │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│  Result: Pending manager approval, notification sent                      │
│                                                                          │
│  TIER 4: ADMIN OVERRIDE (Escalated review)                              │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ • Multiple policy violations                                    │   │
│  │ • Suspicious trading patterns detected                          │   │
│  │ • Union contract concerns                                       │   │
│  │ • Budget/OT threshold exceeded                                  │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│  Result: Requires admin review, may involve HR                            │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Approval Flow Implementation

```typescript
enum ApprovalTier {
  AUTO_APPROVE = 1,
  NOTIFY_MANAGER = 2,
  MANAGER_APPROVAL = 3,
  ADMIN_OVERRIDE = 4,
}

interface ApprovalDecision {
  tier: ApprovalTier;
  approverId?: string;      // Manager who approved
  approvedAt?: Date;
  reason?: string;          // If rejected
  autoApproved: boolean;
}

async function determineApprovalTier(
  tradeRequest: TradeRequest
): Promise<ApprovalTier> {
  const checks = await Promise.all([
    checkCompetency(tradeRequest),
    checkStaffingImpact(tradeRequest),
    checkTiming(tradeRequest),
    checkAttendanceHistory(tradeRequest),
    checkShiftCoinBalance(tradeRequest),
    checkTradingPatterns(tradeRequest),
  ]);
  
  // Calculate risk score
  const riskScore = calculateRiskScore(checks);
  
  if (riskScore <= 10) return ApprovalTier.AUTO_APPROVE;
  if (riskScore <= 30) return ApprovalTier.NOTIFY_MANAGER;
  if (riskScore <= 60) return ApprovalTier.MANAGER_APPROVAL;
  return ApprovalTier.ADMIN_OVERRIDE;
}

async function processTradeApproval(
  tradeRequest: TradeRequest
): Promise<ApprovalDecision> {
  const tier = await determineApprovalTier(tradeRequest);
  
  switch (tier) {
    case ApprovalTier.AUTO_APPROVE:
      return completeTrade(tradeRequest, { 
        tier, 
        autoApproved: true 
      });
      
    case ApprovalTier.NOTIFY_MANAGER:
      await notifyManager(tradeRequest);
      return completeTrade(tradeRequest, { 
        tier, 
        autoApproved: true 
      });
      
    case ApprovalTier.MANAGER_APPROVAL:
    case ApprovalTier.ADMIN_OVERRIDE:
      await sendForApproval(tradeRequest, tier);
      return { tier, autoApproved: false };
  }
}
```

### Manager Dashboard

```typescript
interface ManagerDashboard {
  pendingApprovals: TradeRequest[];
  recentActivity: TradeHistory[];
  staffingAlerts: StaffingAlert[];
  
  // Quick actions
  approveTrade: (requestId: string) => Promise<void>;
  rejectTrade: (requestId: string, reason: string) => Promise<void>;
  requestMoreInfo: (requestId: string) => Promise<void>;
}
```

---

## 5. Unit Competency Gating 📋

### Overview

Unit Competency Gating ensures that nurses can only trade into units where they have verified skills and certifications. This maintains patient safety and quality of care.

### Competency Structure

```typescript
interface Competency {
  id: string;
  name: string;
  description: string;
  category: CompetencyCategory;
  verificationRequired: boolean;
}

enum CompetencyCategory {
  CLINICAL = 'clinical',           // Clinical skills
  TECHNICAL = 'technical',         // Equipment/tech
  CERTIFICATION = 'certification', // Licenses/certs
  UNIT_SPECIFIC = 'unit_specific', // Unit protocols
}

interface UnitCompetency {
  unitId: string;
  competencyId: string;
  requiredLevel: CompetencyLevel;
  isMandatory: boolean;
}

enum CompetencyLevel {
  BEGINNER = 1,      // Supervised practice
  INTERMEDIATE = 2,  // Independent with support
  ADVANCED = 3,      // Fully independent
  EXPERT = 4,        // Can precept others
}

interface UserCompetency {
  userId: string;
  competencyId: string;
  level: CompetencyLevel;
  verifiedBy: string;       // Manager who verified
  verifiedAt: Date;
  expiresAt?: Date;         // For certifications
}
```

### Competency Verification Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    COMPETENCY VERIFICATION FLOW                          │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌───────────┐                                                           │
│  │   Nurse   │                                                           │
│  │  Uploads  │──────┐                                                     │
│  │  Document │      │                                                     │
│  └───────────┘      │                                                     │
│                     ▼                                                     │
│            ┌─────────────────┐                                            │
│            │  Document Store │                                            │
│            │  (Secure Blob)  │                                            │
│            └────────┬────────┘                                            │
│                     │                                                     │
│                     ▼                                                     │
│            ┌─────────────────┐                                            │
│            │  Manager        │                                            │
│            │  Notification   │                                            │
│            └────────┬────────┘                                            │
│                     │                                                     │
│                     ▼                                                     │
│         ┌───────────────────────┐                                         │
│         │  Manager Review       │                                         │
│         │  ┌─────────────────┐  │                                         │
│         │  │ • Verify cert   │  │                                         │
│         │  │ • Check expiry  │  │                                         │
│         │  │ • Assess level  │  │                                         │
│         │  └─────────────────┘  │                                         │
│         └───────────┬───────────┘                                         │
│                     │                                                     │
│         ┌───────────┴───────────┐                                         │
│         │                       │                                         │
│         ▼                       ▼                                         │
│  ┌─────────────┐         ┌─────────────┐                                  │
│  │  APPROVE    │         │  REJECT     │                                  │
│  │  • Set level│         │  • Add note │                                  │
│  │  • Set expiry│        │  • Request  │                                  │
│  │  • Notify   │         │    more info│                                  │
│  └─────────────┘         └─────────────┘                                  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Competency Check During Trade

```typescript
async function verifyCompetencies(
  userId: string,
  targetUnitId: string
): Promise<CompetencyCheckResult> {
  // Get required competencies for target unit
  const requiredCompetencies = await prisma.unitCompetency.findMany({
    where: { unitId: targetUnitId },
    include: { competency: true },
  });
  
  // Get user's verified competencies
  const userCompetencies = await prisma.userCompetency.findMany({
    where: { userId },
  });
  
  const missing: MissingCompetency[] = [];
  const insufficient: InsufficientCompetency[] = [];
  
  for (const required of requiredCompetencies) {
    const userComp = userCompetencies.find(
      uc => uc.competencyId === required.competencyId
    );
    
    if (!userComp) {
      missing.push({
        competencyId: required.competencyId,
        name: required.competency.name,
        requiredLevel: required.requiredLevel,
      });
    } else if (userComp.level < required.requiredLevel) {
      insufficient.push({
        competencyId: required.competencyId,
        name: required.competency.name,
        currentLevel: userComp.level,
        requiredLevel: required.requiredLevel,
      });
    } else if (userComp.expiresAt && userComp.expiresAt < new Date()) {
      missing.push({
        competencyId: required.competencyId,
        name: required.competency.name,
        reason: 'expired',
      });
    }
  }
  
  return {
    canTrade: missing.length === 0 && insufficient.length === 0,
    missing,
    insufficient,
  };
}
```

---

## 6. 24-Hour Check-in Protocol ⏰

### Overview

The 24-Hour Check-in Protocol ensures trade accountability by requiring both parties to confirm their participation 24 hours before the shift starts. This reduces no-shows and allows time for contingency planning.

### Check-in Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    24-HOUR CHECK-IN TIMELINE                             │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  T-48h                    T-24h                    T-0 (Shift)          │
│    │                        │                          │                 │
│    │                        │                          │                 │
│    ▼                        ▼                          ▼                 │
│ ┌─────────────┐      ┌─────────────┐            ┌─────────────┐         │
│ │ Trade       │      │ Check-in    │            │ Shift       │         │
│ │ Completed   │─────▶│ Window      │───────────▶│ Starts      │         │
│ │             │      │ Opens       │            │             │         │
│ └─────────────┘      └──────┬──────┘            └─────────────┘         │
│                             │                                           │
│              ┌──────────────┼──────────────┐                            │
│              │              │              │                            │
│              ▼              ▼              ▼                            │
│       ┌──────────┐  ┌──────────┐  ┌──────────────┐                      │
│       │  Both    │  │ One/Both │  │  Neither     │                      │
│       │  Check   │  │  No-Show │  │   Check In   │                      │
│       │   In     │  │          │  │              │                      │
│       └────┬─────┘  └────┬─────┘  └──────┬───────┘                      │
│            │             │               │                               │
│            ▼             ▼               ▼                               │
│       ┌──────────┐  ┌──────────┐  ┌──────────────┐                      │
│       │ CONFIRMED│  │ REMINDER │  │ AUTO-CANCEL  │                      │
│       │          │  │ SENT     │  │              │                      │
│       │ Trade    │  │          │  │ • Notify     │                      │
│       │ proceeds │  │ Escalate │  │   manager    │                      │
│       │          │  │ if needed│  │ • Restore    │                      │
│       └──────────┘  └──────────┘  │   shifts     │                      │
│                                   │ • Refund     │                      │
│                                   │   ShiftCoin  │                      │
│                                   └──────────────┘                      │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Check-in Implementation

```typescript
interface CheckInRecord {
  tradeRequestId: string;
  sellerCheckedIn: boolean;
  sellerCheckedInAt?: Date;
  buyerCheckedIn: boolean;
  buyerCheckedInAt?: Date;
  deadline: Date;  // 24 hours before shift
  status: 'pending' | 'completed' | 'expired';
}

// Cron job runs every hour
async function processCheckIns(): Promise<void> {
  const now = new Date();
  
  // Find check-ins approaching deadline
  const approachingDeadlines = await prisma.checkIn.findMany({
    where: {
      deadline: {
        lte: new Date(now.getTime() + 4 * 60 * 60 * 1000), // Within 4 hours
        gt: now,
      },
      status: 'pending',
    },
    include: {
      tradeRequest: {
        include: {
          buyer: true,
          seller: true,
          offer: { include: { shift: true } },
        },
      },
    },
  });
  
  for (const checkIn of approachingDeadlines) {
    const { buyer, seller } = checkIn.tradeRequest;
    
    // Send reminders to those who haven't checked in
    if (!checkIn.buyerCheckedIn) {
      await sendCheckInReminder(buyer, checkIn);
    }
    if (!checkIn.sellerCheckedIn) {
      await sendCheckInReminder(seller, checkIn);
    }
  }
  
  // Find expired check-ins
  const expired = await prisma.checkIn.findMany({
    where: {
      deadline: { lt: now },
      status: 'pending',
    },
  });
  
  for (const checkIn of expired) {
    await autoCancelTrade(checkIn.tradeRequestId);
  }
}

async function submitCheckIn(
  tradeRequestId: string,
  userId: string,
  role: 'buyer' | 'seller'
): Promise<void> {
  const checkIn = await prisma.checkIn.findUnique({
    where: { tradeRequestId },
  });
  
  if (!checkIn || checkIn.status !== 'pending') {
    throw new Error('Check-in not available');
  }
  
  if (new Date() > checkIn.deadline) {
    throw new Error('Check-in deadline has passed');
  }
  
  const updateData = role === 'buyer'
    ? { buyerCheckedIn: true, buyerCheckedInAt: new Date() }
    : { sellerCheckedIn: true, sellerCheckedInAt: new Date() };
  
  await prisma.checkIn.update({
    where: { tradeRequestId },
    data: updateData,
  });
  
  // Check if both parties have checked in
  const updated = await prisma.checkIn.findUnique({
    where: { tradeRequestId },
  });
  
  if (updated?.buyerCheckedIn && updated?.sellerCheckedIn) {
    await confirmTrade(tradeRequestId);
  }
}
```

---

## 7. Rate Limiting & Anti-Gaming 🛡️

### Overview

Rate limiting and anti-gaming measures protect the platform from abuse, ensure fair access, and maintain the integrity of the ShiftCoin economy.

### Rate Limit Rules

```typescript
interface RateLimitConfig {
  endpoint: string;
  windowMs: number;      // Time window in milliseconds
  maxRequests: number;   // Max requests per window
  keyGenerator?: (req: Request) => string;
}

const RATE_LIMITS: RateLimitConfig[] = [
  // Authentication
  { endpoint: '/api/auth/*', windowMs: 15 * 60 * 1000, maxRequests: 5 },
  
  // Trade operations
  { endpoint: '/api/trades', windowMs: 60 * 1000, maxRequests: 10 },
  { endpoint: '/api/trades/*/request', windowMs: 60 * 1000, maxRequests: 3 },
  { endpoint: '/api/trades/*/cancel', windowMs: 60 * 1000, maxRequests: 5 },
  
  // Shift operations
  { endpoint: '/api/shifts', windowMs: 60 * 1000, maxRequests: 20 },
  { endpoint: '/api/shifts/*/publish', windowMs: 60 * 1000, maxRequests: 5 },
  
  // General API
  { endpoint: '/api/*', windowMs: 60 * 1000, maxRequests: 100 },
];
```

### Rate Limit Implementation

```typescript
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, '1 m'),
  analytics: true,
});

export async function rateLimitMiddleware(
  request: NextRequest
): Promise<NextResponse | null> {
  const ip = request.ip ?? '127.0.0.1';
  const identifier = `${ip}:${request.nextUrl.pathname}`;
  
  const { success, limit, remaining, reset } = await ratelimit.limit(identifier);
  
  if (!success) {
    return new NextResponse('Too Many Requests', {
      status: 429,
      headers: {
        'X-RateLimit-Limit': limit.toString(),
        'X-RateLimit-Remaining': remaining.toString(),
        'X-RateLimit-Reset': reset.toString(),
        'Retry-After': Math.ceil((reset - Date.now()) / 1000).toString(),
      },
    });
  }
  
  return null;
}
```

### Anti-Gaming Detection

```typescript
interface GamingPattern {
  type: 'circular_trading' | 'excessive_cancels' | 'collusion' | 'bot_activity';
  confidence: number;  // 0-100
  evidence: string[];
}

async function detectGamingPatterns(userId: string): Promise<GamingPattern[]> {
  const patterns: GamingPattern[] = [];
  
  // Check for circular trading (A->B->C->A)
  const circularTrades = await detectCircularTrades(userId);
  if (circularTrades.length > 0) {
    patterns.push({
      type: 'circular_trading',
      confidence: calculateConfidence(circularTrades),
      evidence: circularTrades.map(t => t.evidence),
    });
  }
  
  // Check for excessive cancellations
  const cancelRate = await calculateCancelRate(userId);
  if (cancelRate > 0.7) {  // >70% cancellation rate
    patterns.push({
      type: 'excessive_cancels',
      confidence: Math.min(cancelRate * 100, 100),
      evidence: [`Cancellation rate: ${(cancelRate * 100).toFixed(1)}%`],
    });
  }
  
  // Check for collusion (repeated trading with same users)
  const collusionScore = await detectCollusion(userId);
  if (collusionScore > 0.8) {
    patterns.push({
      type: 'collusion',
      confidence: collusionScore * 100,
      evidence: ['Repeated trading patterns detected'],
    });
  }
  
  // Check for bot-like activity
  const botScore = await detectBotActivity(userId);
  if (botScore > 0.7) {
    patterns.push({
      type: 'bot_activity',
      confidence: botScore * 100,
      evidence: ['Automated behavior patterns detected'],
    });
  }
  
  return patterns;
}

async function applyAntiGamingMeasures(
  userId: string,
  patterns: GamingPattern[]
): Promise<void> {
  const highConfidencePatterns = patterns.filter(p => p.confidence > 80);
  
  if (highConfidencePatterns.length > 0) {
    // Flag account for review
    await flagAccount(userId, highConfidencePatterns);
    
    // Apply temporary restrictions
    await applyRestrictions(userId, {
      canCreateTrades: false,
      canRequestTrades: false,
      tradeLimit: 0,
    });
    
    // Notify admins
    await notifyAdmins({
      type: 'gaming_detected',
      userId,
      patterns: highConfidencePatterns,
    });
  }
}
```

### Trade Limits

```typescript
interface TradeLimits {
  dailyTradeCreates: number;      // Max trades created per day
  dailyTradeRequests: number;     // Max trade requests per day
  activeTradeOffers: number;      // Max active offers at once
  weeklyShiftCoinSpend: number;   // Max ShiftCoin spend per week
}

const DEFAULT_TRADE_LIMITS: TradeLimits = {
  dailyTradeCreates: 5,
  dailyTradeRequests: 10,
  activeTradeOffers: 3,
  weeklyShiftCoinSpend: 500,
};

async function checkTradeLimits(
  userId: string,
  action: 'create' | 'request'
): Promise<boolean> {
  const limits = await getUserTradeLimits(userId);
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  if (action === 'create') {
    const createdToday = await prisma.tradeOffer.count({
      where: {
        sellerId: userId,
        createdAt: { gte: today },
      },
    });
    
    if (createdToday >= limits.dailyTradeCreates) {
      throw new Error(`Daily trade limit reached (${limits.dailyTradeCreates})`);
    }
  }
  
  if (action === 'request') {
    const requestedToday = await prisma.tradeRequest.count({
      where: {
        buyerId: userId,
        createdAt: { gte: today },
      },
    });
    
    if (requestedToday >= limits.dailyTradeRequests) {
      throw new Error(`Daily request limit reached (${limits.dailyTradeRequests})`);
    }
  }
  
  return true;
}
```

---

## 8. User Flows

### Nurse Flow - Creating a Trade

```
┌───────────┐     ┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│   Login   │────▶│   Dashboard   │────▶│  My Shifts    │────▶│ Select Shift  │
│           │     │               │     │               │     │               │
└───────────┘     └───────────────┘     └───────────────┘     └───────┬───────┘
                                                                      │
                                                                      ▼
┌───────────┐     ┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│  Trade    │◀────│  Review &     │◀────│  Set          │◀────│  Publish      │
│  Listed   │     │  Confirm      │     │  ShiftCoin    │     │  Trade        │
│           │     │               │     │  Price        │     │               │
└───────────┘     └───────────────┘     └───────────────┘     └───────────────┘
```

### Nurse Flow - Requesting a Trade

```
┌───────────┐     ┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│   Login   │────▶│  Marketplace  │────▶│  Filter/      │────▶│  View Trade   │
│           │     │               │     │  Search       │     │  Details      │
└───────────┘     └───────────────┘     └───────────────┘     └───────┬───────┘
                                                                      │
                                                                      ▼
┌───────────┐     ┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│  Wait for │◀────│  Submit       │◀────│  Confirm      │◀────│  Reserve      │
│  Approval │     │  Request      │     │  Competency   │     │  (15 min)     │
│           │     │               │     │  & ShiftCoin  │     │               │
└───────────┘     └───────────────┘     └───────────────┘     └───────────────┘
```

### Manager Flow - Approving Trades

```
┌───────────┐     ┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│   Login   │────▶│   Manager     │────▶│  View Pending │────▶│  Review Trade │
│           │     │   Dashboard   │     │  Approvals    │     │  Details      │
└───────────┘     └───────────────┘     └───────────────┘     └───────┬───────┘
                                                                      │
                                        ┌─────────────────────────────┼─────────┐
                                        │                             │         │
                                        ▼                             ▼         ▼
                                  ┌───────────┐                 ┌──────────┐ ┌──────────┐
                                  │  APPROVE  │                 │  REJECT  │ │ REQUEST  │
                                  │           │                 │          │ │ MORE INFO│
                                  │ • Confirm │                 │ • Reason │ │          │
                                  │ • Notify  │                 │ • Notify │ │          │
                                  └───────────┘                 └──────────┘ └──────────┘
```

---

## 9. Business Rules Summary

### Trade Rules

| Rule | Description | Enforcement |
|------|-------------|-------------|
| **Ownership** | Nurses can only trade their own shifts | Database constraint |
| **Future Only** | Cannot trade shifts in the past | Validation check |
| **Minimum Notice** | Trades must be created 24h before shift | Business logic |
| **Competency** | Must have verified unit competencies | Pre-trade check |
| **ShiftCoin** | Must have sufficient balance | Balance check |
| **Active Limit** | Max 3 active trade offers per nurse | Rate limiting |
| **No Duplicates** | Cannot have multiple offers for same shift | Database unique constraint |

### Approval Rules

| Rule | Description | Trigger |
|------|-------------|---------|
| **Auto-Approve** | No manager review needed | Low risk score |
| **Notify Only** | Auto-approve with notification | Medium risk |
| **Require Approval** | Manager must approve | High risk |
| **Admin Override** | Escalated review required | Critical issues |
| **Response Time** | Managers have 24h to respond | SLA |
| **Default Action** | Auto-reject if no response | After 24h |

### ShiftCoin Rules

| Rule | Description | Impact |
|------|-------------|--------|
| **Earning** | Earn ShiftCoin for shift completion | +10-50 per shift |
| **Spending** | Spend ShiftCoin to request trades | Variable cost |
| **Hold** | 10% held during reservation | Temporary |
| **Refund** | Full refund on cancellation | Within policy |
| **Penalty** | 50% penalty for late cancellation | After reservation |
| **No-Show** | 200% penalty for no-show | Shift value x2 |

### Check-in Rules

| Rule | Description | Consequence |
|------|-------------|-------------|
| **Window** | 24 hours before shift | Mandatory |
| **Both Required** | Both parties must check in | Trade confirmation |
| **Reminder** | Notifications at T-4h, T-2h, T-30m | Escalation |
| **Grace Period** | 15-minute extension on request | Manager discretion |
| **Auto-Cancel** | Trade cancelled if no check-in | Refund issued |
| **Strike** | No-show counts against reliability | Affects future trades |

---

## 📊 Feature Matrix

| Feature | Nurse | Manager | Admin |
|---------|-------|---------|-------|
| Create Trade | ✅ | ❌ | ✅ |
| Request Trade | ✅ | ❌ | ✅ |
| Cancel Trade | ✅ | ✅ | ✅ |
| Approve Trade | ❌ | ✅ | ✅ |
| View Analytics | ❌ | ✅ | ✅ |
| Manage Users | ❌ | ✅ | ✅ |
| Configure Units | ❌ | ❌ | ✅ |
| Override Decisions | ❌ | ❌ | ✅ |
| View Audit Logs | ❌ | ❌ | ✅ |

# ShiftGenie 2.0 Architecture

> System design, data flows, and architectural decisions for the ShiftGenie platform.

---

## 📐 System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │   Web App   │  │    PWA      │  │  Mobile Web │  │  Push Notifications │ │
│  │  (Next.js)  │  │  (Offline)  │  │  (Responsive)│  │     (OneSignal)     │ │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘ │
└─────────┼────────────────┼────────────────┼────────────────────┼────────────┘
          │                │                │                    │
          └────────────────┴────────────────┴────────────────────┘
                                     │
                              ┌──────▼──────┐
                              │   Vercel    │
                              │   Edge CDN  │
                              └──────┬──────┘
                                     │
┌────────────────────────────────────┼─────────────────────────────────────────┐
│                         APPLICATION LAYER                                    │
│  ┌─────────────────────────────────┼─────────────────────────────────────┐  │
│  │                         Next.js 14 App                                 │  │
│  │  ┌─────────────┐  ┌─────────────┼─────────────┐  ┌─────────────────┐  │  │
│  │  │   App Router │  │  API Routes │  Middleware │  │  Server Actions │  │  │
│  │  │  (RSC/SSC)  │  │   (tRPC)    │  (Auth/Rate)│  │   (Mutations)   │  │  │
│  │  └──────┬──────┘  └──────┬──────┘  └─────┬─────┘  └────────┬────────┘  │  │
│  └─────────┼────────────────┼───────────────┼─────────────────┼───────────┘  │
└────────────┼────────────────┼───────────────┼─────────────────┼──────────────┘
             │                │               │                 │
             │    ┌───────────┴───────────────┴─────────────────┘
             │    │
             │    ▼
             │  ┌─────────────────────────────────────────────────────────┐
             │  │                    SERVICE LAYER                         │
             │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │
             │  │  │   Shift     │  │   Trade     │  │   Notification  │  │
             │  │  │   Service   │  │   Service   │  │     Service     │  │
             │  │  └─────────────┘  └─────────────┘  └─────────────────┘  │
             │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │
             │  │  │   ShiftCoin │  │   Matching  │  │   Competency    │  │
             │  │  │   Service   │  │   Engine    │  │     Service     │  │
             │  │  └─────────────┘  └─────────────┘  └─────────────────┘  │
             │  └─────────────────────────────────────────────────────────┘
             │                              │
             │                              ▼
             │         ┌──────────────────────────────────────────────────┐
             │         │                  DATA LAYER                       │
             │         │  ┌─────────────┐  ┌─────────────┐  ┌──────────┐  │
             │         │  │  PostgreSQL │  │    Redis    │  │   Blob   │  │
             │         │  │  (Prisma)   │  │  (Upstash)  │  │ Storage  │  │
             │         │  └─────────────┘  └─────────────┘  └──────────┘  │
             │         └──────────────────────────────────────────────────┘
             │
             ▼
    ┌─────────────────┐
    │  External APIs  │
    │  ┌───────────┐  │
    │  │  Google   │  │  ← OAuth/SSO
    │  │   Auth    │  │
    │  └───────────┘  │
    │  ┌───────────┐  │
    │  │  Email    │  │  ← SMTP/SES
    │  │  Service  │  │
    │  └───────────┘  │
    └─────────────────┘
```

---

## 🔄 Data Flows

### 1. Trade Creation Flow

```
┌─────────┐     ┌─────────────┐     ┌─────────────────┐     ┌─────────────┐
│  Nurse  │────▶│  Create     │────▶│  Validate       │────▶│  Competency │
│  (User) │     │  Trade Form │     │  Shift Ownership│     │  Check      │
└─────────┘     └─────────────┘     └─────────────────┘     └──────┬──────┘
                                                                    │
                              ┌─────────────────────────────────────┘
                              │
                              ▼
┌─────────────┐     ┌─────────────────┐     ┌─────────────┐     ┌─────────────┐
│  Trade      │◀────│  Calculate      │◀────│  Validate   │◀────│  Check Unit │
│  Published  │     │  ShiftCoin Cost │     │  Balance    │     │  Assignment │
└─────────────┘     └─────────────────┘     └─────────────┘     └─────────────┘
```

### 2. Trade Request Flow

```
┌─────────┐     ┌─────────────┐     ┌─────────────────┐     ┌─────────────┐
│  Nurse  │────▶│  Reserve    │────▶│  15-Min Lock    │────▶│  Competency │
│  (Buyer)│     │  Trade      │     │  (Redis)        │     │  Verify     │
└─────────┘     └─────────────┘     └─────────────────┘     └──────┬──────┘
                                                                    │
                              ┌─────────────────────────────────────┘
                              │
                              ▼
┌─────────────┐     ┌─────────────────┐     ┌─────────────┐     ┌─────────────┐
│  Notify     │◀────│  Create         │◀────│  Deduct     │◀────│  Check      │
│  Seller     │     │  TradeRequest   │     │  ShiftCoin  │     │  Balance    │
└─────────────┘     └─────────────────┘     └─────────────┘     └─────────────┘
```

### 3. Approval Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────────┐     ┌─────────────┐
│  Manager    │────▶│  Review     │────▶│  Auto-Approve?  │────▶│  Check      │
│  Dashboard  │     │  Request    │     │  (Tier Check)   │     │  Overrides  │
└─────────────┘     └─────────────┘     └─────────────────┘     └──────┬──────┘
                                                                        │
                                  ┌─────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────┐     ┌─────────────────┐     ┌─────────────┐     ┌─────────────┐
│  Complete   │◀────│  Transfer       │◀────│  Notify       │◀────│  Approve/   │
│  Trade      │     │  ShiftCoin      │     │  Parties      │     │  Reject     │
└─────────────┘     └─────────────────┘     └─────────────┘     └─────────────┘
```

### 4. 24-Hour Check-in Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────────┐     ┌─────────────┐
│  Cron Job   │────▶│  Find       │────▶│  Send           │────▶│  Wait for   │
│  (Daily)    │     │  Pending    │     │  Notifications  │     │  Response   │
└─────────────┘     └─────────────┘     └─────────────────┘     └──────┬──────┘
                                                                        │
                    ┌─────────────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────┐     ┌─────────────────┐     ┌─────────────┐
│  Auto-      │◀────│  No Response?   │◀────│  Check-in   │
│  Cancel     │     │  (24h elapsed)  │     │  Received   │
└─────────────┘     └─────────────────┘     └─────────────┘
```

---

## 🏗️ Key Design Decisions

### 1. Next.js App Router

**Decision:** Use Next.js 14 App Router with Server Components

**Rationale:**
- Reduced client-side JavaScript
- Better SEO and initial page load
- Built-in API routes
- Simplified data fetching

**Trade-offs:**
- Learning curve for new patterns
- Some third-party libraries need adaptations

### 2. Prisma ORM

**Decision:** Use Prisma for database access

**Rationale:**
- Type-safe queries
- Automatic migration generation
- Excellent developer experience
- Built-in connection pooling

**Trade-offs:**
- Some raw SQL needed for complex queries
- Migration conflicts in team environments

### 3. Zustand for State Management

**Decision:** Use Zustand over Redux/Context

**Rationale:**
- Minimal boilerplate
- Excellent TypeScript support
- Small bundle size (~1KB)
- No providers needed

**Trade-offs:**
- Less ecosystem tooling than Redux
- Middleware pattern differs

### 4. tRPC for API Layer

**Decision:** Use tRPC for type-safe API calls

**Rationale:**
- End-to-end type safety
- No code generation needed
- Excellent DX with autocompletion
- Automatic input validation

**Trade-offs:**
- Tightly coupled to TypeScript
- Learning curve for new developers

### 5. Redis for Rate Limiting

**Decision:** Use Upstash Redis for rate limiting

**Rationale:**
- Serverless-friendly
- Global edge deployment
- Automatic TTL handling
- Cost-effective at scale

**Trade-offs:**
- Additional service dependency
- Network latency considerations

---

## 🗃️ Database Schema Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              USER MODULE                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐         ┌─────────────┐         ┌─────────────────────┐   │
│  │    User     │◀───────▶│    Unit     │◀───────▶│   UnitCompetency    │   │
│  │─────────────│         │─────────────│         │─────────────────────│   │
│  │ id (PK)     │         │ id (PK)     │         │ id (PK)             │   │
│  │ email       │         │ name        │         │ unitId (FK)         │   │
│  │ name        │         │ department  │         │ competencyId (FK)   │   │
│  │ role        │         │ minStaff    │         │ requiredLevel       │   │
│  │ shiftCoin   │         │ managerId   │         │ createdAt           │   │
│  │ unitId (FK) │         │ createdAt   │         └─────────────────────┘   │
│  │ createdAt   │         └─────────────┘                                   │
│  └──────┬──────┘                                                           │
│         │                                                                  │
│         │         ┌─────────────────────┐                                  │
│         └────────▶│   UserCompetency    │                                  │
│                   │─────────────────────│                                  │
│                   │ id (PK)             │                                  │
│                   │ userId (FK)         │                                  │
│                   │ competencyId (FK)   │                                  │
│                   │ level               │                                  │
│                   │ verifiedBy          │                                  │
│                   │ verifiedAt          │                                  │
│                   └─────────────────────┘                                  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                             SHIFT MODULE                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐         ┌─────────────┐         ┌─────────────────────┐   │
│  │    Shift    │◀───────▶│  ShiftType  │         │   ShiftPattern      │   │
│  │─────────────│         │─────────────│         │─────────────────────│   │
│  │ id (PK)     │         │ id (PK)     │         │ id (PK)             │   │
│  │ userId (FK) │         │ name        │         │ userId (FK)         │   │
│  │ unitId (FK) │         │ startTime   │         │ shiftTypeId (FK)    │   │
│  │ shiftTypeId │         │ endTime     │         │ dayOfWeek           │   │
│  │ startTime   │         │ shiftCoin   │         │ effectiveDate       │   │
│  │ endTime     │         │ createdAt   │         │ createdAt           │   │
│  │ status      │         └─────────────┘         └─────────────────────┘   │
│  │ createdAt   │                                                            │
│  └─────────────┘                                                            │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                             TRADE MODULE                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐         ┌─────────────┐         ┌─────────────────────┐   │
│  │  TradeOffer │◀───────▶│TradeRequest │◀───────▶│   TradeApproval     │   │
│  │─────────────│         │─────────────│         │─────────────────────│   │
│  │ id (PK)     │         │ id (PK)     │         │ id (PK)             │   │
│  │ shiftId (FK)│         │ offerId (FK)│         │ requestId (FK)      │   │
│  │ sellerId    │         │ buyerId (FK)│         │ approverId (FK)     │   │
│  │ shiftCoin   │         │ status      │         │ tier                │   │
│  │ status      │         │ reservedAt  │         │ decision            │   │
│  │ expiresAt   │         │ expiresAt   │         │ reason              │   │
│  │ createdAt   │         │ createdAt   │         │ createdAt           │   │
│  └─────────────┘         └─────────────┘         └─────────────────────┘   │
│                                                                             │
│  ┌─────────────────────┐                                                   │
│  │   TradeHistory      │                                                   │
│  │─────────────────────│                                                   │
│  │ id (PK)             │                                                   │
│  │ offerId (FK)        │                                                   │
│  │ requestId (FK)      │                                                   │
│  │ sellerId            │                                                   │
│  │ buyerId             │                                                   │
│  │ shiftCoinTransferred│                                                   │
│  │ completedAt         │                                                   │
│  └─────────────────────┘                                                   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                          SHIFTCOIN MODULE                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────┐         ┌─────────────────────┐                   │
│  │   ShiftCoinLedger   │         │   ShiftCoinTransaction                     │
│  │─────────────────────│         │─────────────────────│                   │
│  │ id (PK)             │         │ id (PK)             │                   │
│  │ userId (FK)         │         │ ledgerId (FK)       │                   │
│  │ balance             │         │ type                │                   │
│  │ totalEarned         │         │ amount              │                   │
│  │ totalSpent          │         │ description         │                   │
│  │ updatedAt           │         │ relatedTradeId      │                   │
│  └─────────────────────┘         │ createdAt           │                   │
│                                  └─────────────────────┘                   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🛣️ API Route Structure

```
app/api/
├── auth/
│   └── [...nextauth]/
│       └── route.ts          # NextAuth configuration
├── shifts/
│   ├── route.ts              # GET / POST shifts
│   └── [id]/
│       ├── route.ts          # GET / PUT / DELETE shift
│       └── publish/
│           └── route.ts      # POST publish shift for trade
├── trades/
│   ├── route.ts              # GET / POST trade offers
│   ├── marketplace/
│   │   └── route.ts          # GET available trades
│   └── [id]/
│       ├── route.ts          # GET trade details
│       ├── request/
│       │   └── route.ts      # POST request trade
│       ├── approve/
│       │   └── route.ts      # POST approve trade
│       └── cancel/
│           └── route.ts      # POST cancel trade
├── notifications/
│   ├── route.ts              # GET / POST notifications
│   └── subscribe/
│       └── route.ts          # POST subscribe to push
├── users/
│   ├── route.ts              # GET / POST users
│   ├── me/
│   │   └── route.ts          # GET current user
│   └── [id]/
│       ├── route.ts          # GET / PUT user
│       └── competencies/
│           └── route.ts      # GET / POST competencies
├── admin/
│   ├── users/
│   │   └── route.ts          # GET / PUT admin user management
│   ├── trades/
│   │   └── route.ts          # GET / PUT admin trade oversight
│   └── reports/
│       └── route.ts          # GET analytics reports
└── webhooks/
    └── checkin/
        └── route.ts          # POST 24h check-in webhook
```

---

## 🧩 Component Architecture

### Component Hierarchy

```
RootLayout
├── AuthProvider
│   └── SessionProvider
│       └── NotificationProvider
│           └── ToastProvider
│               └── AppLayout
│                   ├── Sidebar
│                   │   ├── NavItem[]
│                   │   └── UserMenu
│                   ├── Header
│                   │   ├── SearchBar
│                   │   ├── NotificationBell
│                   │   └── MobileMenu
│                   └── MainContent
│                       ├── DashboardPage
│                       │   ├── StatsCards
│                       │   ├── UpcomingShifts
│                       │   └── RecentActivity
│                       ├── ShiftsPage
│                       │   ├── ShiftCalendar
│                       │   ├── ShiftList
│                       │   └── ShiftForm
│                       ├── MarketplacePage
│                       │   ├── TradeFilters
│                       │   ├── TradeGrid
│                       │   │   └── TradeCard[]
│                       │   └── TradeDetailModal
│                       └── ProfilePage
│                           ├── ProfileForm
│                           ├── CompetencyList
│                           └── ShiftCoinHistory
```

### Component Patterns

**Container/Presentational Pattern:**
```typescript
// Container Component
function TradeMarketplace() {
  const { data: trades, isLoading } = useTrades();
  const [filters, setFilters] = useState({});
  
  return (
    <TradeGrid 
      trades={trades} 
      isLoading={isLoading}
      onFilterChange={setFilters}
    />
  );
}

// Presentational Component
interface TradeGridProps {
  trades: Trade[];
  isLoading: boolean;
  onFilterChange: (filters: FilterState) => void;
}

function TradeGrid({ trades, isLoading, onFilterChange }: TradeGridProps) {
  // Pure rendering logic
}
```

**Compound Component Pattern:**
```typescript
// Usage
<TradeCard>
  <TradeCard.Header shift={shift} />
  <TradeCard.Body seller={seller} />
  <TradeCard.Actions onRequest={handleRequest} />
</TradeCard>
```

---

## 📊 State Management

### Zustand Store Structure

```typescript
// stores/userStore.ts
interface UserState {
  user: User | null;
  competencies: Competency[];
  shiftCoinBalance: number;
  
  // Actions
  setUser: (user: User) => void;
  updateCompetencies: (competencies: Competency[]) => void;
  updateShiftCoin: (amount: number) => void;
}

// stores/tradeStore.ts
interface TradeState {
  trades: Trade[];
  activeTrade: Trade | null;
  filters: TradeFilters;
  
  // Actions
  setTrades: (trades: Trade[]) => void;
  addTrade: (trade: Trade) => void;
  updateTrade: (id: string, updates: Partial<Trade>) => void;
  setActiveTrade: (trade: Trade | null) => void;
  setFilters: (filters: TradeFilters) => void;
}

// stores/notificationStore.ts
interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  
  // Actions
  addNotification: (notification: Notification) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
}
```

### Server State with TanStack Query

```typescript
// hooks/useTrades.ts
export function useTrades(filters?: TradeFilters) {
  return useQuery({
    queryKey: ['trades', filters],
    queryFn: () => fetchTrades(filters),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

// hooks/useTradeMutation.ts
export function useRequestTrade() {
  return useMutation({
    mutationFn: requestTrade,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trades'] });
    },
  });
}
```

---

## 🔧 Middleware Stack

```typescript
// middleware.ts execution order

1. Security Headers
   ├── Content-Security-Policy
   ├── X-Frame-Options
   ├── X-Content-Type-Options
   └── Strict-Transport-Security

2. Authentication Check
   ├── Verify session token
   ├── Check role permissions
   └── Redirect if unauthorized

3. Rate Limiting
   ├── Check request count
   ├── Apply limits per endpoint
   └── Return 429 if exceeded

4. Request Logging
   ├── Log request details
   ├── Track performance
   └── Error tracking
```

---

## 📈 Performance Optimizations

| Strategy | Implementation | Impact |
|----------|---------------|--------|
| **Server Components** | Default to RSC, client components only when needed | -70% JS bundle |
| **Code Splitting** | Dynamic imports for heavy components | Faster initial load |
| **Image Optimization** | Next.js Image component with lazy loading | Optimized images |
| **Data Caching** | TanStack Query with smart invalidation | Reduced API calls |
| **Edge Caching** | Vercel Edge Network | Global low latency |
| **Database Indexing** | Indexed foreign keys and search fields | Fast queries |
| **Connection Pooling** | Prisma connection pool | Efficient DB usage |

---

## 🔄 Caching Strategy

```
┌─────────────────────────────────────────────────────────────────┐
│                     CACHE LAYERS                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Layer 1: Browser Cache                                          │
│  ├── Static assets (JS, CSS, images)                            │
│  └── Service Worker (PWA offline)                               │
│                                                                  │
│  Layer 2: CDN Cache (Vercel Edge)                               │
│  ├── Static pages                                               │
│  └── API responses (short TTL)                                  │
│                                                                  │
│  Layer 3: Application Cache                                     │
│  ├── TanStack Query cache                                       │
│  └── Zustand store state                                        │
│                                                                  │
│  Layer 4: Database Cache                                        │
│  ├── Prisma query cache                                         │
│  └── PostgreSQL buffer cache                                    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Scalability Considerations

### Horizontal Scaling

- **Stateless API servers** - No session state in memory
- **Database read replicas** - For read-heavy workloads
- **Redis clustering** - For rate limiting at scale
- **CDN distribution** - Static assets globally

### Database Optimization

- **Connection pooling** - Prisma manages connections
- **Query optimization** - Indexed columns, efficient joins
- **Archival strategy** - Old trades moved to cold storage
- **Partitioning** - Shifts partitioned by date range

### Monitoring Points

- API response times
- Database query performance
- Cache hit rates
- Error rates by endpoint
- User session metrics

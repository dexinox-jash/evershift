# ShiftGenie 2.0 Security Documentation

> Comprehensive security measures, policies, and procedures for the ShiftGenie platform.

---

## 🔒 Security Checklist

### Pre-Deployment Security Checklist

- [ ] All environment variables are properly configured
- [ ] Database connection uses SSL/TLS
- [ ] JWT secrets are at least 32 characters and cryptographically random
- [ ] Rate limiting is enabled on all API endpoints
- [ ] Security headers are configured
- [ ] Input validation is implemented for all user inputs
- [ ] SQL injection prevention is verified
- [ ] XSS protection is enabled
- [ ] CSRF tokens are implemented
- [ ] Session management is secure
- [ ] Password policies are enforced
- [ ] Audit logging is enabled
- [ ] Error handling doesn't leak sensitive information
- [ ] Dependencies are up to date (`npm audit`)
- [ ] HTTPS is enforced
- [ ] Content Security Policy is configured

---

## 🔐 Authentication

### NextAuth.js Configuration

```typescript
// lib/auth.ts
import { NextAuthOptions } from 'next-auth';
import { PrismaAdapter } from '@next-auth/prisma-adapter';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { prisma } from './prisma';
import bcrypt from 'bcryptjs';

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  
  providers: [
    // Google OAuth for SSO
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          prompt: 'consent',
          access_type: 'offline',
          response_type: 'code',
        },
      },
    }),
    
    // Credentials provider for email/password
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }
        
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });
        
        if (!user || !user.password) {
          return null;
        }
        
        const isValid = await bcrypt.compare(
          credentials.password,
          user.password
        );
        
        if (!isValid) {
          return null;
        }
        
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 hours
    updateAge: 60 * 60,   // Update session every hour
  },
  
  jwt: {
    secret: process.env.NEXTAUTH_SECRET,
    maxAge: 24 * 60 * 60,
  },
  
  cookies: {
    sessionToken: {
      name: `__Secure-next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },
  
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.id = user.id;
      }
      return token;
    },
    
    async session({ session, token }) {
      if (token) {
        session.user.role = token.role;
        session.user.id = token.id;
      }
      return session;
    },
  },
  
  pages: {
    signIn: '/login',
    error: '/auth/error',
  },
  
  events: {
    async signIn({ user }) {
      // Log sign-in for audit
      await logAuditEvent({
        type: 'SIGN_IN',
        userId: user.id,
        timestamp: new Date(),
      });
    },
    
    async signOut({ token }) {
      // Log sign-out for audit
      await logAuditEvent({
        type: 'SIGN_OUT',
        userId: token.sub,
        timestamp: new Date(),
      });
    },
  },
};
```

### Password Security

```typescript
// lib/password.ts
import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

// Password validation
export function validatePassword(password: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  
  if (password.length < 12) {
    errors.push('Password must be at least 12 characters');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  
  return {
    valid: errors.length === 0,
    errors,
  };
}
```

---

## 👤 Authorization (RBAC)

### Role Definitions

```typescript
enum UserRole {
  NURSE = 'nurse',           // Standard nurse user
  MANAGER = 'manager',       // Unit manager
  ADMIN = 'admin',           // System administrator
  SUPER_ADMIN = 'super_admin', // Platform owner
}

interface Permission {
  resource: string;
  action: 'create' | 'read' | 'update' | 'delete';
}

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.NURSE]: [
    { resource: 'shift', action: 'create' },
    { resource: 'shift', action: 'read' },
    { resource: 'shift', action: 'update' },
    { resource: 'shift', action: 'delete' },
    { resource: 'trade', action: 'create' },
    { resource: 'trade', action: 'read' },
    { resource: 'trade', action: 'update' },
    { resource: 'profile', action: 'read' },
    { resource: 'profile', action: 'update' },
  ],
  
  [UserRole.MANAGER]: [
    { resource: 'shift', action: 'create' },
    { resource: 'shift', action: 'read' },
    { resource: 'shift', action: 'update' },
    { resource: 'shift', action: 'delete' },
    { resource: 'trade', action: 'create' },
    { resource: 'trade', action: 'read' },
    { resource: 'trade', action: 'update' },
    { resource: 'trade', action: 'delete' },
    { resource: 'approval', action: 'create' },
    { resource: 'approval', action: 'read' },
    { resource: 'approval', action: 'update' },
    { resource: 'user', action: 'read' },
    { resource: 'report', action: 'read' },
  ],
  
  [UserRole.ADMIN]: [
    { resource: '*', action: 'create' },
    { resource: '*', action: 'read' },
    { resource: '*', action: 'update' },
    { resource: '*', action: 'delete' },
  ],
  
  [UserRole.SUPER_ADMIN]: [
    { resource: '*', action: 'create' },
    { resource: '*', action: 'read' },
    { resource: '*', action: 'update' },
    { resource: '*', action: 'delete' },
  ],
};
```

### Permission Check Middleware

```typescript
// lib/permissions.ts
import { getServerSession } from 'next-auth';
import { authOptions } from './auth';
import { UserRole } from '@prisma/client';

export async function checkPermission(
  req: Request,
  resource: string,
  action: string
): Promise<boolean> {
  const session = await getServerSession(authOptions);
  
  if (!session?.user) {
    return false;
  }
  
  const userRole = session.user.role as UserRole;
  const permissions = ROLE_PERMISSIONS[userRole];
  
  return permissions.some(
    p => (p.resource === resource || p.resource === '*') && p.action === action
  );
}

// Higher-order function for API route protection
export function withPermission(
  resource: string,
  action: string,
  handler: Function
) {
  return async (req: Request, ...args: any[]) => {
    const hasPermission = await checkPermission(req, resource, action);
    
    if (!hasPermission) {
      return new Response(
        JSON.stringify({ error: 'Forbidden' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    return handler(req, ...args);
  };
}
```

---

## 🛡️ Data Protection

### Input Validation with Zod

```typescript
// lib/validators/trade.ts
import { z } from 'zod';

export const createTradeSchema = z.object({
  shiftId: z.string().uuid('Invalid shift ID'),
  shiftCoin: z.number()
    .int('ShiftCoin must be a whole number')
    .min(1, 'ShiftCoin must be at least 1')
    .max(1000, 'ShiftCoin cannot exceed 1000'),
  expiresAt: z.date()
    .min(new Date(), 'Expiration must be in the future')
    .max(
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      'Expiration cannot exceed 30 days'
    ),
});

export const requestTradeSchema = z.object({
  tradeOfferId: z.string().uuid('Invalid trade offer ID'),
  message: z.string()
    .max(500, 'Message cannot exceed 500 characters')
    .optional(),
});

export type CreateTradeInput = z.infer<typeof createTradeSchema>;
export type RequestTradeInput = z.infer<typeof requestTradeSchema>;

// Validation middleware
export function validateInput<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; errors: z.ZodError } {
  const result = schema.safeParse(data);
  
  if (result.success) {
    return { success: true, data: result.data };
  }
  
  return { success: false, errors: result.error };
}
```

### SQL Injection Prevention

```typescript
// All database queries use Prisma ORM
// Prisma automatically parameterizes queries

// ✅ SAFE - Parameterized query
const user = await prisma.user.findUnique({
  where: { email: userInput },
});

// ✅ SAFE - Even with dynamic values
const shifts = await prisma.shift.findMany({
  where: {
    AND: [
      { userId: currentUserId },
      { startTime: { gte: new Date(startDate) } },
      { status: inputStatus },
    ],
  },
});

// ❌ NEVER - Raw queries without sanitization
// const result = await prisma.$queryRaw`SELECT * FROM users WHERE email = '${userInput}'`;

// ✅ SAFE - Raw queries with parameters
const result = await prisma.$queryRaw`
  SELECT * FROM users WHERE email = ${userInput}
`;
```

### XSS Prevention

```typescript
// React automatically escapes JSX content
// Always use React components, never dangerouslySetInnerHTML

// ✅ SAFE - Automatically escaped
function UserProfile({ user }: { user: User }) {
  return (
    <div>
      <h1>{user.name}</h1>  {/* Escaped */}
      <p>{user.bio}</p>     {/* Escaped */}
    </div>
  );
}

// ❌ NEVER - dangerouslySetInnerHTML
// <div dangerouslySetInnerHTML={{ __html: userInput }} />

// ✅ SAFE - If HTML is needed, use DOMPurify
import DOMPurify from 'isomorphic-dompurify';

function SafeHtml({ html }: { html: string }) {
  const clean = DOMPurify.sanitize(html);
  return <div dangerouslySetInnerHTML={{ __html: clean }} />;
}
```

---

## 🚦 Rate Limiting

### Rate Limit Configuration

```typescript
// lib/ratelimit.ts
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

// Different rate limits for different endpoints
export const ratelimits = {
  // Strict limits for authentication
  auth: new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(5, '15 m'),
    analytics: true,
    prefix: 'ratelimit:auth',
  }),
  
  // Moderate limits for trade operations
  trade: new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(10, '1 m'),
    analytics: true,
    prefix: 'ratelimit:trade',
  }),
  
  // General API limits
  general: new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(100, '1 m'),
    analytics: true,
    prefix: 'ratelimit:general',
  }),
};

// Middleware implementation
export async function rateLimitMiddleware(
  request: Request,
  type: keyof typeof ratelimits
): Promise<Response | null> {
  const ip = request.ip ?? '127.0.0.1';
  const identifier = `${ip}:${type}`;
  
  const { success, limit, remaining, reset } = await ratelimits[type].limit(identifier);
  
  if (!success) {
    return new Response(
      JSON.stringify({
        error: 'Too Many Requests',
        message: 'Please slow down and try again later',
        retryAfter: Math.ceil((reset - Date.now()) / 1000),
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'X-RateLimit-Limit': limit.toString(),
          'X-RateLimit-Remaining': remaining.toString(),
          'X-RateLimit-Reset': reset.toString(),
          'Retry-After': Math.ceil((reset - Date.now()) / 1000).toString(),
        },
      }
    );
  }
  
  return null;
}
```

---

## 🔒 Security Headers

### Next.js Headers Configuration

```typescript
// next.config.js
/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' blob: data:",
              "font-src 'self'",
              "connect-src 'self' https://*.upstash.io",
              "frame-ancestors 'none'",
              "form-action 'self'",
              "base-uri 'self'",
              "upgrade-insecure-requests",
            ].join('; '),
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: [
              'camera=()',
              'microphone=()',
              'geolocation=()',
              'payment=()',
            ].join(', '),
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
```

---

## 🏥 PHI Handling Policy

### No PHI Storage Policy

ShiftGenie **does not store any Protected Health Information (PHI)**. This is a core design principle that ensures HIPAA compliance.

```typescript
// ❌ NEVER store PHI
interface User {
  // ❌ DON'T: patientIds: string[];
  // ❌ DON'T: medicalRecordNumber: string;
  // ❌ DON'T: diagnosisCodes: string[];
  
  // ✅ SAFE: Only store what's needed for shift trading
  id: string;
  email: string;
  name: string;           // Full name for identification
  role: UserRole;
  unitId: string;         // Department/unit assignment
  shiftCoinBalance: number;
  competencies: UserCompetency[];
}

// Shift data - no patient information
interface Shift {
  id: string;
  userId: string;         // Nurse assigned to shift
  unitId: string;         // Unit where shift occurs
  shiftTypeId: string;    // Day/evening/night
  startTime: Date;        // When shift starts
  endTime: Date;          // When shift ends
  status: ShiftStatus;    // Scheduled, traded, etc.
  // ❌ NO patient census data
  // ❌ NO patient acuity information
  // ❌ NO patient identifiers
}
```

### Data Minimization

| Data Type | Stored | Reason |
|-----------|--------|--------|
| Name | ✅ | User identification |
| Email | ✅ | Authentication & notifications |
| Unit Assignment | ✅ | Shift eligibility |
| Shift Schedule | ✅ | Core functionality |
| Competencies | ✅ | Unit qualification |
| Patient Data | ❌ | Not needed for shift trading |
| Medical Records | ❌ | Not needed for shift trading |
| Diagnosis Codes | ❌ | Not needed for shift trading |

---

## 🚨 Incident Response

### Security Incident Response Plan

#### Severity Levels

| Level | Description | Examples | Response Time |
|-------|-------------|----------|---------------|
| **Critical** | Data breach, system compromise | Unauthorized data access, ransomware | 1 hour |
| **High** | Potential security vulnerability | Exposed credentials, API abuse | 4 hours |
| **Medium** | Policy violation, suspicious activity | Unusual login patterns, rate limit breaches | 24 hours |
| **Low** | Minor security concern | Failed login attempts, scan detection | 72 hours |

#### Response Procedures

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    INCIDENT RESPONSE WORKFLOW                            │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  1. DETECTION                                                           │
│     ├── Automated alerts (rate limits, error spikes)                    │
│     ├── User reports                                                    │
│     ├── Security scans                                                  │
│     └── Audit log anomalies                                             │
│                                                                          │
│  2. ASSESSMENT                                                          │
│     ├── Determine severity level                                        │
│     ├── Identify affected systems/data                                  │
│     ├── Assess potential impact                                         │
│     └── Document initial findings                                       │
│                                                                          │
│  3. CONTAINMENT                                                         │
│     ├── Isolate affected systems                                        │
│     ├── Revoke compromised credentials                                  │
│     ├── Block malicious IPs                                             │
│     └── Enable additional monitoring                                    │
│                                                                          │
│  4. ERADICATION                                                         │
│     ├── Remove malware/backdoors                                        │
│     ├── Patch vulnerabilities                                           │
│     ├── Reset passwords                                                 │
│     └── Update security controls                                        │
│                                                                          │
│  5. RECOVERY                                                            │
│     ├── Restore from clean backups                                      │
│     ├── Verify system integrity                                         │
│     ├── Gradual service restoration                                     │
│     └── Monitor for recurrence                                          │
│                                                                          │
│  6. POST-INCIDENT                                                       │
│     ├── Document lessons learned                                        │
│     ├── Update security procedures                                      │
│     ├── Conduct team training                                           │
│     └── Implement preventive measures                                   │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Incident Response Contacts

| Role | Contact | Responsibility |
|------|---------|----------------|
| Security Lead | security@shiftgenie.com | Overall incident coordination |
| DevOps Lead | devops@shiftgenie.com | Infrastructure response |
| Legal | legal@shiftgenie.com | Compliance & regulatory |
| Communications | pr@shiftgenie.com | External communications |

---

## 📋 Security Audit Log

### Audit Events

```typescript
interface AuditEvent {
  id: string;
  type: AuditEventType;
  userId?: string;
  ipAddress: string;
  userAgent: string;
  timestamp: Date;
  details: Record<string, unknown>;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

enum AuditEventType {
  // Authentication events
  SIGN_IN = 'SIGN_IN',
  SIGN_OUT = 'SIGN_OUT',
  SIGN_IN_FAILED = 'SIGN_IN_FAILED',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  MFA_ENABLED = 'MFA_ENABLED',
  
  // Authorization events
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  ROLE_CHANGED = 'ROLE_CHANGED',
  
  // Data events
  DATA_EXPORTED = 'DATA_EXPORTED',
  DATA_DELETED = 'DATA_DELETED',
  
  // Trade events
  TRADE_CREATED = 'TRADE_CREATED',
  TRADE_REQUESTED = 'TRADE_REQUESTED',
  TRADE_APPROVED = 'TRADE_APPROVED',
  TRADE_CANCELLED = 'TRADE_CANCELLED',
  
  // Security events
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  SUSPICIOUS_ACTIVITY = 'SUSPICIOUS_ACTIVITY',
}

// Audit logging function
export async function logAuditEvent(event: Omit<AuditEvent, 'id'>): Promise<void> {
  await prisma.auditLog.create({
    data: {
      ...event,
      id: crypto.randomUUID(),
    },
  });
}
```

---

## 🔧 Security Tools

### Recommended Security Tools

| Tool | Purpose | Integration |
|------|---------|-------------|
| **Snyk** | Dependency vulnerability scanning | CI/CD pipeline |
| **GitHub Advanced Security** | Code scanning, secret detection | GitHub repository |
| **Vercel Security** | Edge security, DDoS protection | Built-in |
| **Upstash Redis** | Rate limiting | API middleware |
| **LogRocket/FullStory** | Session replay for debugging | Optional |

### Security Commands

```bash
# Check for vulnerabilities
npm audit

# Fix vulnerabilities
npm audit fix

# Update dependencies
npm update

# Run security scan
npx snyk test

# Check for outdated packages
npm outdated
```

---

## 📚 Security Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Next.js Security](https://nextjs.org/docs/advanced-features/security-headers)
- [NextAuth.js Security](https://next-auth.js.org/tutorials/securing-pages-and-api-routes)
- [Prisma Security](https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields#security)
- [HIPAA Compliance Guide](https://www.hhs.gov/hipaa/index.html)

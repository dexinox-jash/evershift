# ShiftGenie 2.0 Deployment Guide

> Complete deployment instructions for production environments.

---

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Vercel Deployment](#vercel-deployment)
3. [Database Setup](#database-setup)
4. [Environment Variables](#environment-variables)
5. [Domain & SSL](#domain--ssl)
6. [Monitoring & Logging](#monitoring--logging)
7. [Backup Strategy](#backup-strategy)
8. [Scaling Considerations](#scaling-considerations)

---

## Prerequisites

Before deploying ShiftGenie to production, ensure you have:

- [ ] GitHub repository with your code
- [ ] Vercel account (Pro plan recommended for production)
- [ ] Database provider account (Railway, Render, or Supabase)
- [ ] Redis provider account (Upstash recommended)
- [ ] Domain name (optional but recommended)
- [ ] Google OAuth credentials (for authentication)
- [ ] Email service provider (SendGrid, AWS SES, or SMTP)

---

## Vercel Deployment

### Step 1: Connect Repository

1. Log in to [Vercel](https://vercel.com)
2. Click "Add New Project"
3. Import your GitHub repository
4. Select the `shiftgenie` project

### Step 2: Configure Project Settings

```
Framework Preset: Next.js
Root Directory: ./
Build Command: npm run build
Output Directory: .next
Install Command: npm install
```

### Step 3: Environment Variables

Add all required environment variables in Vercel dashboard:

```
Settings → Environment Variables
```

See [Environment Variables](#environment-variables) section for complete list.

### Step 4: Deploy

1. Click "Deploy"
2. Wait for build to complete
3. Vercel will provide a `.vercel.app` domain

### Step 5: Configure Custom Domain (Optional)

1. Go to Project Settings → Domains
2. Add your custom domain
3. Follow DNS configuration instructions
4. Wait for SSL certificate provisioning

### Vercel Configuration File

Create `vercel.json` in project root:

```json
{
  "version": 2,
  "builds": [
    {
      "src": "package.json",
      "use": "@vercel/next"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "/$1"
    }
  ],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        }
      ]
    }
  ],
  "crons": [
    {
      "path": "/api/cron/checkins",
      "schedule": "0 * * * *"
    },
    {
      "path": "/api/cron/notifications",
      "schedule": "0 9 * * *"
    }
  ]
}
```

---

## Database Setup

### Option 1: Railway (Recommended)

1. Sign up at [Railway](https://railway.app)
2. Click "New Project" → "Provision PostgreSQL"
3. Wait for database to provision
4. Go to "Connect" tab
5. Copy the `DATABASE_URL`
6. Add to Vercel environment variables

```bash
# Format
postgresql://username:password@host:port/database
```

#### Railway CLI (Optional)

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Link project
railway link

# Run migrations
railway run npx prisma migrate deploy
```

### Option 2: Render

1. Sign up at [Render](https://render.com)
2. Click "New" → "PostgreSQL"
3. Configure:
   - Name: `shiftgenie-db`
   - Region: Choose closest to users
   - PostgreSQL Version: 15
4. Click "Create Database"
5. Copy the "Internal Database URL"
6. Add to Vercel environment variables

### Option 3: Supabase

1. Sign up at [Supabase](https://supabase.com)
2. Create new project
3. Go to Settings → Database
4. Copy "Connection string" with pooling
5. Add to Vercel environment variables

```bash
# Supabase connection string format
postgresql://postgres:[password]@db.[project-ref].supabase.co:5432/postgres
```

### Database Migration

After setting up the database, run migrations:

```bash
# Set DATABASE_URL environment variable
export DATABASE_URL="your-database-url"

# Deploy migrations
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate

# Seed database (optional)
npx prisma db seed
```

### Database Connection Pooling

For serverless environments, use connection pooling:

```bash
# Add ?pgbouncer=true to connection string for Prisma
DATABASE_URL="postgresql://...?pgbouncer=true"

# Or use separate pooled connection
DATABASE_URL_UNPOOLED="postgresql://..."
DATABASE_URL="postgresql://...?pgbouncer=true"
```

---

## Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection | `postgresql://...` |
| `NEXTAUTH_URL` | App URL | `https://shiftgenie.com` |
| `NEXTAUTH_SECRET` | JWT secret (32+ chars) | Generate with `openssl rand -base64 32` |

### Authentication Variables

| Variable | Description | How to Get |
|----------|-------------|------------|
| `GOOGLE_CLIENT_ID` | Google OAuth ID | [Google Cloud Console](https://console.cloud.google.com) |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret | Google Cloud Console |

**Setup Google OAuth:**
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create project or select existing
3. APIs & Services → Credentials
4. Create OAuth 2.0 Client ID
5. Add authorized redirect URIs:
   - `https://your-domain.com/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google` (for dev)

### Email Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `SMTP_HOST` | SMTP server | `smtp.sendgrid.net` |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USER` | SMTP username | `apikey` |
| `SMTP_PASS` | SMTP password | `SG.xxx` |
| `EMAIL_FROM` | From address | `noreply@shiftgenie.com` |

**SendGrid Setup:**
1. Sign up at [SendGrid](https://sendgrid.com)
2. Create API key
3. Verify sender domain
4. Use API key as `SMTP_PASS`

### Redis Variables (Rate Limiting)

| Variable | Description | How to Get |
|----------|-------------|------------|
| `UPSTASH_REDIS_REST_URL` | Upstash Redis URL | [Upstash Console](https://console.upstash.com) |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis token | Upstash Console |

**Upstash Setup:**
1. Sign up at [Upstash](https://upstash.com)
2. Create new Redis database
3. Copy REST URL and token
4. Select region closest to your users

### Complete Environment File

```bash
# .env.production

# Database
DATABASE_URL="postgresql://username:password@host:port/database?pgbouncer=true"

# NextAuth
NEXTAUTH_URL="https://your-domain.com"
NEXTAUTH_SECRET="your-super-secret-key-min-32-characters-long"

# Google OAuth
GOOGLE_CLIENT_ID="xxx.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="xxx"

# Email (SendGrid)
SMTP_HOST="smtp.sendgrid.net"
SMTP_PORT="587"
SMTP_USER="apikey"
SMTP_PASS="SG.xxx"
EMAIL_FROM="noreply@your-domain.com"

# Redis (Upstash)
UPSTASH_REDIS_REST_URL="https://xxx.upstash.io"
UPSTASH_REDIS_REST_TOKEN="xxx"

# Optional: Analytics
NEXT_PUBLIC_ANALYTICS_ID="xxx"

# Optional: Error Tracking
SENTRY_DSN="https://xxx@xxx.ingest.sentry.io/xxx"
```

---

## Domain & SSL

### Custom Domain Setup

1. **Add Domain to Vercel:**
   - Project Settings → Domains
   - Enter your domain: `shiftgenie.com`
   - Click "Add"

2. **Configure DNS:**

   **Option A: A Record (Root Domain)**
   ```
   Type: A
   Name: @
   Value: 76.76.21.21
   ```

   **Option B: CNAME (Subdomain)**
   ```
   Type: CNAME
   Name: www
   Value: cname.vercel-dns.com
   ```

3. **Verify DNS:**
   ```bash
   dig shiftgenie.com
   # Should show Vercel IP
   ```

4. **SSL Certificate:**
   - Vercel automatically provisions SSL
   - Certificate type: Let's Encrypt
   - Auto-renews every 90 days

### DNS Configuration Examples

**Cloudflare:**
```
Type    Name    Value                TTL
A       @       76.76.21.21          Auto
CNAME   www     cname.vercel-dns.com Auto
```

**Namecheap:**
```
Type    Host    Value                TTL
A       @       76.76.21.21          Automatic
CNAME   www     cname.vercel-dns.com Automatic
```

**GoDaddy:**
```
Type    Name    Value                TTL
A       @       76.76.21.21          1 Hour
CNAME   www     cname.vercel-dns.com 1 Hour
```

---

## Monitoring & Logging

### Vercel Analytics

1. Enable in Vercel Dashboard:
   - Project → Analytics → Enable
   - Tracks: Web Vitals, Traffic, Performance

2. Add to `next.config.js`:
```javascript
module.exports = {
  analyticsId: process.env.VERCEL_ANALYTICS_ID,
}
```

### Error Tracking with Sentry

1. Sign up at [Sentry](https://sentry.io)
2. Create new project
3. Install SDK:
```bash
npm install @sentry/nextjs
```

4. Configure Sentry:
```typescript
// sentry.client.config.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 1.0,
});
```

```typescript
// sentry.server.config.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 1.0,
});
```

### Log Aggregation

**Option 1: Vercel Logs**
- Built-in log viewing
- Real-time streaming
- 7-day retention (Pro plan)

**Option 2: LogDNA**
```bash
# Install LogDNA agent
# Configure to forward Vercel logs
```

**Option 3: Datadog**
```bash
# Install Datadog agent
# Configure log forwarding
```

### Health Check Endpoint

Create `/app/api/health/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Check database connection
    await prisma.$queryRaw`SELECT 1`;
    
    return NextResponse.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'dev',
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      status: 'unhealthy',
      error: 'Database connection failed',
      timestamp: new Date().toISOString(),
    }, { status: 503 });
  }
}
```

### Uptime Monitoring

**UptimeRobot (Free):**
1. Sign up at [UptimeRobot](https://uptimerobot.com)
2. Add new monitor:
   - Type: HTTP(s)
   - URL: `https://your-domain.com/api/health`
   - Interval: 5 minutes
3. Configure alerts (email, SMS, Slack)

---

## Backup Strategy

### Database Backups

**Railway Backups:**
- Automatic daily backups
- 7-day retention
- One-click restore

**Manual Backup:**
```bash
# Create backup
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql

# Restore from backup
psql $DATABASE_URL < backup_20240101.sql
```

**Automated Backup Script:**
```bash
#!/bin/bash
# backup.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="shiftgenie_backup_$DATE.sql"

# Create backup
pg_dump $DATABASE_URL > /backups/$BACKUP_FILE

# Compress
gzip /backups/$BACKUP_FILE

# Upload to S3 (optional)
aws s3 cp /backups/${BACKUP_FILE}.gz s3://shiftgenie-backups/

# Clean old backups (keep 30 days)
find /backups -name "shiftgenie_backup_*.sql.gz" -mtime +30 -delete
```

### Environment Variable Backup

```bash
# Export Vercel environment variables
vercel env ls > env_backup.txt

# Or use Vercel CLI
vercel env pull .env.backup
```

### Disaster Recovery Plan

| Scenario | Recovery Time | Steps |
|----------|---------------|-------|
| Database corruption | 1-4 hours | 1. Stop app<br>2. Restore from backup<br>3. Verify data<br>4. Restart app |
| Accidental data deletion | 30 min - 2 hours | 1. Identify deletion time<br>2. Restore point-in-time<br>3. Verify recovery |
| Complete infrastructure loss | 2-8 hours | 1. Deploy to new region<br>2. Restore database<br>3. Update DNS<br>4. Verify functionality |

---

## Scaling Considerations

### Vercel Scaling

**Pro Plan Features:**
- 1TB bandwidth/month
- 1000 GB-hours serverless functions
- 6000 build minutes/month
- Team collaboration

**Enterprise Features:**
- Custom bandwidth
- Dedicated support
- SSO/SAML
- Audit logs

### Database Scaling

**Read Replicas:**
```bash
# Railway: Enable read replicas in dashboard
# Render: Upgrade to paid plan for replicas
# Supabase: Enable read replicas
```

**Connection Pooling:**
```bash
# Prisma connection pool
# Default: 2-10 connections
# Adjust based on load
```

### Performance Optimization

1. **Enable Vercel Edge Network:**
   - Automatic global CDN
   - No configuration needed

2. **Optimize Images:**
   ```typescript
   // Use Next.js Image component
   import Image from 'next/image';
   
   <Image
     src="/photo.jpg"
     alt="Photo"
     width={800}
     height={600}
     priority
   />
   ```

3. **Code Splitting:**
   ```typescript
   // Dynamic imports for heavy components
   const HeavyChart = dynamic(() => import('./HeavyChart'), {
     loading: () => <Skeleton />,
   });
   ```

4. **Caching Strategy:**
   ```typescript
   // API route caching
   export const revalidate = 60; // Revalidate every 60 seconds
   
   // Static page generation
   export const dynamic = 'force-static';
   ```

### Load Testing

```bash
# Install Artillery
npm install -g artillery

# Create test config
# artillery.yml
config:
  target: 'https://your-domain.com'
  phases:
    - duration: 60
      arrivalRate: 10
scenarios:
  - name: 'Browse trades'
    requests:
      - get:
          url: '/api/trades'
```

```bash
# Run load test
artillery run artillery.yml
```

---

## Deployment Checklist

### Pre-Deployment

- [ ] All tests passing (`npm test`)
- [ ] Type checking passing (`npm run type-check`)
- [ ] Linting passing (`npm run lint`)
- [ ] Security audit passing (`npm audit`)
- [ ] Environment variables configured
- [ ] Database migrations ready
- [ ] Domain DNS configured
- [ ] SSL certificate ready

### Deployment

- [ ] Deploy to Vercel
- [ ] Run database migrations
- [ ] Verify health check endpoint
- [ ] Test authentication flow
- [ ] Test critical user flows
- [ ] Verify email notifications
- [ ] Check analytics integration

### Post-Deployment

- [ ] Monitor error rates
- [ ] Check performance metrics
- [ ] Verify SSL certificate
- [ ] Test backup/restore
- [ ] Document deployment
- [ ] Notify team

---

## Troubleshooting

### Common Issues

**Build Failures:**
```bash
# Clear cache and rebuild
rm -rf .next
npm run build
```

**Database Connection Errors:**
```bash
# Test connection
npx prisma db pull

# Check connection string format
# Ensure SSL is enabled for production
```

**Environment Variable Issues:**
```bash
# Verify variables are set
vercel env ls

# Pull to local
vercel env pull .env.local
```

**Rate Limiting Errors:**
```bash
# Check Redis connection
# Verify UPSTASH_REDIS_REST_URL and TOKEN
```

### Support Resources

- [Vercel Documentation](https://vercel.com/docs)
- [Next.js Deployment](https://nextjs.org/docs/deployment)
- [Prisma Deployment](https://www.prisma.io/docs/guides/deployment)
- [Railway Documentation](https://docs.railway.app)

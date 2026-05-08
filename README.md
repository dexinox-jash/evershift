# ShiftGenie 2.0 🏥

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com/shiftgenie/shiftgenie)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-blue)](https://www.postgresql.org/)
[![PWA](https://img.shields.io/badge/PWA-Ready-purple)](https://web.dev/progressive-web-apps/)

> A hardened, web-based shift-bartering platform designed for nursing teams. Trade shifts seamlessly, maintain unit competency requirements, and ensure fair compensation through ShiftCoin economy.

![ShiftGenie Banner](docs/images/banner.png)

---

## ✨ Key Features

| Feature | Description | Status |
|---------|-------------|--------|
| 🔄 **Shift Bartering** | Trade shifts with colleagues through an intuitive marketplace | ✅ Ready |
| 🪙 **ShiftCoin Economy** | Virtual currency system for fair shift valuation | ✅ Ready |
| 🔒 **Reservation Lock** | 15-minute exclusive reservation window | ✅ Ready |
| 🧠 **Smart Matching** | AI-powered shift matching based on preferences | ✅ Ready |
| ✅ **Tiered Approvals** | Automated approval flow with manager oversight | ✅ Ready |
| 📋 **Competency Gating** | Unit-specific skill verification before trading | ✅ Ready |
| ⏰ **24h Check-in** | Mandatory check-in protocol for trade confirmation | ✅ Ready |
| 🛡️ **Anti-Gaming** | Rate limiting and fraud prevention systems | ✅ Ready |
| 📱 **PWA Support** | Full offline capability with service workers | ✅ Ready |
| 🔔 **Smart Notifications** | Push notifications for trade updates | ✅ Ready |

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Framework** | [Next.js 14](https://nextjs.org/) | React framework with App Router |
| **Language** | [TypeScript 5.0](https://www.typescriptlang.org/) | Type-safe development |
| **Database** | [PostgreSQL 15](https://www.postgresql.org/) | Primary data store |
| **ORM** | [Prisma 5.0](https://www.prisma.io/) | Database access & migrations |
| **Auth** | [NextAuth.js 4](https://next-auth.js.org/) | Authentication & session management |
| **Styling** | [Tailwind CSS 3](https://tailwindcss.com/) | Utility-first CSS |
| **UI Components** | [shadcn/ui](https://ui.shadcn.com/) | Accessible component library |
| **State** | [Zustand](https://github.com/pmndrs/zustand) | Client-side state management |
| **Validation** | [Zod](https://github.com/colinhacks/zod) | Schema validation |
| **Testing** | [Jest](https://jestjs.io/) + [Playwright](https://playwright.dev/) | Unit & E2E testing |
| **Deployment** | [Vercel](https://vercel.com/) | Edge deployment |

---

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ 
- PostgreSQL 14+
- npm or yarn

### Step-by-Step Setup

```bash
# 1. Clone the repository
git clone https://github.com/shiftgenie/shiftgenie.git
cd shiftgenie

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env.local
# Edit .env.local with your configuration

# 4. Set up the database
npx prisma migrate dev
npx prisma db seed

# 5. Generate Prisma client
npx prisma generate

# 6. Start development server
npm run dev

# 7. Open in browser
open http://localhost:3000
```

---

## 🔐 Environment Variables

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/shiftgenie` |
| `NEXTAUTH_URL` | ✅ | App base URL | `http://localhost:3000` |
| `NEXTAUTH_SECRET` | ✅ | JWT encryption secret | `your-super-secret-key-min-32-chars` |
| `GOOGLE_CLIENT_ID` | ⚠️ | Google OAuth ID (for SSO) | `xxx.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | ⚠️ | Google OAuth secret | `xxx` |
| `SMTP_HOST` | ⚠️ | Email server host | `smtp.gmail.com` |
| `SMTP_PORT` | ⚠️ | Email server port | `587` |
| `SMTP_USER` | ⚠️ | Email username | `notifications@shiftgenie.com` |
| `SMTP_PASS` | ⚠️ | Email password | `xxx` |
| `REDIS_URL` | ⚠️ | Redis for rate limiting | `redis://localhost:6379` |
| `UPSTASH_REDIS_REST_URL` | ⚠️ | Upstash Redis URL | `https://xxx.upstash.io` |
| `UPSTASH_REDIS_REST_TOKEN` | ⚠️ | Upstash Redis token | `xxx` |

---

## 🗄️ Database Setup

### Local PostgreSQL

```bash
# Create database
createdb shiftgenie

# Run migrations
npx prisma migrate dev

# Seed with sample data
npx prisma db seed
```

### Using Docker

```bash
# Start PostgreSQL container
docker-compose up -d postgres

# Run migrations
npx prisma migrate dev
```

### Database Schema

See [prisma/schema.prisma](prisma/schema.prisma) for the complete schema definition.

Key entities:
- `User` - Nurses, managers, and administrators
- `Shift` - Individual shift records
- `TradeOffer` - Active trade listings
- `TradeRequest` - Trade proposals
- `ShiftCoin` - Virtual currency transactions
- `Unit` - Hospital departments/units
- `Competency` - Skill certifications

---

## 💻 Development Workflow

```bash
# Start development server with hot reload
npm run dev

# Run type checking
npm run type-check

# Run linter
npm run lint

# Run tests
npm run test

# Run E2E tests
npm run test:e2e

# Build for production
npm run build

# Start production server
npm start
```

### Git Workflow

```bash
# Create feature branch
git checkout -b feature/amazing-feature

# Make changes and commit
git add .
git commit -m "feat: add amazing feature"

# Push and create PR
git push origin feature/amazing-feature
```

---

## 📦 Deployment

### Vercel (Recommended)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/shiftgenie/shiftgenie)

1. Push code to GitHub
2. Import project in Vercel
3. Configure environment variables
4. Deploy!

### Database (Railway/Render/Supabase)

**Railway:**
```bash
# Create PostgreSQL instance on Railway
# Copy connection string to DATABASE_URL
```

**Supabase:**
```bash
# Create new project
# Get connection string from Settings > Database
# Use connection pooling for serverless
```

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed instructions.

---

## 📁 Project Structure

```
shiftgenie/
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Auth routes (login, register)
│   ├── (dashboard)/              # Protected dashboard routes
│   │   ├── shifts/               # Shift management
│   │   ├── trades/               # Trade marketplace
│   │   ├── profile/              # User profile
│   │   └── admin/                # Admin panel
│   ├── api/                      # API routes
│   │   ├── auth/                 # NextAuth endpoints
│   │   ├── shifts/               # Shift CRUD
│   │   ├── trades/               # Trade operations
│   │   └── notifications/        # Push notifications
│   ├── layout.tsx                # Root layout
│   └── page.tsx                  # Landing page
├── components/                   # React components
│   ├── ui/                       # shadcn/ui components
│   ├── shifts/                   # Shift-related components
│   ├── trades/                   # Trade-related components
│   └── layout/                   # Layout components
├── lib/                          # Utility functions
│   ├── prisma.ts                 # Database client
│   ├── auth.ts                   # Auth configuration
│   ├── validators/               # Zod schemas
│   └── utils/                    # Helper functions
├── hooks/                        # Custom React hooks
├── types/                        # TypeScript types
├── prisma/                       # Database schema
│   └── schema.prisma
├── public/                       # Static assets
│   ├── manifest.json             # PWA manifest
│   └── sw.js                     # Service worker
├── tests/                        # Test files
├── docs/                         # Documentation
└── scripts/                      # Utility scripts
```

---

## 📚 API Documentation

### Authentication

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/signin` | POST | User login |
| `/api/auth/signout` | POST | User logout |
| `/api/auth/session` | GET | Get current session |

### Shifts

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/shifts` | GET | List user's shifts |
| `/api/shifts` | POST | Create new shift |
| `/api/shifts/[id]` | GET | Get shift details |
| `/api/shifts/[id]` | PUT | Update shift |
| `/api/shifts/[id]` | DELETE | Delete shift |

### Trades

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/trades` | GET | List available trades |
| `/api/trades` | POST | Create trade offer |
| `/api/trades/[id]` | GET | Get trade details |
| `/api/trades/[id]/request` | POST | Request trade |
| `/api/trades/[id]/approve` | POST | Approve trade |
| `/api/trades/[id]/cancel` | POST | Cancel trade |

See [API Documentation](docs/API.md) for complete reference.

---

## 🔒 Security Features

- ✅ **Authentication** - NextAuth.js with secure session management
- ✅ **Authorization** - Role-based access control (RBAC)
- ✅ **Input Validation** - Zod schemas for all inputs
- ✅ **Rate Limiting** - Upstash Redis for API protection
- ✅ **CSRF Protection** - Built into NextAuth.js
- ✅ **Security Headers** - CSP, HSTS, X-Frame-Options
- ✅ **SQL Injection Prevention** - Prisma ORM parameterized queries
- ✅ **XSS Protection** - React's built-in escaping
- ✅ **No PHI Storage** - Compliant with HIPAA guidelines

See [SECURITY.md](SECURITY.md) for detailed security documentation.

---

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes (`git commit -m 'feat: add amazing feature'`)
4. **Push** to the branch (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

### Contribution Guidelines

- Follow the [Conventional Commits](https://conventionalcommits.org/) specification
- Write tests for new features
- Update documentation as needed
- Ensure all tests pass before submitting PR

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🆘 Troubleshooting

### Common Issues

**Database connection errors:**
```bash
# Verify DATABASE_URL format
postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public
```

**Prisma client errors:**
```bash
# Regenerate Prisma client
npx prisma generate
```

**Build failures:**
```bash
# Clear cache and rebuild
rm -rf .next
npm run build
```

**Type errors:**
```bash
# Run type check
npm run type-check
```

### Getting Help

- 📖 [Documentation](docs/)
- 🐛 [Issue Tracker](https://github.com/shiftgenie/shiftgenie/issues)
- 💬 [Discussions](https://github.com/shiftgenie/shiftgenie/discussions)

---

## 📸 Screenshots

| Dashboard | Trade Marketplace | Shift Details |
|-----------|-------------------|---------------|
| ![Dashboard](docs/images/dashboard.png) | ![Marketplace](docs/images/marketplace.png) | ![Details](docs/images/details.png) |

---

## 🙏 Acknowledgments

- [shadcn/ui](https://ui.shadcn.com/) for beautiful components
- [Next.js](https://nextjs.org/) team for the amazing framework
- [Prisma](https://www.prisma.io/) for the excellent ORM
- All contributors who made this project possible

---

<p align="center">
  Made with ❤️ for nursing teams everywhere
</p>

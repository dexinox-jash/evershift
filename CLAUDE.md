# CLAUDE.md — ShiftGenie 2.0 (EverShift)

> **Master rules file.** Any AI agent working on this project MUST read and follow ALL linked rule files below. Do NOT deviate from these conventions.

## Project Identity

- **Name**: ShiftGenie 2.0 — Shift-bartering platform for nursing teams
- **Stack**: Next.js 14 · TypeScript 5 · Prisma 5 · PostgreSQL · NextAuth.js · Tailwind CSS 3 · Zustand · Zod · TanStack Query
- **Package Manager**: npm
- **Node**: ≥18 · **Dev Server**: `npm run dev` · **Build**: `npm run build`

## Mandatory Rule Files

**BEFORE starting any work, read ALL rule files in `claude.rules/`.** Each file governs a specific domain. Violations are unacceptable.

| Rule File | Domain |
|-----------|--------|
| @claude.rules/database.md | Prisma schema, migrations, queries, seeding |
| @claude.rules/security.md | Auth, RBAC, validation, rate limiting, HIPAA |
| @claude.rules/design.md | Architecture-aware UI patterns, component standards |
| @claude.rules/design-system.md | Visual look & feel, accessibility, theming |
| @claude.rules/information-architecture.md | File structure, routing, state management |
| @claude.rules/backend.md | API routes, services, middleware, cron jobs |
| @claude.rules/frontend.md | React components, hooks, SSR/CSR patterns |
| @claude.rules/testing.md | Vitest, E2E, coverage requirements |
| @claude.rules/deployment.md | Vercel, CI/CD, environment variables |
| @claude.rules/performance.md | Caching, optimization, code splitting |
| @claude.rules/git.md | Commits, branches, PR workflow |
| @claude.rules/skills.md | Installed skills index & usage guide |
| @claude.rules/userflow.md | User journey maps, screen flows, interaction patterns |
| @claude.rules/dataflow.md | Data pipelines, API data flow, state transitions |
| @claude.rules/tree-structure.md | Project directory tree, module hierarchy |
| @claude.rules/sync-and-linking.md | Cross-file dependencies, import rules, linking conventions |

## Existing Documentation

- [README.md](README.md) — Setup & quick start
- [ARCHITECTURE.md](ARCHITECTURE.md) — System design & data flows
- [SECURITY.md](SECURITY.md) — Security policies & implementation
- [FEATURES.md](FEATURES.md) — Business rules & feature specs
- [DEPLOYMENT.md](DEPLOYMENT.md) — Deployment procedures

## Key Commands

```bash
npm run dev          # Start dev server
npm run build        # Production build
npm run lint         # ESLint
npm run test         # Vitest
npm run db:migrate   # Prisma migrations
npm run db:seed      # Seed database
npm run db:studio    # Prisma Studio
npm run type-check   # TypeScript check
```

## Skills Reference

All skills are in `.Skills/` — see `claude.rules/skills.md` for the full index.

## Code Review Graph

Structural knowledge graph in `.code-review-graph/graph.db`. Use for token-efficient code reviews. See `claude.rules/skills.md` for usage.

---

## Agents System (NEW)

EverShift now has a comprehensive multi-agent foundation in `.agents/` with 22 specialized agents for complex task orchestration.

### Quick Start

```bash
# Activate coordinator for any task
$agent-coordinator "<task-description>"

# Example workflows
$agent-coordinator workflow:feature-development "Implement shift approval notifications"
$agent-coordinator workflow:bug-fix "Debug: Push notifications not working"
$agent-coordinator workflow:security-audit "Review authentication flow"
```

### Agent Roster (22 Specialized Agents)

| Agent | Role | Invocation |
|-------|------|------------|
| Coordinator | Master orchestrator | `$agent-coordinator` |
| Architect | System design | `$agent-architect` |
| Researcher | Requirements analysis | `$agent-researcher` |
| Developer | Full-stack implementation | `$agent-developer` |
| Frontend | React/Next.js specialist | `$agent-frontend` |
| Backend | API/middleware specialist | `$agent-backend` |
| Database | Prisma/PostgreSQL expert | `$agent-database` |
| State | Zustand/React Query | `$agent-state` |
| API | API design/contracts | `$agent-api` |
| Real-time | WebSocket/SSE/push | `$agent-realtime` |
| Tester | Testing strategy | `$agent-tester` |
| Reviewer | Code quality | `$agent-reviewer` |
| Security | HIPAA/security | `$agent-security` |
| DevOps | Deployment/CI/CD | `$agent-devops` |
| Network | Rate limiting/CORS | `$agent-network` |
| Performance | Optimization | `$agent-performance` |
| Designer | UI/UX design | `$agent-designer` |
| UX Research | User research | `$agent-ux-research` |
| Debugger | Root cause analysis | `$agent-debugger` |
| Docs | Documentation | `$agent-docs` |
| Healthcare | Domain expert | `$agent-healthcare` |
| AI/ML | Smart matching | `$agent-ai-ml` |
| Mobile | PWA/mobile | `$agent-mobile` |
| Analytics | Metrics/dashboards | `$agent-analytics` |

### Documentation

- [`.agents/AGENTS.md`](.agents/AGENTS.md) — Master coordination protocol
- [`.agents/config.toml`](.agents/config.toml) — Swarm configuration
- [`.agents/workflows/*.md`](.agents/workflows/) — Collaboration workflows
- [`.agents/agents/*.yaml`](.agents/agents/) — Agent definitions
- [`.agents/skills/*/SKILL.md`](.agents/skills/) — Deep skill definitions

### Workflows Available

1. **feature-development.md** — Complete feature pipeline
2. **bug-fix.md** — Systematic debugging
3. **security-audit.md** — HIPAA-aware security review
4. **database-migration.md** — Safe schema evolution
5. **ui-redesign.md** — Design system updates

### When to Use Agents

Use the agents system when:
- Task spans multiple files/modules
- Multiple domain experts needed
- Complex coordination required
- Quality gates must be enforced
- Following predefined workflow

Use direct work when:
- Single file change
- Well-defined scope
- Simple bug fix
- Documentation update

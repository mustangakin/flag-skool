# CLAUDE.md — Flag School

## Project Overview

Flag School is a course platform for African creators. Students browse courses, pay via Paystack, and watch video lessons. Built as a single-tenant MVP first (Mustang's Flag Skool content), then opening to other creators.

**Parent company:** Flagwares (Flag School is a product alongside Flag Tech)

## Tech Stack

- **Framework:** Next.js 16 (App Router, Server Components, Server Actions)
- **Language:** TypeScript (strict mode)
- **Database:** Supabase PostgreSQL
- **ORM:** Prisma
- **Auth:** Supabase Auth (email + password, Google OAuth)
- **Storage:** Supabase Storage (videos, thumbnails, resources)
- **Payments:** Paystack (NGN — cards, bank transfer, USSD)
- **Styling:** Tailwind CSS v4 with semantic tokens (see DESIGN.md)
- **Validation:** Zod
- **Deployment:** Vercel

## Commands

```bash
npm run dev          # Start dev server
npm run build        # Production build
npm run lint         # ESLint + Next.js lint
npm run typecheck    # tsc --noEmit
npm test             # Vitest unit/integration tests
npx prisma migrate dev   # Run migrations
npx prisma generate      # Generate Prisma client
npx prisma studio        # Database GUI
```

## Architecture Rules

1. **Server Components by default.** Only use `"use client"` for interactive elements: video player, forms, payment button, drag-and-drop.
2. **Server Actions for mutations.** No REST API routes except the Paystack webhook handler.
3. **Zod validation on both sides.** Shared schemas in `src/lib/validations/` — validate in the form AND in the Server Action.
4. **Signed URLs for paid content.** Never expose direct Supabase Storage URLs for video files. Always generate time-limited signed URLs server-side.
5. **Paystack webhook is the source of truth.** Never trust client-side payment callbacks. Enrollment records are created only when the webhook confirms payment.
6. **Prices in kobo (integer).** Store all monetary values as integers in kobo (₦1 = 100 kobo). Convert for display only.
7. **Row Level Security (RLS) on all tables.** Supabase RLS policies are the last line of defense. Even if app-level checks fail, RLS blocks unauthorized access.

## File Structure Conventions

- `src/app/(public)/` — No auth required (landing, catalog, course detail)
- `src/app/(dashboard)/` — Student-facing, auth required
- `src/app/(admin)/` — Creator/admin panel, role check required
- `src/actions/` — Server Actions grouped by domain
- `src/components/ui/` — Reusable UI primitives
- `src/components/[domain]/` — Domain-specific components
- `src/lib/` — Utilities, clients, validators
- `src/hooks/` — Client-side React hooks
- `src/types/` — TypeScript type definitions
- `src/server/` — server-only domain code that takes an explicit `Principal` instead of reading cookies/headers: `principal.ts`, `services/` (post/comment writes), `agent/` (Co-Host harness: queue, tools, policy, knowledge). Every file imports `server-only`.

## Key Files

| File | Purpose |
|------|---------|
| `middleware.ts` | Auth + role checking at the edge |
| `src/app/api/webhooks/paystack/route.ts` | Paystack payment webhook |
| `src/lib/supabase/server.ts` | Server-side Supabase client |
| `src/lib/supabase/admin.ts` | Service role client (webhooks only) |
| `src/lib/paystack.ts` | Paystack API helpers |
| `src/lib/prisma.ts` | Prisma client singleton |
| `prisma/schema.prisma` | Database schema |
| `src/server/principal.ts` | Who is acting, for web, agent and MCP front doors |
| `src/server/agent/` | Co-Host AI assistant harness (see `docs/cohost.md`) |

## ECC Skills (from Everything Claude Code repo)

When working on Flag School, activate these skills from the ECC repo:

### Core Build Skills
| Skill | Use When |
|-------|----------|
| `react-patterns` | Writing any React component |
| `frontend-patterns` | State management, data fetching, forms |
| `backend-patterns` | Server Actions, API routes, service layer |
| `nextjs-turbopack` | Next.js dev, build, and bundling |
| `prisma-patterns` | Database queries, schema design, migrations |
| `postgres-patterns` | Raw SQL, indexes, RLS policies |
| `api-design` | Webhook handler, any API routes |
| `coding-standards` | Naming, readability, code quality |
| `tdd-workflow` | All feature implementation |

### Quality & Security Skills
| Skill | Use When |
|-------|----------|
| `security-review` | Auth, payments, user input, API endpoints |
| `e2e-testing` | Critical flows: payment, enrollment, video |
| `design-system` | UI consistency, token design |
| `seo` | Landing page, course pages, meta tags |
| `deployment-patterns` | Vercel config, CI/CD, env management |
| `database-migrations` | Schema changes, safe migration patterns |

### Growth Skills (Phase 2+)
| Skill | Use When |
|-------|----------|
| `content-engine` | Marketing content for Flag School launch |
| `seo` | Optimizing for "online courses Nigeria" |
| `market-research` | Competitive analysis for African ed-tech |

## ECC Agents to Use

| Agent | When |
|-------|------|
| `architect` | System design decisions, new feature planning |
| `planner` | Breaking features into implementation steps |
| `tdd-guide` | Driving Red-Green-Refactor for each slice |
| `code-reviewer` | After implementing each slice |
| `security-reviewer` | Payment flow, auth, any user input handling |
| `database-reviewer` | Schema design, query optimization, RLS |
| `react-build-resolver` | Fixing React/Next.js build errors |
| `performance-optimizer` | Video loading, page speed, bundle size |

## ECC Commands to Use

| Command | When |
|---------|------|
| `/orch-build-mvp flag-school-SDD.md` | Kick off the full build from the SDD |
| `/feature-dev` | Adding individual features after MVP |
| `/plan` | Planning any non-trivial feature |
| `/code-review` | After each vertical slice |
| `/build-fix` | When build breaks |
| `/security-scan` | Before deployment |
| `/test-coverage` | Verify test coverage meets 80% |

## Testing Strategy

- **Unit tests (Vitest):** Validation schemas, utility functions, Paystack helpers
- **Integration tests:** Server Actions with mocked Supabase/Paystack
- **E2E tests (Playwright):** Payment flow, enrollment, video playback, admin CRUD
- **Security tests:** Webhook signature verification, RLS policy enforcement, auth bypass attempts

## Design System

All UI follows [`DESIGN.md`](./DESIGN.md) (tokens, type scale, primitives, icon rule, ship checklist). Use the semantic utilities and `src/components/ui` primitives; `src/lib/__tests__/design-guard.test.ts` fails the suite on off-system styling. Dev-only live reference: `/dashboard/design`.

## Design Document

See `flag-school-SDD.md` for the full System Design Document including data model, flows, and vertical slice build order.

## Non-Goals (MVP)

- Community chat
- Multi-creator self-serve onboarding
- Subscription billing
- Mobile app
- Certificates / quizzes
- Email notifications

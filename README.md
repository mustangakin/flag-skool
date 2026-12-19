# Flag Skool

**The online school and paid community platform, built for Africa.**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ecf8e?logo=supabase)](https://supabase.com/)
[![Paystack](https://img.shields.io/badge/Paystack-NGN-00c3f7)](https://paystack.com/)
[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?logo=vercel)](https://vercel.com/)

Flag Skool is a [Skool](https://skool.com)-style community and course platform purpose-built for African creators. Run a paid community, sell courses, host live events, and get paid in naira via Paystack — all in one place. It replaces the patchwork of WhatsApp groups, Google Drive links, and bank-transfer screenshots.

<!-- Screenshots — replace these with actual images when available:
![Landing page](docs/screenshots/landing.png)
![Community feed](docs/screenshots/feed.png)
![Classroom](docs/screenshots/classroom.png)
-->

---

## Features

### Community
- Discussion feed with posts, comments, likes, and polls
- Post categories with emoji labels and admin-only posting
- Pinned posts and pinned comments
- Points and levels gamification system (1 point per like received)
- Leaderboards (7-day, 30-day, all-time)
- Member directory with online status
- Community rules, about page with rich content, and media gallery

### Classroom
- Courses with modules and lessons (video + rich text + downloadable resources)
- Multiple access models: open, level-gated, paid, time-unlocked, or private
- Video playback with progress tracking
- Lesson transcripts

### Payments
- Paystack integration (cards, bank transfer, USSD) in Nigerian naira
- Membership billing (free, subscription, one-time, freemium, tiered pricing)
- Platform fee split with community owners
- Payout disbursement system to community owner bank accounts
- All prices stored in kobo (integer) for precision
- Webhook-driven enrollment — never trusts client-side callbacks

### Chat
- 1:1 direct messaging between members
- Level-gated (configurable minimum level to unlock chat)

### Calendar
- Community events with timezone-correct month grid
- Event creation with cover images, location/link, and date/time
- Feed banner for upcoming events

### Profiles
- Custom handles (`/u/[handle]`)
- Activity heatmap
- Follow/follower system
- Social links, bio, and location

### Co-Host (AI Assistant)
- Per-community AI assistant powered by Claude
- RAG over community content (lessons, posts, events, about page)
- `@cohost` mentions in posts and comments
- Answers with citations to source content
- Configurable: teaching rules, visibility, level gating, monthly caps
- Creator-customizable personality and instructions

### Platform Console (Super Admin)
- Community moderation (flag, remove, restore)
- Payout management and disbursement
- Append-only audit log
- DAU/WAU/MAU analytics via activity tracking
- Community billing and subscription management

### Discover
- Community marketplace with category filtering and search
- Discovery listing opt-in per community

### Other
- Light and dark theme with system preference detection
- Notification system (likes, comments, replies, mentions, AI answers)
- Settings hub (profile, account, theme, payment history, notifications)
- SEO: OpenGraph images, JSON-LD structured data, sitemap, robots.txt
- Responsive mobile layout with bottom tab bar

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | [Next.js 16](https://nextjs.org/) (App Router, Server Components, Server Actions) |
| Language | [TypeScript](https://www.typescriptlang.org/) (strict mode) |
| UI | [Tailwind CSS v4](https://tailwindcss.com/) with semantic design tokens |
| Database | [Supabase](https://supabase.com/) PostgreSQL |
| ORM | [Prisma](https://www.prisma.io/) |
| Auth | [Supabase Auth](https://supabase.com/auth) (email/password, Google OAuth) |
| Storage | [Supabase Storage](https://supabase.com/storage) (videos, thumbnails, resources) |
| Payments | [Paystack](https://paystack.com/) (NGN — cards, bank transfer, USSD) |
| AI | [Claude](https://anthropic.com/) (Co-Host assistant with RAG) |
| Validation | [Zod](https://zod.dev/) |
| Testing | [Vitest](https://vitest.dev/) |
| Deployment | [Vercel](https://vercel.com/) |

---

## Getting Started

### Prerequisites

- Node.js 20+
- A [Supabase](https://supabase.com/) project (Postgres database, Auth, Storage)
- A [Paystack](https://paystack.com/) account (for payment processing)

### Setup

```bash
# Clone the repository
git clone git@github.com:mustangakin/flag-skool.git
cd flag-skool

# Install dependencies
npm install

# Copy the example environment file and fill in your keys
cp .env.local.example .env.local
```

### Environment Variables

Fill in `.env.local` with:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Supabase PostgreSQL connection string |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-side only) |
| `PAYSTACK_SECRET_KEY` | Paystack secret key |
| `NEXT_PUBLIC_APP_URL` | Your app's public URL (e.g. `http://localhost:3000`) |
| `RESEND_API_KEY` | Resend API key (for transactional email) |

### Database

```bash
# Generate the Prisma client
npx prisma generate

# Run database migrations
npx prisma migrate dev

# (Optional) Seed the database
npx prisma db seed

# Browse the database with Prisma Studio
npx prisma studio
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Project Structure

```
src/
├── app/
│   ├── (public)/          # No auth required (course catalog, landing)
│   ├── (auth)/            # Login, signup, forgot/reset password
│   ├── (dashboard)/       # Student dashboard (auth required)
│   ├── (admin)/           # Creator/admin panel (role check)
│   ├── (profile)/         # Public user profiles (/u/[handle])
│   ├── [communitySlug]/   # Community pages (feed, classroom, chat, etc.)
│   ├── platform/          # Super-admin console
│   ├── settings/          # User settings hub
│   ├── discover/          # Community marketplace
│   ├── create/            # Create a new community
│   └── api/               # API routes (Paystack webhook, etc.)
├── actions/               # Server Actions grouped by domain
├── components/
│   ├── ui/                # Reusable UI primitives (Button, Modal, Badge, etc.)
│   └── [domain]/          # Domain-specific components
├── hooks/                 # Client-side React hooks
├── lib/                   # Utilities, clients, validators
│   ├── supabase/          # Supabase client helpers (server, admin, middleware)
│   ├── validations/       # Zod schemas
│   ├── agent/             # Co-Host AI logic (RAG, retrieval, runner)
│   └── __tests__/         # Shared test utilities and design guard
└── types/                 # TypeScript type definitions

prisma/
├── schema.prisma          # Database schema
├── migrations/            # Migration history
└── seed.ts                # Database seeder
```

---

## Design System

Flag Skool has a custom design system documented in [`DESIGN.md`](./DESIGN.md). Key principles:

- **Warm, not grey** — neutrals carry hue 60-75, never raw Tailwind palette colors
- **One red, for the next action** — accent color reserved for primary buttons and progress
- **Rows, not card walls** — lists use `divide-y` rows; cards are only for things you pick between
- **Numbers are typography** — stats use a display face with `tabular-nums`

Run `npm run dev` and visit `/dashboard/design` to see every token and primitive in both light and dark themes.

The design system is enforced by `src/lib/__tests__/design-guard.test.ts`, which fails on raw palette classes, gradients, `uppercase`, or off-system colors.

---

## Scripts

```bash
npm run dev          # Start dev server (Turbopack)
npm run build        # Production build
npm run start        # Start production server
npm run lint         # ESLint
npm run typecheck    # TypeScript type checking
npm test             # Run Vitest test suite
npm run test:watch   # Run tests in watch mode
```

---

## Architecture Notes

- **Server Components by default.** `"use client"` only for interactive elements (video player, forms, payment buttons, drag-and-drop).
- **Server Actions for mutations.** No REST API routes except the Paystack webhook handler.
- **Zod validation on both sides.** Shared schemas validate in the form and in the Server Action.
- **Signed URLs for paid content.** Video files are never exposed via direct storage URLs.
- **Paystack webhook is the source of truth.** Enrollment records are created only when the webhook confirms payment.
- **Prices in kobo.** All monetary values are stored as integers (₦1 = 100 kobo).
- **Row Level Security (RLS) on all tables.** Supabase RLS policies are the last line of defense.

---

## Contributing

1. Create a feature branch from `main`
2. Make your changes
3. Run `npm run typecheck && npm run lint && npm test` to verify
4. Open a pull request

---

## License

This project is proprietary. All rights reserved.

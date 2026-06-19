# Flag School — System Design Document (SDD) v0.1

## 1. Overview

**Flag School** is a course platform for African creators — think Teachable built for Naira payments. Creators upload video courses; students pay via Paystack and watch them. Phase 1 is a single-tenant platform hosting Mustang's own Flag Skool cohort content. Phase 2 opens to other creators.

### Problem

Skool.com (S-K-O-O-L) combines courses + community + chat for educators, but it's inaccessible in Nigeria (requires VPN, no local payment methods). Nigerian course creators currently duct-tape together external payment links + Google Drive + WhatsApp groups. There's no unified platform that handles course hosting + payments natively for Africa.

### Solution

A Next.js App Router application backed by Supabase (auth, database, storage) and Paystack (payments). Students browse courses, pay, and watch video lessons. Creators manage content via an admin panel.

### Locked Decisions

- **Framework:** Next.js 15 (App Router, Server Components, Server Actions)
- **Database & Auth:** Supabase (PostgreSQL + Auth + Storage)
- **Payments:** Paystack (Nigerian cards, bank transfers, USSD)
- **Styling:** Tailwind CSS
- **Deployment:** Vercel
- **ORM:** Prisma (with Supabase PostgreSQL)
- **Validation:** Zod
- **Language:** TypeScript

---

## 2. Architecture

### 2.1 High-Level Diagram

```
┌─────────────────────────────────────────────────┐
│                   Vercel (Edge)                 │
│  ┌───────────────────────────────────────────┐  │
│  │         Next.js App Router                │  │
│  │  ┌─────────┐  ┌──────────┐  ┌─────────┐  │  │
│  │  │ Public  │  │ Student  │  │  Admin  │  │  │
│  │  │ Pages   │  │ Dashboard│  │  Panel  │  │  │
│  │  └─────────┘  └──────────┘  └─────────┘  │  │
│  │         │           │            │        │  │
│  │  ┌──────────────────────────────────────┐ │  │
│  │  │     API Routes / Server Actions      │ │  │
│  │  └──────────────────────────────────────┘ │  │
│  └───────────────────────────────────────────┘  │
└──────────┬──────────────┬───────────────────────┘
           │              │
    ┌──────▼──────┐  ┌────▼─────┐
    │  Supabase   │  │ Paystack │
    │  ─ Auth     │  │  API     │
    │  ─ Postgres │  │          │
    │  ─ Storage  │  └──────────┘
    └─────────────┘
```

### 2.2 Key Architectural Decisions

1. **Server Components by default** — pages that don't need interactivity render on the server. Client components only for video player, forms, and interactive UI.
2. **Server Actions for mutations** — enroll, create course, update lesson. No dedicated REST API layer needed for Phase 1.
3. **Supabase Auth with Next.js middleware** — session checked at the edge; redirect unauthenticated users.
4. **Signed URLs for video content** — Supabase Storage generates time-limited signed URLs for paid content. No direct public access to video files.
5. **Paystack webhooks for payment verification** — never trust client-side payment confirmation. Webhook handler verifies and creates enrollment records server-side.
6. **Row Level Security (RLS)** — Supabase RLS policies ensure students only access courses they've paid for. Admin role bypasses for content management.

---

## 3. Data Model

### 3.1 Entity Relationship

```
User (Supabase Auth)
  │
  ├── Profile (1:1)
  │     ├── id (references auth.users)
  │     ├── full_name
  │     ├── avatar_url
  │     ├── role: enum(student, creator, admin)
  │     └── created_at, updated_at
  │
  ├── Course (1:N as creator)
  │     ├── id
  │     ├── creator_id (references Profile)
  │     ├── title
  │     ├── slug (unique)
  │     ├── description (text)
  │     ├── thumbnail_url
  │     ├── price_ngn (integer, kobo)
  │     ├── status: enum(draft, published, archived)
  │     ├── category
  │     └── created_at, updated_at
  │
  ├── Module (1:N per Course)
  │     ├── id
  │     ├── course_id
  │     ├── title
  │     ├── sort_order (integer)
  │     └── created_at
  │
  ├── Lesson (1:N per Module)
  │     ├── id
  │     ├── module_id
  │     ├── title
  │     ├── description
  │     ├── video_storage_path (Supabase Storage key)
  │     ├── duration_seconds (integer)
  │     ├── sort_order (integer)
  │     ├── is_preview (boolean, free preview lessons)
  │     └── created_at, updated_at
  │
  ├── Resource (1:N per Lesson)
  │     ├── id
  │     ├── lesson_id
  │     ├── title
  │     ├── file_storage_path
  │     ├── file_type
  │     └── created_at
  │
  ├── Enrollment (N:M User ↔ Course)
  │     ├── id
  │     ├── user_id
  │     ├── course_id
  │     ├── payment_id (references Payment)
  │     ├── status: enum(active, expired, refunded)
  │     ├── enrolled_at
  │     └── expires_at (nullable, for time-limited access)
  │
  ├── Payment
  │     ├── id
  │     ├── user_id
  │     ├── course_id
  │     ├── amount_kobo (integer)
  │     ├── currency (default NGN)
  │     ├── paystack_reference (unique)
  │     ├── paystack_status: enum(pending, success, failed)
  │     ├── channel (card, bank_transfer, ussd)
  │     └── paid_at, created_at
  │
  └── LessonProgress (tracking)
        ├── id
        ├── user_id
        ├── lesson_id
        ├── progress_seconds (integer)
        ├── completed (boolean)
        └── updated_at
```

### 3.2 Indexes

```sql
-- Performance-critical indexes
CREATE INDEX idx_courses_status ON courses (status) WHERE status = 'published';
CREATE INDEX idx_courses_creator ON courses (creator_id);
CREATE INDEX idx_courses_slug ON courses (slug);  -- unique already creates this
CREATE INDEX idx_enrollments_user ON enrollments (user_id, status);
CREATE INDEX idx_enrollments_course ON enrollments (course_id);
CREATE INDEX idx_payments_reference ON payments (paystack_reference);
CREATE INDEX idx_lessons_module_order ON lessons (module_id, sort_order);
CREATE INDEX idx_modules_course_order ON modules (course_id, sort_order);
CREATE INDEX idx_lesson_progress_user ON lesson_progress (user_id, lesson_id);
```

### 3.3 Row Level Security (RLS)

```sql
-- Profiles: users can read all, update only their own
CREATE POLICY profiles_read ON profiles FOR SELECT USING (true);
CREATE POLICY profiles_update ON profiles FOR UPDATE USING (auth.uid() = id);

-- Courses: anyone can read published, creators can CRUD their own
CREATE POLICY courses_read ON courses FOR SELECT
  USING (status = 'published' OR creator_id = auth.uid());
CREATE POLICY courses_write ON courses FOR ALL
  USING (creator_id = auth.uid());

-- Lessons: enrolled users + preview lessons
CREATE POLICY lessons_read ON lessons FOR SELECT USING (
  EXISTS (SELECT 1 FROM modules m
    JOIN courses c ON c.id = m.course_id
    JOIN enrollments e ON e.course_id = c.id
    WHERE m.id = lessons.module_id
      AND e.user_id = auth.uid()
      AND e.status = 'active')
  OR is_preview = true
  OR EXISTS (SELECT 1 FROM modules m
    JOIN courses c ON c.id = m.course_id
    WHERE m.id = lessons.module_id
      AND c.creator_id = auth.uid())
);

-- Enrollments: users see only their own
CREATE POLICY enrollments_read ON enrollments FOR SELECT
  USING (user_id = auth.uid());
```

---

## 4. Application Structure

```
flag-school/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── app/
│   │   ├── (public)/                    # Public routes (no auth required)
│   │   │   ├── page.tsx                 # Landing page
│   │   │   ├── courses/
│   │   │   │   ├── page.tsx             # Course catalog
│   │   │   │   └── [slug]/
│   │   │   │       └── page.tsx         # Course detail + purchase CTA
│   │   │   └── layout.tsx
│   │   ├── (auth)/                      # Auth pages
│   │   │   ├── login/page.tsx
│   │   │   ├── signup/page.tsx
│   │   │   └── layout.tsx
│   │   ├── (dashboard)/                 # Student dashboard (auth required)
│   │   │   ├── dashboard/
│   │   │   │   └── page.tsx             # My courses overview
│   │   │   ├── learn/
│   │   │   │   └── [courseSlug]/
│   │   │   │       └── [lessonId]/
│   │   │   │           └── page.tsx     # Video player + resources
│   │   │   └── layout.tsx               # Dashboard shell with sidebar
│   │   ├── (admin)/                     # Creator/admin panel (auth + role required)
│   │   │   ├── admin/
│   │   │   │   ├── page.tsx             # Admin overview
│   │   │   │   ├── courses/
│   │   │   │   │   ├── page.tsx         # Manage courses list
│   │   │   │   │   ├── new/page.tsx     # Create course
│   │   │   │   │   └── [id]/
│   │   │   │   │       ├── page.tsx     # Edit course
│   │   │   │   │       └── lessons/
│   │   │   │   │           └── page.tsx # Manage lessons
│   │   │   │   └── layout.tsx
│   │   │   ├── students/
│   │   │   │   └── page.tsx             # View enrollments
│   │   │   └── revenue/
│   │   │       └── page.tsx             # Payment analytics
│   │   ├── api/
│   │   │   └── webhooks/
│   │   │       └── paystack/
│   │   │           └── route.ts         # Paystack webhook handler
│   │   ├── layout.tsx                   # Root layout
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/                          # Reusable UI primitives
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── input.tsx
│   │   │   ├── badge.tsx
│   │   │   └── modal.tsx
│   │   ├── course/
│   │   │   ├── course-card.tsx
│   │   │   ├── course-curriculum.tsx
│   │   │   ├── lesson-list.tsx
│   │   │   └── video-player.tsx         # Client component
│   │   ├── payment/
│   │   │   └── paystack-button.tsx      # Client component
│   │   ├── layout/
│   │   │   ├── navbar.tsx
│   │   │   ├── footer.tsx
│   │   │   ├── sidebar.tsx
│   │   │   └── dashboard-shell.tsx
│   │   └── auth/
│   │       ├── login-form.tsx
│   │       └── signup-form.tsx
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts                # Browser client
│   │   │   ├── server.ts                # Server client (cookies)
│   │   │   └── admin.ts                 # Service role client (webhooks)
│   │   ├── paystack.ts                  # Paystack API helpers
│   │   ├── prisma.ts                    # Prisma client singleton
│   │   ├── validations/
│   │   │   ├── course.ts                # Zod schemas
│   │   │   ├── payment.ts
│   │   │   └── auth.ts
│   │   └── utils.ts                     # Shared utilities
│   ├── actions/
│   │   ├── courses.ts                   # Server actions for courses
│   │   ├── enrollments.ts               # Enroll after payment
│   │   ├── lessons.ts                   # CRUD lessons
│   │   ├── payments.ts                  # Initialize Paystack transaction
│   │   └── progress.ts                  # Track lesson progress
│   ├── hooks/
│   │   ├── use-video-progress.ts
│   │   └── use-paystack.ts
│   └── types/
│       ├── course.ts
│       ├── payment.ts
│       └── database.ts
├── public/
│   ├── images/
│   └── favicon.ico
├── middleware.ts                         # Auth middleware (edge)
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── package.json
├── .env.local.example
└── CLAUDE.md
```

---

## 5. Core Flows

### 5.1 Payment & Enrollment Flow

```
Student clicks "Enroll" on course page
  │
  ▼
Server Action: initializePayment()
  ├── Validate user is authenticated
  ├── Check not already enrolled
  ├── Create Payment record (status: pending)
  ├── Call Paystack API: POST /transaction/initialize
  │   ├── amount: course.price_ngn (in kobo)
  │   ├── email: user.email
  │   ├── reference: payment.id
  │   ├── callback_url: /courses/[slug]?payment=success
  │   └── metadata: { course_id, user_id }
  └── Return authorization_url to client
  │
  ▼
Client redirects to Paystack checkout
  │
  ▼
Student completes payment on Paystack
  │
  ▼
Paystack sends webhook: POST /api/webhooks/paystack
  ├── Verify signature (HMAC SHA-512)
  ├── Check event === "charge.success"
  ├── Find Payment by reference
  ├── Update Payment (status: success, channel, paid_at)
  ├── Create Enrollment (status: active)
  └── Return 200
  │
  ▼
Student redirected to callback_url
  ├── Page checks enrollment status
  └── Shows "Start Learning" button
```

### 5.2 Video Playback Flow

```
Student navigates to /learn/[courseSlug]/[lessonId]
  │
  ▼
Server Component: Check enrollment
  ├── No enrollment + not preview → redirect to course page
  ├── Has enrollment OR is_preview → continue
  │
  ▼
Server Action: getSignedVideoUrl(lessonId)
  ├── Generate Supabase signed URL (expires: 2 hours)
  └── Return URL to VideoPlayer client component
  │
  ▼
VideoPlayer (client component)
  ├── Renders HTML5 <video> with signed URL
  ├── Tracks progress via onTimeUpdate
  ├── Debounced save progress every 30s via Server Action
  └── Mark lesson complete at 90% watched
```

### 5.3 Admin: Create Course Flow

```
Creator navigates to /admin/courses/new
  │
  ▼
CourseForm (client component)
  ├── Title, description, price, category, thumbnail
  ├── Zod validation on client
  │
  ▼
Server Action: createCourse(formData)
  ├── Server-side Zod validation
  ├── Upload thumbnail to Supabase Storage
  ├── Create Course record (status: draft)
  └── Redirect to /admin/courses/[id]/lessons
  │
  ▼
LessonManager page
  ├── Create modules (sections/chapters)
  ├── Add lessons to modules (title, video upload, resources)
  ├── Drag-to-reorder (client-side, save order via Server Action)
  │
  ▼
Creator clicks "Publish"
  ├── Validate: at least 1 module with 1 lesson with video
  ├── Update Course status → published
  └── Course appears in catalog
```

---

## 6. API & Webhook Design

### 6.1 Paystack Webhook Handler

```typescript
// src/app/api/webhooks/paystack/route.ts
import crypto from "crypto";

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  // Verify webhook signature
  const hash = crypto
    .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY!)
    .update(body)
    .digest("hex");

  if (hash !== signature) {
    return new Response("Invalid signature", { status: 401 });
  }

  const event = JSON.parse(body);

  if (event.event === "charge.success") {
    const { reference, amount, channel } = event.data;
    // Update payment, create enrollment
    // ... (idempotent — check if already processed)
  }

  return new Response("OK", { status: 200 });
}
```

### 6.2 Server Actions (key signatures)

```typescript
// Courses
createCourse(data: CreateCourseInput): Promise<Course>
updateCourse(id: string, data: UpdateCourseInput): Promise<Course>
publishCourse(id: string): Promise<Course>
deleteCourse(id: string): Promise<void>

// Lessons
createLesson(moduleId: string, data: CreateLessonInput): Promise<Lesson>
updateLesson(id: string, data: UpdateLessonInput): Promise<Lesson>
reorderLessons(moduleId: string, order: string[]): Promise<void>
getSignedVideoUrl(lessonId: string): Promise<string>

// Payments
initializePayment(courseId: string): Promise<{ authorization_url: string }>
verifyPayment(reference: string): Promise<Payment>

// Progress
updateProgress(lessonId: string, seconds: number): Promise<void>
markComplete(lessonId: string): Promise<void>
getCourseProgress(courseId: string): Promise<ProgressSummary>

// Enrollments
getMyEnrollments(): Promise<EnrollmentWithCourse[]>
checkEnrollment(courseId: string): Promise<boolean>
```

---

## 7. Auth & Middleware

```typescript
// middleware.ts
import { createMiddlewareClient } from "@supabase/auth-helpers-nextjs";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const protectedPaths = ["/dashboard", "/learn", "/admin"];
const adminPaths = ["/admin"];

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const supabase = createMiddlewareClient({ req, res });
  const { data: { session } } = await supabase.auth.getSession();

  const path = req.nextUrl.pathname;

  // Redirect unauthenticated users
  if (protectedPaths.some(p => path.startsWith(p)) && !session) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // Admin role check
  if (adminPaths.some(p => path.startsWith(p))) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", session?.user.id)
      .single();

    if (profile?.role !== "admin" && profile?.role !== "creator") {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
  }

  return res;
}

export const config = {
  matcher: ["/dashboard/:path*", "/learn/:path*", "/admin/:path*"],
};
```

---

## 8. Environment Variables

```bash
# .env.local.example

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # Server-side only, never exposed

# Paystack
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_test_...
PAYSTACK_SECRET_KEY=sk_test_...     # Server-side only

# Database (Supabase PostgreSQL via Prisma)
DATABASE_URL=postgresql://postgres:...@db.xxx.supabase.co:5432/postgres

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## 9. Non-Goals (Phase 1)

These are explicitly OUT of scope for the MVP:

- Community chat / messaging
- Multi-tenant creator onboarding (self-serve signup for creators)
- Subscription/recurring billing (one-time payments only)
- Mobile app
- Certificates / quizzes
- Live classes / webinars
- Email notifications (can add in Phase 2 with Resend)
- Analytics beyond basic revenue + enrollment counts
- i18n / multi-language support

---

## 10. Phase 2 Roadmap (Post-MVP)

1. **Email notifications** — Resend for welcome, enrollment confirmation, new lesson alerts
2. **Multi-creator onboarding** — Self-serve creator signup, profile pages, payout tracking
3. **Revenue share** — Creator payouts via Paystack Transfers API
4. **Community** — Lightweight discussion board per course (not real-time chat)
5. **Certificates** — Auto-generated PDF certificates on course completion
6. **Analytics dashboard** — Detailed engagement metrics, completion rates, revenue breakdown
7. **SEO optimization** — Dynamic OG images, structured data for courses
8. **Mobile PWA** — Progressive Web App for offline lesson access

---

## 11. Vertical Slices (Build Order)

These are the thin end-to-end slices for implementation, ordered by dependency:

| # | Slice | What's Delivered |
|---|-------|-----------------|
| 1 | **Project scaffold + auth** | Next.js app, Supabase auth, Prisma schema, login/signup, middleware, profile creation |
| 2 | **Course CRUD (admin)** | Admin panel: create/edit/publish courses, modules, lessons with video upload |
| 3 | **Course catalog (public)** | Landing page, course listing, course detail page with curriculum preview |
| 4 | **Paystack payment** | Payment initialization, Paystack checkout redirect, webhook handler, enrollment creation |
| 5 | **Video player + progress** | Authenticated lesson page, signed URL video playback, progress tracking, completion |
| 6 | **Student dashboard** | My courses, continue learning, course progress overview |
| 7 | **Admin analytics** | Revenue summary, enrollment counts, basic metrics |
| 8 | **Polish + deploy** | SEO meta tags, responsive design audit, error boundaries, production Vercel deployment |

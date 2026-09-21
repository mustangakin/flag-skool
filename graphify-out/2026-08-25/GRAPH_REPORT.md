# Graph Report - .  (2026-06-22)

## Corpus Check
- Corpus is ~21,030 words - fits in a single context window. You may not need a graph.

## Summary
- 406 nodes · 678 edges · 30 communities (23 shown, 7 thin omitted)
- Extraction: 97% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.84)
- Token cost: 89,287 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Project Docs & ECC Context|Project Docs & ECC Context]]
- [[_COMMUNITY_Enrollment & Payment Actions|Enrollment & Payment Actions]]
- [[_COMMUNITY_Course Management Actions|Course Management Actions]]
- [[_COMMUNITY_Auth Flow & Layout|Auth Flow & Layout]]
- [[_COMMUNITY_Curriculum & Paystack UI|Curriculum & Paystack UI]]
- [[_COMMUNITY_Revenue Analytics|Revenue Analytics]]
- [[_COMMUNITY_Lesson Management Actions|Lesson Management Actions]]
- [[_COMMUNITY_Runtime Dependencies|Runtime Dependencies]]
- [[_COMMUNITY_Dev Dependencies & Tooling|Dev Dependencies & Tooling]]
- [[_COMMUNITY_TypeScript Config|TypeScript Config]]
- [[_COMMUNITY_Paystack API Client|Paystack API Client]]
- [[_COMMUNITY_Root Layout & Fonts|Root Layout & Fonts]]
- [[_COMMUNITY_AuthAdmin Middleware|Auth/Admin Middleware]]
- [[_COMMUNITY_Database Seed Script|Database Seed Script]]
- [[_COMMUNITY_Landing Page|Landing Page]]
- [[_COMMUNITY_Auth Layout Shell|Auth Layout Shell]]
- [[_COMMUNITY_Roadmap Non-Goals|Roadmap Non-Goals]]
- [[_COMMUNITY_Server Actions Decision|Server Actions Decision]]
- [[_COMMUNITY_Server Components Decision|Server Components Decision]]
- [[_COMMUNITY_ESLint Config|ESLint Config]]
- [[_COMMUNITY_Next.js Config|Next.js Config]]
- [[_COMMUNITY_PostCSS Config|PostCSS Config]]

## God Nodes (most connected - your core abstractions)
1. `createClient()` - 37 edges
2. `compilerOptions` - 16 edges
3. `Flag School` - 13 edges
4. `Button()` - 11 edges
5. `formatNaira()` - 11 edges
6. `Paystack` - 11 edges
7. `scripts` - 8 edges
8. `checkEnrollment()` - 8 edges
9. `getAuthenticatedUser()` - 8 edges
10. `createAdminClient()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `Server Components by default (architecture decision)` --semantically_similar_to--> `Server Components by default`  [INFERRED] [semantically similar]
  docs/flag-school-SDD.md → CLAUDE.md
- `Server Actions for mutations (architecture decision)` --semantically_similar_to--> `Server Actions for mutations`  [INFERRED] [semantically similar]
  docs/flag-school-SDD.md → CLAUDE.md
- `Signed URLs for video content (architecture decision)` --semantically_similar_to--> `Signed URLs for paid content`  [INFERRED] [semantically similar]
  docs/flag-school-SDD.md → CLAUDE.md
- `Paystack webhooks for payment verification (architecture decision)` --semantically_similar_to--> `Paystack webhook is the source of truth`  [INFERRED] [semantically similar]
  docs/flag-school-SDD.md → CLAUDE.md
- `Row Level Security (architecture decision)` --semantically_similar_to--> `Row Level Security (RLS) on all tables`  [INFERRED] [semantically similar]
  docs/flag-school-SDD.md → CLAUDE.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Paystack Payment-to-Enrollment Trust Pattern** — claude_md_webhook_source_of_truth_rule, flag_school_sdd_payment_entity, flag_school_sdd_enrollment_entity, flag_school_sdd_paystack_webhook_handler [EXTRACTED 0.95]
- **Signed URL Video Access Control** — claude_md_signed_urls_rule, claude_md_supabase_storage, flag_school_sdd_lesson_entity, flag_school_sdd_enrollment_entity [EXTRACTED 0.90]
- **Defense-in-Depth Access Control (App + RLS)** — claude_md_rls_rule, flag_school_sdd_rls_policies, flag_school_sdd_middleware_code, flag_school_sdd_profile_entity [EXTRACTED 0.90]

## Communities (30 total, 7 thin omitted)

### Community 0 - "Project Docs & ECC Context"
Cohesion: 0.06
Nodes (61): ECC Agents, ECC Skills (Everything Claude Code repo), Flag School, Flag Tech, Flagwares (parent company), Prices in kobo (integer), middleware.ts, Next.js 15 (+53 more)

### Community 1 - "Enrollment & Payment Actions"
Cohesion: 0.08
Nodes (28): checkEnrollment(), getMyEnrollments(), initializePayment(), PaymentActionResult, ProgressResult, saveProgress(), LessonManager(), NotFound() (+20 more)

### Community 2 - "Course Management Actions"
Cohesion: 0.08
Nodes (28): ActionState, createCourse(), deleteCourse(), getAuthenticatedCreator(), publishCourse(), updateCourse(), CATEGORY_OPTIONS, CourseForm() (+20 more)

### Community 3 - "Auth Flow & Layout"
Cohesion: 0.08
Nodes (22): AuthState, login(), logout(), signup(), AdminLayout(), LoginForm(), SignupForm(), AdminSidebar() (+14 more)

### Community 4 - "Curriculum & Paystack UI"
Cohesion: 0.07
Nodes (27): CourseCurriculum(), CourseCurriculumProps, formatDuration(), PaystackButton(), PaystackButtonProps, Props, CourseWithCreator, CourseWithEnrollmentStatus (+19 more)

### Community 5 - "Revenue Analytics"
Cohesion: 0.09
Nodes (21): AnalyticsData, CourseAnalytics, emptyAnalytics(), getRevenueAnalytics(), RecentPayment, AdminOverviewPage(), metadata, CourseCard() (+13 more)

### Community 6 - "Lesson Management Actions"
Cohesion: 0.15
Nodes (23): ActionState, createLesson(), deleteLesson(), getAuthenticatedUser(), getModuleWithOwner(), getSignedVideoUploadUrl(), reorderLessons(), saveVideoPath() (+15 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.08
Nodes (24): dependencies, next, pg, @prisma/adapter-pg, @prisma/client, react, react-dom, server-only (+16 more)

### Community 8 - "Dev Dependencies & Tooling"
Cohesion: 0.10
Nodes (20): devDependencies, eslint, eslint-config-next, jsdom, prisma, tailwindcss, @tailwindcss/postcss, @testing-library/react (+12 more)

### Community 9 - "TypeScript Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 10 - "Paystack API Client"
Cohesion: 0.21
Nodes (10): getSecretKey(), InitializeTransactionInput, InitializeTransactionResult, verifyTransaction(), VerifyTransactionResult, verifyWebhookSignature(), POST(), validPayload (+2 more)

### Community 11 - "Root Layout & Fonts"
Cohesion: 0.40
Nodes (3): geistMono, geistSans, metadata

### Community 12 - "Auth/Admin Middleware"
Cohesion: 0.40
Nodes (3): ADMIN_PATHS, config, PROTECTED_PATHS

### Community 13 - "Database Seed Script"
Cohesion: 0.40
Nodes (3): COURSES, prisma, supabase

### Community 16 - "Roadmap Non-Goals"
Cohesion: 0.67
Nodes (3): Non-Goals (MVP), Non-Goals (Phase 1), Phase 2 Roadmap

## Ambiguous Edges - Review These
- `CLAUDE.md` → `README.md`  [AMBIGUOUS]
  README.md · relation: conceptually_related_to

## Knowledge Gaps
- **161 isolated node(s):** `eslintConfig`, `PROTECTED_PATHS`, `ADMIN_PATHS`, `config`, `nextConfig` (+156 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `CLAUDE.md` and `README.md`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `createClient()` connect `Enrollment & Payment Actions` to `Course Management Actions`, `Auth Flow & Layout`, `Revenue Analytics`, `Lesson Management Actions`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **Why does `Button()` connect `Lesson Management Actions` to `Enrollment & Payment Actions`, `Course Management Actions`, `Auth Flow & Layout`, `Curriculum & Paystack UI`, `Revenue Analytics`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._
- **What connects `eslintConfig`, `PROTECTED_PATHS`, `ADMIN_PATHS` to the rest of the system?**
  _170 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Project Docs & ECC Context` be split into smaller, more focused modules?**
  _Cohesion score 0.05734767025089606 - nodes in this community are weakly interconnected._
- **Should `Enrollment & Payment Actions` be split into smaller, more focused modules?**
  _Cohesion score 0.0782312925170068 - nodes in this community are weakly interconnected._
- **Should `Course Management Actions` be split into smaller, more focused modules?**
  _Cohesion score 0.08461538461538462 - nodes in this community are weakly interconnected._
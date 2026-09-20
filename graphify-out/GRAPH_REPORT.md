# Graph Report - flag-school  (2026-08-25)

## Corpus Check
- 244 files · ~72,342 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1149 nodes · 2556 edges · 82 communities (70 shown, 12 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 29 edges (avg confidence: 0.82)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `96136179`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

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
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 31|Community 31]]
- [[_COMMUNITY_Community 32|Community 32]]
- [[_COMMUNITY_Community 33|Community 33]]
- [[_COMMUNITY_Community 34|Community 34]]
- [[_COMMUNITY_Community 35|Community 35]]
- [[_COMMUNITY_Community 36|Community 36]]
- [[_COMMUNITY_Community 37|Community 37]]
- [[_COMMUNITY_Community 38|Community 38]]
- [[_COMMUNITY_Community 39|Community 39]]
- [[_COMMUNITY_Community 40|Community 40]]
- [[_COMMUNITY_Community 41|Community 41]]
- [[_COMMUNITY_Community 42|Community 42]]
- [[_COMMUNITY_Community 43|Community 43]]
- [[_COMMUNITY_Community 44|Community 44]]
- [[_COMMUNITY_Community 45|Community 45]]
- [[_COMMUNITY_Community 46|Community 46]]
- [[_COMMUNITY_Community 47|Community 47]]
- [[_COMMUNITY_Community 48|Community 48]]
- [[_COMMUNITY_Community 49|Community 49]]
- [[_COMMUNITY_Community 50|Community 50]]
- [[_COMMUNITY_Community 51|Community 51]]
- [[_COMMUNITY_Community 52|Community 52]]
- [[_COMMUNITY_Community 53|Community 53]]
- [[_COMMUNITY_Community 54|Community 54]]
- [[_COMMUNITY_Community 55|Community 55]]
- [[_COMMUNITY_Community 56|Community 56]]
- [[_COMMUNITY_Community 57|Community 57]]
- [[_COMMUNITY_Community 58|Community 58]]
- [[_COMMUNITY_Community 59|Community 59]]
- [[_COMMUNITY_Community 60|Community 60]]
- [[_COMMUNITY_Community 61|Community 61]]
- [[_COMMUNITY_Community 62|Community 62]]
- [[_COMMUNITY_Community 63|Community 63]]
- [[_COMMUNITY_Community 64|Community 64]]
- [[_COMMUNITY_Community 65|Community 65]]
- [[_COMMUNITY_Community 66|Community 66]]
- [[_COMMUNITY_Community 67|Community 67]]
- [[_COMMUNITY_Community 68|Community 68]]
- [[_COMMUNITY_Community 69|Community 69]]
- [[_COMMUNITY_Community 70|Community 70]]
- [[_COMMUNITY_Community 71|Community 71]]
- [[_COMMUNITY_Community 72|Community 72]]
- [[_COMMUNITY_Community 73|Community 73]]
- [[_COMMUNITY_Community 74|Community 74]]
- [[_COMMUNITY_Community 75|Community 75]]
- [[_COMMUNITY_Community 76|Community 76]]
- [[_COMMUNITY_Community 77|Community 77]]

## God Nodes (most connected - your core abstractions)
1. `createClient()` - 75 edges
2. `Button()` - 40 edges
3. `computeLevel()` - 33 edges
4. `requireCommunityAdmin()` - 33 edges
5. `requireMember()` - 33 edges
6. `getCommunityBySlug` - 29 edges
7. `getViewerProfile()` - 27 edges
8. `formatNaira()` - 22 edges
9. `Avatar()` - 17 edges
10. `useCommunitySlug()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `getCurrentCommunity()` --calls--> `headers`  [INFERRED]
  src/lib/community.ts → scripts/paystack-setup-plans.mjs
- `Non-Goals (MVP)` --semantically_similar_to--> `Non-Goals (Phase 1)`  [INFERRED] [semantically similar]
  CLAUDE.md → docs/flag-school-SDD.md
- `Server Components by default (architecture decision)` --semantically_similar_to--> `Server Components by default`  [INFERRED] [semantically similar]
  docs/flag-school-SDD.md → CLAUDE.md
- `Server Actions for mutations (architecture decision)` --semantically_similar_to--> `Server Actions for mutations`  [INFERRED] [semantically similar]
  docs/flag-school-SDD.md → CLAUDE.md
- `Signed URLs for video content (architecture decision)` --semantically_similar_to--> `Signed URLs for paid content`  [INFERRED] [semantically similar]
  docs/flag-school-SDD.md → CLAUDE.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Paystack Payment-to-Enrollment Trust Pattern** — claude_md_webhook_source_of_truth_rule, flag_school_sdd_payment_entity, flag_school_sdd_enrollment_entity, flag_school_sdd_paystack_webhook_handler [EXTRACTED 0.95]
- **Signed URL Video Access Control** — claude_md_signed_urls_rule, claude_md_supabase_storage, flag_school_sdd_lesson_entity, flag_school_sdd_enrollment_entity [EXTRACTED 0.90]
- **Defense-in-Depth Access Control (App + RLS)** — claude_md_rls_rule, flag_school_sdd_rls_policies, flag_school_sdd_middleware_code, flag_school_sdd_profile_entity [EXTRACTED 0.90]

## Communities (82 total, 12 thin omitted)

### Community 0 - "Project Docs & ECC Context"
Cohesion: 0.19
Nodes (22): Prices in kobo (integer), Row Level Security (RLS) on all tables, Zod validation on both sides, Testing Strategy, Admin: Create Course Flow, Course entity, Enrollment entity, Performance-critical indexes (+14 more)

### Community 1 - "Enrollment & Payment Actions"
Cohesion: 0.14
Nodes (15): AccountSettingsPage(), metadata, logout(), getMyEnrollments(), touchLastSeen(), AdminLayout(), CommunityAboutPage(), DashboardLayout() (+7 more)

### Community 2 - "Course Management Actions"
Cohesion: 0.26
Nodes (10): ActionState, createCourse(), deleteCourse(), getAuthenticatedCreator(), publishCourse(), updateCourse(), CATEGORY_OPTIONS, CourseForm() (+2 more)

### Community 3 - "Auth Flow & Layout"
Cohesion: 0.19
Nodes (13): AuthState, login(), safeRedirect(), signup(), joinFree(), JoinResult, ensureProfile(), EnsureProfileResult (+5 more)

### Community 4 - "Curriculum & Paystack UI"
Cohesion: 0.07
Nodes (28): CourseCard(), CourseCardProps, CourseCurriculum(), CourseCurriculumProps, ClassInput, formatDuration(), PaystackButton(), PaystackButtonProps (+20 more)

### Community 5 - "Revenue Analytics"
Cohesion: 0.10
Nodes (14): AnalyticsData, CourseAnalytics, emptyAnalytics(), getRevenueAnalytics(), RecentPayment, AdminOverviewPage(), PageProps, globalForPrisma (+6 more)

### Community 6 - "Lesson Management Actions"
Cohesion: 0.22
Nodes (15): ActionState, createLesson(), deleteLesson(), getAuthenticatedUser(), getModuleWithOwner(), getSignedVideoUploadUrl(), reorderLessons(), saveVideoPath() (+7 more)

### Community 7 - "Runtime Dependencies"
Cohesion: 0.04
Nodes (44): dependencies, next, pg, @prisma/adapter-pg, @prisma/client, react, react-dom, server-only (+36 more)

### Community 8 - "Dev Dependencies & Tooling"
Cohesion: 0.05
Nodes (54): FollowResult, toggleFollow(), Result, setAdminNotificationPrefs(), updateCommunitySettings(), uploadCommunityAsset(), UploadResult, FollowButton() (+46 more)

### Community 9 - "TypeScript Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 10 - "Paystack API Client"
Cohesion: 0.22
Nodes (11): isPaystackConfigured(), verifyWebhookSignature(), grantAccessForPayment(), handleChargeSuccess(), POST(), setSubscriptionStatus(), subscriptionCodeFrom(), GET() (+3 more)

### Community 11 - "Root Layout & Fonts"
Cohesion: 0.12
Nodes (22): setThemePreference(), SetThemeResult, geistMono, geistSans, metadata, RootLayout(), isTheme(), resolveTheme() (+14 more)

### Community 12 - "Auth/Admin Middleware"
Cohesion: 0.32
Nodes (6): communitySlugFromReferer(), isCommunitySlugSegment(), NON_COMMUNITY_SEGMENTS, config, middleware(), PROTECTED_PATHS

### Community 13 - "Database Seed Script"
Cohesion: 0.33
Nodes (4): COMMUNITY, COURSES, prisma, supabase

### Community 14 - "Landing Page"
Cohesion: 0.07
Nodes (40): AdminCategory, CategoryInput, createCategory(), deleteCategory(), listCategories(), reorderCategories(), Result, toSlug() (+32 more)

### Community 16 - "Roadmap Non-Goals"
Cohesion: 0.12
Nodes (17): Architecture Rules, CLAUDE.md — Flag School, Commands, Core Build Skills, Design Document, ECC Agents to Use, ECC Commands to Use, ECC Skills (from Everything Claude Code repo) (+9 more)

### Community 30 - "Community 30"
Cohesion: 0.10
Nodes (23): HomePage(), metadata, STEPS, YourCommunities(), CreateFlow(), CreatePage(), getNavUser(), metadata (+15 more)

### Community 31 - "Community 31"
Cohesion: 0.11
Nodes (26): CommunityInfoCard(), CommunityInfoCardProps, CommunityLink, InfoCardMember, parseLinks(), MemberAdminBar(), SORT_LABEL, STATUS_LABEL (+18 more)

### Community 32 - "Community 32"
Cohesion: 0.12
Nodes (23): createEvent(), deleteEvent(), EventView, getEventsForMonth(), MutationResult, parseDateTime(), requireAdmin(), updateEvent() (+15 more)

### Community 33 - "Community 33"
Cohesion: 0.15
Nodes (17): CommunityRail(), CommunityTopNav(), CommunityTopNavProps, TopNavCommunity, TopNavUser, PresencePing(), TrialBanner(), getCommunity (+9 more)

### Community 34 - "Community 34"
Cohesion: 0.11
Nodes (21): currentUserId(), getNotifications(), KIND_TEXT, markNotificationsRead(), NotificationView, EMPTY, searchCommunity(), SearchResults (+13 more)

### Community 35 - "Community 35"
Cohesion: 0.12
Nodes (21): assertParticipant(), canonical(), ChatMessageView, getMessages(), getThreads(), sendMessage(), SendResult, StartResult (+13 more)

### Community 36 - "Community 36"
Cohesion: 0.16
Nodes (21): LessonManager(), NotFound(), ClassroomPage(), metadata, CommunitySlugLayout(), generateMetadata(), CourseEntryPage(), Props (+13 more)

### Community 37 - "Community 37"
Cohesion: 0.08
Nodes (24): 10. Phase 2 Roadmap (Post-MVP), 11. Vertical Slices (Build Order), 1. Overview, 2.1 High-Level Diagram, 2.2 Key Architectural Decisions, 2. Architecture, 3.1 Entity Relationship, 3.2 Indexes (+16 more)

### Community 38 - "Community 38"
Cohesion: 0.13
Nodes (15): deletePost(), togglePin(), ChatButton(), InviteButton(), CategoryPill, CategoryPills(), CategoryPillsProps, FeedList() (+7 more)

### Community 39 - "Community 39"
Cohesion: 0.19
Nodes (16): chargeDate(), CreateModal(), PlanCard(), priceLabel(), priceLabel(), PLAN_LIST, PlanFeature, PlanId (+8 more)

### Community 40 - "Community 40"
Cohesion: 0.15
Nodes (17): getNextUpcomingEvent(), getLeaderboard(), LeaderboardEntry, LeaderboardPeriod, LevelDistribution, WINDOW_DAYS, updatePost(), LeaderboardBoard() (+9 more)

### Community 41 - "Community 41"
Cohesion: 0.16
Nodes (14): CommentResult, createComment(), deleteComment(), getComments(), CommentForm(), CommentFormProps, CommentThread(), CommentThreadProps (+6 more)

### Community 42 - "Community 42"
Cohesion: 0.15
Nodes (18): AVATAR_STYLES, avatarUrl(), BIOS, CATEGORY_SLUGS, daysAgo(), demoId(), FIRST, int() (+10 more)

### Community 43 - "Community 43"
Cohesion: 0.14
Nodes (18): CreateSubaccountInput, CreateSubscriptionInput, getSecretKey(), getSubscription(), initializeTransaction(), InitializeTransactionInput, InitializeTransactionResult, PaystackAuthorization (+10 more)

### Community 44 - "Community 44"
Cohesion: 0.20
Nodes (16): appUrl(), cancelSubscription(), changePlan(), changePlanSchema, ensureSubscription(), finalizeCardSetup(), Result, startCardSetup() (+8 more)

### Community 45 - "Community 45"
Cohesion: 0.19
Nodes (14): getFeed(), GetFeedArgs, getPost(), likedPostIdSet(), MutationResult, postInclude, PostWithIncludes, toPostView() (+6 more)

### Community 46 - "Community 46"
Cohesion: 0.18
Nodes (14): connectPayoutAccount(), connectSchema, getPayoutSummary(), listPayoutBanks(), resolveBankAccount(), resolveSchema, Result, createSubaccount() (+6 more)

### Community 47 - "Community 47"
Cohesion: 0.18
Nodes (17): ECC Agents, ECC Skills (Everything Claude Code repo), Flag School, Flag Tech, Flagwares (parent company), Next.js 15, Prisma ORM, Signed URLs for paid content (+9 more)

### Community 48 - "Community 48"
Cohesion: 0.19
Nodes (10): getActivityHeatmap(), getProfileByHandle(), HeatmapCell, ProfileView, SaveResult, ActivityHeatmap(), isoDay(), ProfilePage() (+2 more)

### Community 49 - "Community 49"
Cohesion: 0.18
Nodes (10): updateProfile(), AdminEventRow, metadata, ProfileSettingsPage(), ProfileForm(), ProfileFormValues, Input(), InputProps (+2 more)

### Community 50 - "Community 50"
Cohesion: 0.27
Nodes (11): getLevelDistribution(), LeaderboardsPage(), metadata, computeLevel(), LEVEL_NAMES, LEVEL_THRESHOLDS, levelName(), levelProgress() (+3 more)

### Community 51 - "Community 51"
Cohesion: 0.20
Nodes (7): Target, toggleLike(), ToggleLikeResult, LikeButton(), LikeButtonProps, PostCard(), TimeAgo()

### Community 52 - "Community 52"
Cohesion: 0.20
Nodes (10): createPost(), ComposerCategory, PostComposer(), PostComposerProps, Avatar(), AvatarProps, AvatarSize, initials() (+2 more)

### Community 53 - "Community 53"
Cohesion: 0.18
Nodes (9): /orch-build-mvp command, Flag School SDD v0.1, Problem: no unified African course+payment platform, Skool.com, create-next-app, Deploy on Vercel, Geist font, Getting Started (+1 more)

### Community 54 - "Community 54"
Cohesion: 0.24
Nodes (9): COURSE_CATEGORIES, CreateCourseInput, createCourseSchema, LessonInput, lessonSchema, ModuleInput, moduleSchema, UpdateCourseInput (+1 more)

### Community 55 - "Community 55"
Cohesion: 0.22
Nodes (9): createCommunity(), CreateCommunityInput, createCommunitySchema, CreateResult, DEFAULT_CATEGORIES, resolveUniqueSlug(), PLAN_IDS, PLAN_INTERVALS (+1 more)

### Community 56 - "Community 56"
Cohesion: 0.27
Nodes (10): Paystack, src/lib/paystack.ts, src/app/api/webhooks/paystack/route.ts, src/lib/prisma.ts, prisma/schema.prisma, src/lib/supabase/admin.ts, Paystack webhook is the source of truth, Application Structure (src/app, components, lib, actions) (+2 more)

### Community 57 - "Community 57"
Cohesion: 0.28
Nodes (5): ComingSoon(), ComingSoonProps, metadata, Card(), CardProps

### Community 58 - "Community 58"
Cohesion: 0.43
Nodes (7): checkEnrollment(), appUrl(), initializeMembershipPayment(), initializePayment(), PaymentActionResult, getCurrentCommunity(), getMembership()

### Community 59 - "Community 59"
Cohesion: 0.46
Nodes (7): ActionState, assertCourseOwner(), createModule(), deleteModule(), getAuthenticatedUser(), reorderModules(), updateModule()

### Community 60 - "Community 60"
Cohesion: 0.29
Nodes (6): updateAccount(), AccountForm(), TIMEZONES, Select(), SelectOption, SelectProps

### Community 61 - "Community 61"
Cohesion: 0.32
Nodes (5): ProgressResult, saveProgress(), validInput, ProgressInput, progressSchema

### Community 62 - "Community 62"
Cohesion: 0.36
Nodes (4): Props, createAdminClient(), getSignedVideoUrl(), LessonSidebar()

### Community 63 - "Community 63"
Cohesion: 0.32
Nodes (6): DEMO_COMMUNITY_SLUGS, DEMO_IDS, main(), prisma, reseed(), wipe()

### Community 64 - "Community 64"
Cohesion: 0.32
Nodes (6): base, accountSchema, RESERVED_HANDLES, UpdateProfileInput, updateProfileSchema, urlField

### Community 65 - "Community 65"
Cohesion: 0.38
Nodes (5): CreateCommentInput, createCommentSchema, CreatePostInput, createPostSchema, updatePostSchema

### Community 66 - "Community 66"
Cohesion: 0.33
Nodes (6): middleware.ts, Supabase Auth, src/lib/supabase/server.ts, High-Level Architecture Diagram, Supabase Auth with Next.js middleware, middleware.ts (auth + role check code)

### Community 67 - "Community 67"
Cohesion: 0.47
Nodes (5): cover(), DEMO, icon(), main(), prisma

### Community 68 - "Community 68"
Cohesion: 0.53
Nodes (5): api(), findExistingPlan(), headers, main(), PLANS

### Community 71 - "Community 71"
Cohesion: 0.40
Nodes (3): CommunityTabs(), Tab, TABS

### Community 73 - "Community 73"
Cohesion: 0.67
Nodes (3): main(), prisma, slugify()

### Community 74 - "Community 74"
Cohesion: 0.50
Nodes (3): ITEMS, NavItem, SettingsNav()

## Ambiguous Edges - Review These
- `CLAUDE.md` → `README.md`  [AMBIGUOUS]
  README.md · relation: conceptually_related_to

## Knowledge Gaps
- **366 isolated node(s):** `eslintConfig`, `PROTECTED_PATHS`, `config`, `nextConfig`, `name` (+361 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `CLAUDE.md` and `README.md`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `createClient()` connect `Enrollment & Payment Actions` to `Course Management Actions`, `Auth Flow & Layout`, `Revenue Analytics`, `Lesson Management Actions`, `Dev Dependencies & Tooling`, `Root Layout & Fonts`, `Landing Page`, `Community 30`, `Community 33`, `Community 34`, `Community 36`, `Community 40`, `Community 44`, `Community 48`, `Community 49`, `Community 55`, `Community 58`, `Community 59`, `Community 60`, `Community 61`?**
  _High betweenness centrality (0.093) - this node is a cross-community bridge._
- **Why does `Button()` connect `Dev Dependencies & Tooling` to `Enrollment & Payment Actions`, `Course Management Actions`, `Curriculum & Paystack UI`, `Revenue Analytics`, `Lesson Management Actions`, `Landing Page`, `Community 32`, `Community 35`, `Community 38`, `Community 39`, `Community 41`, `Community 45`, `Community 46`, `Community 48`, `Community 49`, `Community 52`, `Community 60`, `Community 69`, `Community 70`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Why does `computeLevel()` connect `Community 50` to `Community 33`, `Community 35`, `Community 36`, `Community 40`, `Community 41`, `Community 42`, `Community 45`, `Landing Page`, `Community 48`, `Community 51`, `Community 52`, `Community 61`, `Community 30`, `Community 31`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **What connects `eslintConfig`, `PROTECTED_PATHS`, `config` to the rest of the system?**
  _375 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Enrollment & Payment Actions` be split into smaller, more focused modules?**
  _Cohesion score 0.13756613756613756 - nodes in this community are weakly interconnected._
- **Should `Curriculum & Paystack UI` be split into smaller, more focused modules?**
  _Cohesion score 0.06794871794871794 - nodes in this community are weakly interconnected._
---
type: community
cohesion: 0.08
members: 49
---

# Enrollment & Payment Actions

**Cohesion:** 0.08 - loosely connected
**Members:** 49 nodes

## Members
- [[CourseDetailPage()]] - code - src/app/(public)/courses/[slug]/page.tsx
- [[DashboardLayout()]] - code - src/app/(dashboard)/layout.tsx
- [[DashboardPage()]] - code - src/app/(dashboard)/dashboard/page.tsx
- [[EditCoursePage()]] - code - src/app/(admin)/admin/courses/[id]/page.tsx
- [[Footer()]] - code - src/components/layout/footer.tsx
- [[LessonManager()]] - code - src/components/admin/lesson-manager.tsx
- [[LessonPage()]] - code - src/app/(dashboard)/learn/[courseSlug]/[lessonId]/page.tsx
- [[LessonsPage()]] - code - src/app/(admin)/admin/courses/[id]/lessons/page.tsx
- [[Navbar()]] - code - src/components/layout/navbar.tsx
- [[NotFound()]] - code - src/app/not-found.tsx
- [[PaymentActionResult]] - code - src/actions/payments.ts
- [[ProgressInput]] - code - src/lib/validations/progress.ts
- [[ProgressResult]] - code - src/actions/progress.ts
- [[Props_1]] - code - src/app/(admin)/admin/courses/[id]/page.tsx
- [[Props_2]] - code - src/app/(dashboard)/learn/[courseSlug]/[lessonId]/page.tsx
- [[Props]] - code - src/app/(admin)/admin/courses/[id]/lessons/page.tsx
- [[PublicLayout()]] - code - src/app/(public)/layout.tsx
- [[checkEnrollment()]] - code - src/actions/enrollments.ts
- [[createClient()_1]] - code - src/lib/supabase/server.ts
- [[createPrismaClient()]] - code - src/lib/prisma.ts
- [[enrollments.ts]] - code - src/actions/enrollments.ts
- [[footer.tsx]] - code - src/components/layout/footer.tsx
- [[generateMetadata()]] - code - src/app/(dashboard)/learn/[courseSlug]/[lessonId]/page.tsx
- [[getMyEnrollments()]] - code - src/actions/enrollments.ts
- [[globalForPrisma]] - code - src/lib/prisma.ts
- [[initializePayment()]] - code - src/actions/payments.ts
- [[initializeTransaction()]] - code - src/lib/paystack.ts
- [[layout.tsx_2]] - code - src/app/(dashboard)/layout.tsx
- [[layout.tsx_3]] - code - src/app/(public)/layout.tsx
- [[metadata_9]] - code - src/app/(dashboard)/dashboard/page.tsx
- [[metadata_1]] - code - src/app/(admin)/admin/courses/[id]/page.tsx
- [[metadata]] - code - src/app/(admin)/admin/courses/[id]/lessons/page.tsx
- [[navbar.tsx]] - code - src/components/layout/navbar.tsx
- [[not-found.tsx]] - code - src/app/not-found.tsx
- [[page.tsx_8]] - code - src/app/(dashboard)/dashboard/page.tsx
- [[page.tsx_1]] - code - src/app/(admin)/admin/courses/[id]/page.tsx
- [[page.tsx_9]] - code - src/app/(dashboard)/learn/[courseSlug]/[lessonId]/page.tsx
- [[page.tsx]] - code - src/app/(admin)/admin/courses/[id]/lessons/page.tsx
- [[payments.ts]] - code - src/actions/payments.ts
- [[prisma.ts]] - code - src/lib/prisma.ts
- [[progress.test.ts]] - code - src/lib/validations/__tests__/progress.test.ts
- [[progress.ts]] - code - src/actions/progress.ts
- [[progress.ts_1]] - code - src/lib/validations/progress.ts
- [[progressSchema]] - code - src/lib/validations/progress.ts
- [[saveProgress()]] - code - src/actions/progress.ts
- [[server.ts]] - code - src/lib/supabase/server.ts
- [[sitemap()]] - code - src/app/sitemap.ts
- [[sitemap.ts]] - code - src/app/sitemap.ts
- [[validInput]] - code - src/lib/validations/__tests__/progress.test.ts

## Live Query (requires Dataview plugin)

```dataview
TABLE source_file, type FROM #community/Enrollment__Payment_Actions
SORT file.name ASC
```

## Connections to other communities
- 15 edges to [[_COMMUNITY_Revenue Analytics]]
- 14 edges to [[_COMMUNITY_Curriculum & Paystack UI]]
- 11 edges to [[_COMMUNITY_Auth Flow & Layout]]
- 11 edges to [[_COMMUNITY_Lesson Management Actions]]
- 9 edges to [[_COMMUNITY_Course Management Actions]]
- 4 edges to [[_COMMUNITY_Paystack API Client]]

## Top bridge nodes
- [[prisma.ts]] - degree 19, connects to 5 communities
- [[createClient()_1]] - degree 37, connects to 4 communities
- [[server.ts]] - degree 18, connects to 4 communities
- [[page.tsx_9]] - degree 14, connects to 2 communities
- [[payments.ts]] - degree 10, connects to 2 communities
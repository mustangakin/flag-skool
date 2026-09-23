# Flag Skool — Pre-Beta Role Distribution

**2026-09-18 · @Someone**

From the Sept 18 meeting minutes and the Sept 17 Antigravity audit (13 issues: 2 critical, 3 high, 4 medium, 4 low). Three remote contributors, independent branches, no overlapping files.

## Ownership map

The split is by code area, not by issue severity, so three people can work in parallel and push without merge conflicts. If a file is not in your column, do not edit it — raise it in the group chat instead.

Two things sit across everyone and are handled by rule, not by ownership: Supabase RLS policies (David is the only one who writes them) and environment variables (Tobi is the only one who sets them).

| Owner | Owns these areas | Roughly these paths |
|---|---|---|
| **Teni** | Community, posts, comments, community nav | `app/[communitySlug]/community/**`, post server actions, community tab/nav components |
| **David** | Classroom, lessons, dashboard, admin, data layer | `app/[communitySlug]/classroom/**`, `app/dashboard/**`, `app/admin/**`, Supabase queries, RLS policies, seed/migrations |
| **Tobi** | Hosting, domain, environment, public + settings pages | Vercel/host config, DNS, `.env` / `NEXT_PUBLIC_*`, `app/about/**`, `app/settings/{communities,affiliates,payouts}/**` |

---

## Teni — community, posts and engagement

One of the two launch blockers plus the whole engagement surface. Nothing here touches classroom, dashboard or admin code.

Start with #1. If the cause turns out to be an RLS policy rather than app code, hand the policy change to David and keep the route work yourself.

| # | Severity | Issue | What to do |
|---|---|---|---|
| 1 | Critical | Post detail page 404s | `getPost()` is returning null so the route calls `notFound()`. Check the RLS policy on posts for a plain student, then confirm the post id in the feed link matches what the query selects. Comments are unreachable until this is fixed. |
| 4 | High | New post doesn't appear until refresh | Add `revalidatePath()` in the create-post server action, plus an optimistic insert so the post shows the moment the modal closes. Prefer this over the 5-second polling idea — polling costs Supabase reads on the free plan. |
| 8 | Medium | "About" tab shows active while on Feed/Members | Active-tab state isn't tracking the route. Fix in the community nav tab component. |
| 9 | Low | Map and About both show the underline | Same component and same root cause as #8 — fix both in one pass. |
| 13 | Low | Invite button visible to regular members | Decision from the meeting: restrict to community admins. Gate on role in the Members page. |
| 6 | Medium | Map tab is a "coming soon" placeholder | No map for beta. Either hide the tab behind a flag or relabel it clearly so beta testers don't click into a dead end. Your call, but it lives in the same nav you're already editing. |
| 12 | Low | Sidebar shows `flagschool.com/flag-skool` hardcoded | Change the About-page sidebar to read `NEXT_PUBLIC_APP_URL`. Tobi sets the variable; you make the code change. |

---

## David — classroom, dashboard, admin and data

The other launch blocker plus the only net-new build in this cycle. David also owns every database change, which keeps schema and RLS edits in one pair of hands.

The internal video streaming and resource interface Akintunde raised is explicitly out of scope for this cycle. David should spike it only after beta is live.

| # | Severity | Issue | What to do |
|---|---|---|---|
| 2 | Critical | Course detail page 404s | `getClassroomCourse()` returns null before the redirect to lesson one. Check the course slug lookup and the RLS policy on courses/lessons for an enrolled student. The whole video learning flow is dead until this lands. |
| 5 | High | `/dashboard` redirects to Discover | Build the real student dashboard: enrolled courses, progress, recent community activity. This is a new page, not a bug fix — budget the most time for it. |
| 3 | High | "Tes" community throws an error boundary | Likely broken demo data. The database wipe below should remove it; confirm it is gone rather than patching the render. |
| 11 | Medium | Admin panel is a 246-byte stub | Verify admin CRUD for courses and revenue reporting actually works. If it doesn't, scope what's missing and report back before building — it may not be beta-critical. |
| — | Task | Database reset | Wipe the database, drop demo communities and seed a single clean tenant. Coordinate the exact timing with Tobi so it happens before the domain cutover, not during. |
| — | Task | RLS audit | Both criticals point at row-level security. After #1 and #2 are fixed, do one pass over policies for posts, comments, courses and lessons so this class of bug doesn't resurface in beta. |

---

## Tobi — hosting, domain and public surface

Infrastructure first, then two self-contained page tasks. None of Tobi's code work overlaps with the community or classroom trees.

| # | Type | Item | What to do |
|---|---|---|---|
| — | Infra | Host the app | Deploy the app and get a working production build. Confirm the build passes before the domain is pointed at it. |
| — | Infra | Connect flagschool.com | DNS records, SSL, and www → apex redirect. This was Akintunde's item in the minutes and is now Tobi's to execute. |
| — | Infra | Production Supabase + env vars | Wire the production Supabase project (free plan, per the meeting) and set every `NEXT_PUBLIC_*` variable, including `NEXT_PUBLIC_APP_URL` — Teni's #12 fix depends on it existing. |
| — | Infra | Auth redirect URLs | Update Supabase auth callback and site URLs to the live domain, or login breaks the moment DNS resolves. Google OAuth was never tested in the audit — test it once the domain is live. |
| 10 | Low | `/about` returns 404 | Build a simple public about page. Self-contained new route, no shared components. |
| 7 | Medium | Communities / Affiliates / Payouts settings are stubs | Keep them as stubs but make the "Soon" badge and copy set clear expectations, so beta testers don't file these as bugs. |
| — | Task | Post-deploy smoke test | After the last merge, walk the 34 flows in the audit's page-by-page table on the live domain and report anything that regressed. |

Tobi is the last person to touch the branch each cycle: nothing deploys until Teni's and David's fixes are merged.

---

## Shared files and clash rules

Four places could put two people in the same file. Each has a rule so it doesn't.

1. **Supabase RLS policies.** Both criticals may trace back here. Only David writes policy changes. If Teni finds #1 is a policy problem, he describes it and David makes the change.
2. **Environment variables.** Only Tobi adds or renames them. Anyone who needs a new variable asks Tobi first, then codes against the agreed name.
3. **`NEXT_PUBLIC_APP_URL`.** Tobi sets the value, Teni writes the code that reads it (#12). Tobi must set it before Teni pushes, or the sidebar renders empty.
4. **Database reset vs. the "Tes" community (#3).** David runs the wipe. Nobody pushes schema or seed changes while it is running — he announces start and finish in the group chat.

If you find a bug outside your area, log it in the group chat. Do not fix it yourself.

---

## Branching, push and merge order

Everyone works on their own branch off `main` and opens a PR rather than pushing to `main` directly.

```mermaid
flowchart LR
A[main] --> B[Teni<br/>community + posts]
A --> C[David<br/>classroom + dashboard]
A --> D[Tobi<br/>hosting + public]
B --> E[main]
C --> E
E --> D
D --> F[Deploy to<br/>flagschool.com]
```

| Owner | Branch | Merges |
|---|---|---|
| Teni | `fix/community-posts` | First |
| David | `fix/classroom-dashboard` | Second |
| Tobi | `chore/hosting-public-pages` | Last, then deploys |

Tobi merges last because his branch carries the deploy config, so whatever he ships is exactly what goes live. Everyone rebases on `main` before opening their PR. Each PR needs one review from someone other than the author — Teni and David review each other, either of them reviews Tobi.

---

## Timeline to Monday beta

The meeting committed to a weekend database wipe, domain connection and single-tenant test, with beta testers signing up Monday and a review call Wednesday.

If the criticals aren't both fixed by Saturday night, the honest call is to push beta rather than launch with the post and course pages 404ing — those are the two things a new tester will click first.

| When | Who | Milestone |
|---|---|---|
| Fri 18 – Sat 19 Sep | Teni, David | Both criticals (#1, #2) fixed and pushed. Nothing else matters until these are done. |
| Sat 19 Sep | David | Database wipe, demo communities removed, clean single tenant seeded. |
| Sat 19 Sep | Tobi | App hosted, flagschool.com connected, prod env and auth URLs set. |
| Sun 20 Sep | Teni, David | Highs cleared (#3, #4, #5), then the mediums and lows. |
| Sun 20 Sep | Tobi | Final merge, deploy, smoke test across the 34 audited flows. |
| Mon 21 Sep | All | Beta testers directed to sign up on the live domain. |
| Wed 23 Sep | All | Weekly review call. |

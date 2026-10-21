# Platform Admin, Payments & Notifications: Implementation Audit

**Scope:** Roadmap items 3 (Platform Admin Dashboard + Payments) and 4 (Notifications & Email)
**Date:** 7 October 2026
**Branch:** `teniBranch`, fast-forwarded to `origin/main` (changes are uncommitted)
**Live setup (7 Oct 2026):** `wonuolateni28@gmail.com` is a super admin. `/creators-network` has been created (owned by that account) with its 6 community owners backfilled.
**Status:** Code is complete and rebased onto `main` (`4eabeb9`). Typecheck, lint (0 errors), 430/430 tests (53 files, including the design-guard) and the production build all pass. **The migration has been applied to the shared Supabase database** (7 Oct 2026).

---

## Contents

1. [Summary](#1-summary)
2. [Decisions taken](#2-decisions-taken)
3. [Issues found and fixed](#3-issues-found-and-fixed)
4. [What was built, feature by feature](#4-what-was-built-feature-by-feature)
5. [How to test](#5-how-to-test)
6. [Known limitations and open issues](#6-known-limitations-and-open-issues)
7. [Deploy checklist](#7-deploy-checklist)
8. [Rebase onto main](#8-rebase-onto-main-7-oct-2026)
9. [File index](#9-file-index)

---

## 1. Summary

| # | Roadmap item | Status | Where |
|---|---|---|---|
| 3.1 | Internal dashboard: sign-ups, communities, discovery listings, active users | ✅ Built | `/platform` |
| 3.2 | Flag suspicious communities, stop scams | ✅ Built: flag, soft delete, restore, risk signals, audit log | `/platform/communities` |
| 3.3 | Payouts: money lands in FlagIQ's Paystack, then goes out to owners | ✅ Built: collect-then-disburse with a 7-day hold | `/platform/payouts`, owner Payouts tab |
| 3.4 | Switch Paystack to live mode, give the team access | 🟡 Tooling and checklist ready; the switch itself is a manual operation | [§7](#7-deploy-checklist) |
| 4.1 | Notify members when a course or change is added to the classroom | ✅ Built | Notification bell |
| 4.2 | Opt-in email digests, sent occasionally | ✅ Built: weekly, opt-in, one-click unsubscribe | Settings → Notifications |
| 4.3 | Auto-add every community creator to a private creators' network | ✅ Built | `/creators-network` |

---

## 2. Decisions taken

### Product decisions (made by Teni)

| Question | Decision | What that means in the code |
|---|---|---|
| Should delete be soft or hard? | **Soft delete** | "Remove" sets `communities.status = 'removed'`. The community returns 404 for everyone, its posts, members, payments and courses are all kept, and staff can restore it. Nothing is ever hard-deleted from the console. |
| Do owners lose creators' network access when their community is removed? | **Yes, for now (reversible later)** | When a community is removed, its owner is re-checked. An owner with no remaining live community loses network access. Restoring gives it back. The rule is a single function, `networkMembershipAction`, in `src/lib/creators-network.ts`, so changing it later is a one-line edit. |
| Who joins the creators' network? | **Community owners only** (changed 7 Oct 2026 from "owners and admins") | `NETWORK_QUALIFYING_ROLES = ['owner']`. Admins and moderators are never added. Ownership transfers re-sync both people. |
| Payout model: split payments or collect-then-disburse? | **Collect-then-disburse** | Members pay 100% into Flag Skool's Paystack balance. Paystack subaccount splits are no longer used. Staff send each owner's share by Paystack Transfer. |

### Engineering decisions (made during implementation; review these)

| Decision | Why | Easy to change? |
|---|---|---|
| **Super admin is a dedicated `profiles.is_platform_admin` flag**, set only by a script. It is not `Profile.role`. | `role = 'admin'/'creator'` is already treated as "admin" in several UI places, so reusing it would give every creator console access. There is no UI for granting it, so it can't be granted by mistake. | Yes |
| **The console returns 404, not 403, to non-staff.** | It doesn't advertise that a staff console exists. | Yes |
| **Flagged ≠ removed.** Flagged means under review: existing members keep access, but the community is hidden from Discover, takes no new joins or payments, can't change its payout bank, and its payouts are frozen. Removed means hidden from everyone. | Staff need a "pause and investigate" state that doesn't punish legitimate members. | Rules live in `src/lib/community-status.ts` |
| **Every staff action needs a written reason** (minimum 5 characters) and is stored in `platform_audit_logs`. | Accountability, and evidence if a scam goes to Paystack or the police. | — |
| **Removing a community cancels its Paystack plan subscription.** Restoring does not restart it; the owner re-subscribes from Billing. | Don't keep billing a removed community. Automatically restarting someone's card charges is riskier than asking them to. | Yes |
| **Payout hold: 7 days.** Minimum payout: **₦1,000.** | The hold is a buffer for refunds, chargebacks and scam reports. The minimum keeps Paystack's per-transfer fee proportionate. | Constants in `src/lib/payouts/ledger.ts` |
| **Owner share = amount − plan fee − Paystack processing fee.** | This matches the old split model, where the owner's subaccount paid Paystack's fee (`bearer: 'subaccount'`). The plan fee is fixed at checkout, so a later plan change doesn't reprice old payments. | — |
| **Payouts are started manually by staff, not on a schedule.** | Someone looks at the community before money leaves. That's the whole point of the anti-scam requirement. An automatic schedule can be added later on top of the same action. | Yes |
| **The balance is computed live from the ledger (payments − payouts) and never stored.** | A stored balance can drift from reality; a computed one can't. | — |
| **Money tabs (Payouts, Billing) are owner-only.** Admins and moderators can't see or call them. | Fixes the moderator payout bug (§3.1). | `OWNER_ONLY_TABS`, `requireCommunityOwner` |
| **The digest is weekly** (Monday 08:00 UTC, 09:00 Lagos), contains only *unread* notifications, is skipped when there's nothing new, and never sends more than once every 6 days. | This is the "occasionally, not on every event" requirement. | `vercel.json`, `MIN_INTERVAL_MS` |
| **Email goes through Resend's REST API with plain `fetch`** (no new npm dependency). Without keys, every email path does nothing. | The SDD already named Resend. Local development needs no email account. | Swap `src/lib/email/send.ts` for another provider |
| **Classroom notifications collapse repeats:** at most one unread notification per member per course per kind. | An admin adding 10 lessons in a row produces one bell item, not 10. | — |
| **Notifications are now scoped to a community.** | Previously every community's bell showed notifications from all your communities. | — |
| **The creators' network is a normal `Community` row with `is_platform_owned = true`.** | Members get the feed, chat, classroom and calendar for free. It's excluded from Discover, billing, trials and moderation. | — |
| **Network removal marks the membership `expired` (automatic); a staff removal is `canceled`.** | Automatic re-adding brings back `expired` members but never undoes a staff ban. | — |
| **New REST routes:** `/api/cron/digest` and `/api/email/unsubscribe`. | CLAUDE.md allows "no REST routes except the Paystack webhook", but a scheduler and an email link must call a URL; Server Actions can't be invoked that way. Both are locked down: the cron route with `CRON_SECRET`, unsubscribe with an HMAC token. | — |
| **New tables have RLS enabled with no policies.** | They are only read and written through Prisma on the server. Turning RLS on with no policies blocks all access through Supabase's public API keys (CLAUDE.md rule 7). | — |

---

## 3. Issues found and fixed

| # | Severity | Issue | Fix |
|---|---|---|---|
| 3.1 | 🔴 Critical | **Moderators (and admins) could change the community's payout bank, plan and card** (on the old `teniBranch` base). | **Already fixed on `main`** by the per-community roles work (`requireCommunityOwner`, owner-only tabs). After the rebase this change uses `main`'s guard; it only adds the platform-owned exemption. |
| 3.2 | 🔴 Critical (found while building) | **Test-mode money would have counted as real.** After switching to live, every test payment would still sit in owner balances, so staff could pay out real money for fake payments. Test "successful" payouts would also have hidden real earnings. | Added `is_test` to `payments` and `payouts`. The live cutover script marks all existing rows as test. Every balance and money statistic excludes them. The script refuses to run twice. |
| 3.3 | 🟠 High | **Payout transfers could be paid twice** if staff clicked twice or a request timed out. | The balance is read and the payout reserved inside one transaction that locks the community row (`SELECT … FOR UPDATE`). Our reference is Paystack's idempotency key. A network timeout keeps the money reserved instead of releasing it. Staff can settle stuck payouts by hand. |
| 3.4 | 🟠 High | **Flagging couldn't stop money**, because split payments settled straight to the owner's bank. | Collect-then-disburse with a hold, and a freeze while flagged. |
| 3.5 | 🟡 Medium | **Replies notified the wrong person:** "X replied to your comment" went to the *post* author, not the author of the comment being replied to. | The comment's author gets `reply`, the post author gets `comment`, nobody is notified twice, and nobody is notified about their own activity. |
| 3.6 | 🟡 Medium | **The notification bell wasn't scoped to a community.** | Notifications now store `community_id`, and the bell filters by the current community. Older rows without a community still show everywhere. |
| 3.7 | 🟡 Medium | **The "Weekly digest" admin toggle defaulted to ON**, which contradicts opt-in. | It now defaults to off. The tab also says honestly that admin alerts aren't delivered yet (§6). |
| 3.8 | 🟡 Medium | **Discover listing was fully self-serve,** so anyone could list a scam community. | Discover now only shows `status = 'active'` tenant communities. Flagging hides a community instantly. |
| 3.9 | 🟡 Medium | **Settings were unreachable for anyone who wasn't a member of the primary `flag-skool` community** (the layout redirected them to `/discover`), so most users could never opt in to the digest. | Settings are now account-level: any signed-in user can open them, and the top nav shows one of their own communities. |
| 3.10 | 🟢 Low | **The community Dashboard tab would have counted test money** after the cutover. | Its revenue queries exclude `is_test`. |
| 3.11 | 🟢 Low | **Course purchases inside a community gave the owner nothing:** the platform kept 100%. | `initializePayment` now tags community courses with `community_id` and the plan fee, so the owner's share goes into their balance. |

---

## 4. What was built, feature by feature

### 4.1 Super-admin console (3.1 + 3.2)

**Access:** `/platform`. The middleware forces sign-in, and the layout runs `requirePlatformAdmin()`, which returns 404 for anyone who isn't staff. Every platform Server Action re-checks the same guard, so the actions are protected even if called directly.

**Overview (`/platform`):**
- Sign-ups: total, last 7 days, last 30 days.
- Active users: seen in the last 24 hours, 7 days, 30 days (from `profiles.last_seen_at`).
- Daily active users for the last 14 days, from the new `user_activity_days` table. Every presence ping records one row per user per Lagos calendar day. **History only starts from this release.**
- Communities: created, listed in Discover, flagged, removed.
- Money: collected, platform fees, paid out, payouts in flight.
- The 10 most recent staff actions.

**Communities (`/platform/communities`):** a list of every tenant community, sorted by risk score and then newest. It can be filtered by status, by name/URL/owner, and to risky only. Each row shows status, created date, price, members, revenue and risk signals.

**Risk signals** (`src/lib/platform/signals.ts`). These rank communities for human review and never act automatically.

| Signal | Severity |
|---|---|
| New (under 7 days) with a price ≥ ₦20,000 | High |
| Taking payments with no posts or published courses | High |
| Owner created 3+ communities in 30 days | High |
| Payout account name shares no word with the owner's name | Medium (business accounts legitimately differ) |
| New, paid, and listed in Discover | Medium |
| Half or more of members have left (minimum 5 members) | Medium |

**Community detail (`/platform/communities/[id]`):**
- Status banner and moderation controls
- Risk signals
- Owner details, including their **email** (read from Supabase `auth.users`) and the payout bank they connected
- Activity numbers
- Owner balance with a **Pay out** button
- Payout history with controls to settle stuck payouts
- The community's full audit log

**Moderation actions** (each needs a reason and a second click):

| Action | Allowed from | Effect |
|---|---|---|
| Flag for review | active | Hidden from Discover. New joins and payments are blocked, including course purchases. Payout bank changes are blocked. Payouts are frozen. A red banner tells members it's under review. Existing members keep access. |
| Clear flag | flagged | Back to normal. |
| Remove (soft delete) | active, flagged | Returns 404 everywhere (page, layout and every action, via `getCommunityBySlug` and the guards). Dropped from users' community rail and switcher. Paystack subscription cancelled. Creators' network re-checked for its owner. All data kept. |
| Restore | removed | Back to active. The network is re-checked. The owner re-subscribes from Billing. |

Communities owned by Flag Skool itself (the creators' network) can't be flagged or removed.

### 4.2 Payouts: collect-then-disburse (3.3)

```
Member pays ₦10,000 ──▶ Flag Skool's Paystack balance (100%)
                          │  payments row: amount, platform_fee_kobo (plan %), processing_fee_kobo (Paystack fee)
                          ▼
                 7-day hold ("On hold")
                          ▼
              Owner share is "Available" = amount − plan fee − Paystack fee − payouts already sent or in flight
                          ▼
     Staff clicks "Pay out" in /platform ──▶ Paystack Transfer ──▶ owner's bank
                          ▼
     Webhook transfer.success / failed / reversed updates the payout
     (failed or reversed → the money becomes Available again automatically)
```

- **Owner side** (Settings modal → Payouts, owner only):
  - Connecting a bank resolves the account and creates a Paystack **transfer recipient**.
  - The tab shows Available, On hold, Paid out, Paying members, money in transit, and the last 10 payouts.
  - Earnings build up even before a bank is connected. Paid joins no longer need a bank to be connected first.
- **Staff side** (`/platform/payouts`):
  - Live Paystack NGN balance and total owed to owners.
  - A balance table with a **Pay out** button that is disabled with a reason when the community is frozen, has no bank, or is below the ₦1,000 minimum.
  - A "Needs attention" list of pending or processing payouts, with **Mark paid** / **Mark failed** (reason required).
  - Recent payouts.
- **Webhook:** now also handles `transfer.success`, `transfer.failed` and `transfer.reversed`. It records Paystack's fee from `charge.success` (`data.fees`). The redirect callback records it too.
- **Ledger:** `src/lib/payouts/ledger.ts` holds the pure maths; `src/lib/payouts/balance.ts` runs the database queries. Test-mode rows are excluded.

### 4.3 Live mode + team access (3.4)

This is not something code can switch. The code side is ready:
- `scripts/paystack-live-cutover.ts`, dry-run by default. It clears test-mode Paystack codes (recipients, subaccounts, subscriptions, cards), marks every existing payment and payout as `is_test`, and voids open test payouts. It refuses to run unless the key is `sk_live_`, and refuses to run twice.
- The step-by-step checklist is in [§7](#7-deploy-checklist).

### 4.4 Classroom notifications (4.1)

Members get a bell notification when:
- a course is **published** (draft → published, from the create form, the edit form, the publish toggle, or the legacy `publishCourse`), and
- a **lesson page becomes visible** in a published course: it is first saved with content (pages from "New page" start blank, so creating one is silent), it is switched from draft to published (`setLessonPublished` or the page editor), or it is added through the legacy `createLesson`. Later edits stay quiet.

How it works:
- All active members are notified except the person who made the change. Notifications are created in chunks of 1,000.
- Each member keeps at most one unread notification per course per kind.
- Notification failures are logged and never block the publish.
- Clicking opens `/{community}/classroom/{course}`.
- Code: `src/lib/notifications.ts` (fan-out), `src/lib/notification-text.ts` (text and links).

### 4.5 Opt-in email digests (4.2)

- **Turning it on:** Settings → Notifications → "Weekly email digest". It's **off by default**. Turning it on starts the window from that moment, so the first email doesn't replay old activity.
- **Content:** unread notifications since the last digest, capped at 7 days back, grouped by community, at most 20 items plus "…and N more". Links are absolute URLs. Removed communities are dropped.
- **Schedule:** Vercel Cron calls `GET /api/cron/digest` every Monday at 08:00 UTC with `Authorization: Bearer $CRON_SECRET`.
  - It processes up to 500 members per run, longest-waiting first.
  - Members with nothing new are skipped, and their window moves forward.
  - Failed sends are retried on the next run.
- **Unsubscribe:**
  - The link carries an HMAC token, so no login is needed.
  - The GET request only shows a confirm button. This stops email scanners that pre-open links from unsubscribing people.
  - The actual unsubscribe is a POST.
  - Mail clients' built-in one-click unsubscribe also works (`List-Unsubscribe` + `List-Unsubscribe-Post` headers).
- **Not configured** (no `RESEND_API_KEY` / `EMAIL_FROM` / `EMAIL_TOKEN_SECRET`): the cron route returns `{ skipped: … }` and sends nothing.

### 4.6 Creators' network (4.3)

- **Setup:** `npx tsx scripts/setup-creators-network.ts --owner-email <staff email>` creates `/creators-network`. Settings:
  - `is_platform_owned`, private, `doors_open = false` (nobody can join by visiting the page), not in Discover
  - free, chat unlocked at level 1, plan subscription `active` (no trial banner)
  - starter categories: Announcements, Introductions, Growth tips, Questions, Wins

  The same run then **backfills** every current community owner.
- **Automatic:** creating a community adds the owner (`createCommunity` → `syncCreatorsNetworkMembership`). Removing or restoring a community re-checks its owner. Ownership transfers re-check both people.
- **Rules** (unit-tested):

  | Situation | Result |
  |---|---|
  | Qualifies, not a member yet | Added |
  | Qualifies, already a member | Nothing changes |
  | Qualifies, auto-removed earlier | Re-added |
  | Removed by staff | Never re-added automatically |
  | No longer qualifies | Removed (marked `expired`) |

  The network's own owner and staff are never touched.

---

## 5. How to test

### 5.1 Automated (already passing)

```bash
npm test           # 430 tests, 53 files (incl. design-guard), all passing
npm run typecheck  # clean
npm run lint       # 0 errors (12 older warnings in files this change didn't touch)
npm run build      # passes
```

New test files in `src/lib/__tests__/`:

| File | Covers |
|---|---|
| `payout-ledger.test.ts` | Owner share after fees, fee rounding, hold vs available, payouts reducing balance, never negative, hold cutoff, minimum |
| `risk-signals.test.ts` | Every signal fires and doesn't fire, the name-mismatch heuristic, risk score |
| `creators-network.test.ts` | Who qualifies (owners yes; admins, moderators and members no); create, idempotent, reactivate, staff-ban respected, remove |
| `community-status.test.ts` | Join and payout rules per status, platform-owned exemption, payout blocked reasons (owner-only money is covered by `main`'s role tests) |
| `digest.test.ts` | Subject, grouping, cap, **HTML escaping**, window start, unsubscribe token sign/verify, notification text and links |

### 5.2 One-time setup for manual testing

```bash
npx prisma migrate deploy                                   # apply the new migration
npx tsx scripts/grant-platform-admin.ts you@example.com     # make yourself staff
npx tsx scripts/setup-creators-network.ts --owner-email you@example.com
```

Use **test** Paystack keys. In the Paystack test dashboard:
- Turn **off** transfer OTP: Settings → Preferences → Transfers.
- Point the webhook at a tunnel (e.g. `ngrok http 3000` → `https://…/api/webhooks/paystack`). The webhook is what finalises transfers.

You need **three accounts**: Staff (you), Owner, and Member. Also give the Owner's community a second account with the role `moderator` (inserted into `community_admins` in Supabase).

### 5.3 Manual test script

**A. Moderator payout fix (🔴 most important)**
1. Sign in as the moderator → open the community → Settings. **Expected:** no Payouts or Billing tabs.
2. Visit `?settings=payouts` directly. **Expected:** you land on General instead.
3. (Optional) call `connectPayoutAccount` from the browser console as the moderator. **Expected:** "Only the community owner can manage payouts and billing."

**B. Console access**
1. As Member, visit `/platform`. **Expected:** 404.
2. As Staff. **Expected:** the console loads, and the Overview numbers match the database.

**C. Flag → clear**
1. Staff → Communities → open the Owner's community → Flag for review, with a reason.
2. **Expected:**
   - status pill shows *flagged*
   - the audit log shows the entry
   - the community is gone from `/discover`
   - as a signed-out or new user, the about page shows "under review…" and no join button
   - as an existing member, the community still opens with a red banner
   - as Owner, the Payouts tab shows "Payouts are paused…", and Edit bank is disabled
3. Clear the flag. **Expected:** everything is back to normal.

**D. Soft delete → restore**
1. Remove the community, with a reason. **Expected:**
   - `/{slug}` and `/{slug}/community` return 404 for everyone, the owner included
   - it disappears from the Owner's community rail
   - the console still shows it under *removed*
   - in Supabase, posts, memberships and payments are all still there
2. If the Owner owns nothing else: they're removed from `/creators-network` (membership `expired`).
3. Restore. **Expected:** the community is back, and the Owner is back in the network.

**E. Collect-then-disburse (test keys)**
1. Owner → Payouts tab → connect a test bank. In test mode Paystack's test account details resolve, e.g. bank `057` (Zenith), account `0000000000`.
2. Set a price on the community. As Member, join and pay with a Paystack test card. **Expected:**
   - the membership is granted
   - the `payments` row has `platform_fee_kobo` and `processing_fee_kobo`
   - Owner Payouts shows the amount **On hold**, and Available ₦0
3. Fast-forward the hold by running this SQL against your **dev** database:
   `UPDATE payments SET paid_at = now() - interval '8 days' WHERE id = '<payment id>';`
   **Expected:** the amount moves to Available.
4. Staff → Payouts → **Pay out** → **Send ₦X**. **Expected:**
   - a payout row appears as *processing* (or *success*), and the audit log shows "Payout started"
   - when the webhook arrives, the payout becomes *success*
   - Owner Payouts shows Paid out ₦X, and Available ₦0
5. Double-click protection: click Pay out twice quickly, or open two tabs. **Expected:** only one payout is created, and the second click reports the balance is below the minimum.
6. Freeze: flag the community. **Expected:** the Pay out button shows "Frozen (flagged)".
7. Failure path: as Staff, use **Mark failed** on a processing payout. **Expected:** the amount returns to Available.

**F. Classroom notifications**
1. As Owner, create a course with Published on, or publish a draft. **Expected:** Member's bell shows "Owner published a new course: X", which links to the course.
2. Add 3 lessons to that published course. **Expected:** Member gets **one** "added a new lesson to X" notification, not three.
3. As Owner, check your own bell. **Expected:** nothing.

**G. Reply bug fix**
1. Member A posts. Member B comments. Member C replies to B's comment. **Expected:** B gets "replied to your comment", and A gets "commented on your post".

**H. Email digest** (needs Resend keys, `CRON_SECRET` and `EMAIL_TOKEN_SECRET` in `.env.local`)
1. As Member, go to Settings → Notifications and turn on the weekly digest.
2. Create some unread activity for that Member: a reply, or a course publish.
3. Make them due by running this SQL on your **dev** database:
   `UPDATE profiles SET digest_last_sent_at = now() - interval '7 days' WHERE id = '<member id>';`
4. Run:
   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/digest
   ```
   **Expected:** `{"sent":1,…}`, and an email arrives.
5. Click Unsubscribe → confirm. **Expected:** "You're unsubscribed", and the toggle is off in Settings.
6. Run the curl without the header. **Expected:** 401.

**I. Creators' network**
1. As a brand-new user, create a community. **Expected:** `/creators-network` appears in their rail.
2. As a plain member with no community, visit `/creators-network`. **Expected:** "isn't accepting new members", and joining fails.
3. Staff → Communities. **Expected:** the network isn't listed and can't be moderated.

---

## 6. Known limitations and open issues

These were **not** in scope or were deliberately left alone. Each is listed so nothing is silently missing.

| # | Issue | Impact | Suggested follow-up |
|---|---|---|---|
| 6.1 | **Communities that connected a bank under the old split model** have a `paystack_subaccount_code` but no transfer recipient. | Their owners must reconnect their bank in the Payouts tab before they can be paid out. The tab shows "connect" until they do. | The live cutover clears these anyway; tell owners to reconnect. |
| 6.2 | **Payments made under the old split model were already paid to the owner** by Paystack. If any were real (live) money, the new ledger would count them again. | **Today all of them are test-mode**, and the cutover marks them `is_test`. Running the cutover before the first live payment is **mandatory**. | Run the cutover exactly as in §7. |
| 6.3 | **Ownership transfers** (`main`'s role UI) re-sync the creators' network for both people. Owners changed directly by SQL need `setup-creators-network.ts` to be re-run. | — | — |
| 6.4 | **The admin notification toggles** (new member, purchase, etc.) save, but nothing reads them. | No admin alerts are sent. The tab now says so. | A separate feature. |
| 6.5 | **Trial expiry isn't enforced.** `subscription_status` only drives the trial banner. | Communities keep working after the trial ends or a renewal fails. | Not part of items 3/4; worth its own ticket. |
| 6.6 | **RLS:** `main` already enables RLS on all tables (`20260922220000_enable_rls_all_tables`), and the 3 new tables have it on too (verified in the database). | — | — |
| 6.7 | **Daily-active history** only starts from this release. | The 14-day trend is empty at first. "Active today/week/month" works immediately. | — |
| 6.8 | **The payout queue computes one balance per earning community** on each page load. | Fine for hundreds of communities; slow for many thousands. | Store a running balance if needed. |
| 6.9 | **Restoring a community doesn't restart the owner's subscription.** | The owner must re-add their card or plan in Billing. The confirm text tells staff this. | — |
| 6.10 | **Account deletion** (`main`) cancels every membership, network included, removes role rows, and now also turns the digest off. | — | — |
| 6.11 | **The webhook still returns 200 on handler errors** (unchanged behaviour). | A failed grant or transfer update needs a replay from the Paystack dashboard. Stuck payouts can be settled by hand in the console. | Consider a dead-letter table. |
| 6.12 | **Refunds aren't modelled** (no refunded payment state). | A refunded payment still counts toward the owner's balance until handled by hand. Mitigated by the 7-day hold. | Handle Paystack `refund.processed` and mark the payment. |

---

## 7. Deploy checklist

### 7.1 Database
✅ **Done on 7 Oct 2026** against the shared Supabase database (`prisma migrate status`: up to date). For any other environment:
```bash
npx prisma migrate deploy
```
This applies `prisma/migrations/20261007120000_platform_console_payouts_notifications`.
- It only adds columns, tables, indexes and RLS, so it's safe on a live database, and every column has a default.
- Prisma must connect as a role that can read `auth.users` (the default Supabase `postgres` role can). The console's owner email, the digest emails and the scripts all use it.

### 7.2 Environment variables (Vercel + `.env.local`)

| Variable | Needed for | Notes |
|---|---|---|
| `PAYSTACK_SECRET_KEY` | Payments, transfers | Switch to `sk_live_…` at cutover |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Checkout | Switch to `pk_live_…` |
| `PAYSTACK_PLAN_BASIC_MONTHLY` / `_YEARLY`, `PAYSTACK_PLAN_PRO_MONTHLY` / `_YEARLY` | Plan billing | **Recreate in live mode** with `scripts/paystack-setup-plans.mjs`; test plan codes don't exist in live |
| `CRON_SECRET` | Digest cron | Long random string. Vercel sends it automatically to cron routes |
| `RESEND_API_KEY` | Email | From resend.com |
| `EMAIL_FROM` | Email | e.g. `Flag Skool <digest@yourdomain>`. The domain must be verified in Resend |
| `EMAIL_TOKEN_SECRET` | Unsubscribe links | Long random string. **Changing it invalidates links in emails already sent** |
| `NEXT_PUBLIC_APP_URL` | Email links, callbacks | Production URL |

### 7.3 One-time scripts
```bash
npx tsx scripts/grant-platform-admin.ts <staff email>                     # each staff member
npx tsx scripts/grant-platform-admin.ts --list                            # verify
npx tsx scripts/setup-creators-network.ts --owner-email <staff email>     # creates + backfills the network
```

### 7.4 Paystack live cutover (item 3.4), in this order
1. Paystack dashboard: finish business verification so the account is approved for live **Transfers**.
2. Settings → Preferences: **disable OTP for transfers**. Otherwise every payout stays "processing" until someone approves it in the dashboard.
3. Settings → API Keys & Webhooks (live): set the webhook URL to `https://<prod>/api/webhooks/paystack`.
4. In Vercel, swap `PAYSTACK_SECRET_KEY` and `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` to the live keys, and recreate the 4 plan codes in live.
5. Update `.env.local` to the live secret key, then run:
   ```bash
   npx tsx scripts/paystack-live-cutover.ts            # dry run, read the counts
   npx tsx scripts/paystack-live-cutover.ts --apply    # BEFORE the first live payment
   ```
6. Redeploy.
7. Tell owners to reconnect their payout bank (Payouts tab) and card (Billing tab).
8. **Team access:** Paystack dashboard → Settings → Team → invite each teammate with the right role. Give "Developer" access only to people who need API keys, and "Operations"/"Viewer" to those who just watch payments and transfers. Staff console access is separate: grant it with `grant-platform-admin.ts`.

### 7.5 Vercel cron
`vercel.json` registers `/api/cron/digest` for Mondays at 08:00 UTC. Check it under Project → Settings → Cron Jobs after deploying. Cron jobs only run on production deployments.

---

## 8. Rebase onto `main` (7 Oct 2026)

The first version of this work was built on an old `teniBranch` base, around 800 files behind `main`. The shared database already had `main`'s migrations, which caused two dev errors: a stale Prisma client, and an old root layout `<script>` tag that `main` had already removed. The fix was to fast-forward `teniBranch` to `origin/main` (no history rewritten) and re-apply this work on top:

- **Guards:** kept `main`'s role hierarchy (`requireCommunityRole` / `requireCommunityOwner`). Added the removed-community check and `requirePlatformAdmin`. Dropped this work's duplicate owner guard (`canManageMoney`).
- **Settings modal:** kept `main`'s `ownerOnly` tabs. Added the platform-owned exemption.
- **Schema:** rebuilt from `main`'s file with only these additions, so the diff is purely additive.
- **Lessons:** `main` added lesson-level `published` and several new ways to create pages, so the "lesson added" trigger moved to page visibility (see §4.4).
- **Roles:** `main`'s role UI now syncs the creators' network.
- **UI:** the console, Payouts tab and digest setting were restyled to `DESIGN.md` (PageHeader, hairline stat grids, Badge, SettingRow, ink selection, no uppercase) and pass the design-guard test.
- **Brand:** user-facing copy now uses "Flag Skool", matching `main`.

## 9. File index

**New**

| Path | Purpose |
|---|---|
| `prisma/migrations/20261007120000_platform_console_payouts_notifications/migration.sql` | Schema changes + RLS |
| `src/lib/community-status.ts` | Status rules, `canManageMoney` |
| `src/lib/payouts/ledger.ts`, `src/lib/payouts/balance.ts` | Payout maths / ledger queries |
| `src/lib/platform/signals.ts`, `queries.ts`, `payout-eligibility.ts` | Risk signals, console data, payout blockers |
| `src/lib/creators-network.ts`, `src/lib/creators-network-sync.ts` | Network rules / database sync |
| `src/lib/notifications.ts`, `src/lib/notification-text.ts` | Classroom fan-out, notification text and links |
| `src/lib/email/send.ts`, `digest.ts`, `collect-digest.ts`, `unsubscribe-token.ts` | Email |
| `src/lib/validations/platform.ts` | Zod schemas for staff actions |
| `src/actions/platform/moderation.ts`, `src/actions/platform/payouts.ts` | Staff Server Actions |
| `src/app/platform/**` | Console pages |
| `src/components/platform/*` | Console UI |
| `src/components/settings/digest-toggle.tsx` | Digest opt-in |
| `src/app/api/cron/digest/route.ts`, `src/app/api/email/unsubscribe/route.ts` | Cron + unsubscribe |
| `scripts/grant-platform-admin.ts`, `setup-creators-network.ts`, `paystack-live-cutover.ts` | Operations scripts |
| `vercel.json` | Cron schedule |
| `src/lib/__tests__/{payout-ledger,risk-signals,creators-network,community-status,digest}.test.ts` | Tests |

**Modified**

| Path | Change |
|---|---|
| `prisma/schema.prisma` | New fields and models |
| `middleware.ts` | `/platform` protected |
| `src/lib/guards.ts` | `requireCommunityOwner`, `requirePlatformAdmin`; removed communities rejected |
| `src/lib/community.ts` | Removed communities resolve to null and are hidden from the switcher and rail |
| `src/lib/discover.ts` | Active tenant communities only |
| `src/lib/paystack.ts` | Transfer recipient, transfer, balance, `fees` |
| `src/lib/payments/grant.ts`, `src/app/api/payment/callback/route.ts`, `src/app/api/webhooks/paystack/route.ts` | Processing fee; transfer events |
| `src/actions/payments.ts`, `src/actions/membership.ts` | No split; status gates; community course earnings |
| `src/actions/admin/payouts.ts`, `src/actions/admin/billing.ts` | Owner-only; recipients; ledger summary; platform-owned exemption |
| `src/actions/admin/courses.ts`, `src/actions/courses.ts`, `src/actions/lessons.ts` | Classroom notifications |
| `src/actions/comments.ts`, `src/actions/likes.ts`, `src/actions/notifications.ts`, `src/components/community/notifications-bell.tsx` | Reply fix, community scoping, links, digest opt-in |
| `src/actions/presence.ts` | Daily activity row |
| `src/actions/create-community.ts` | Network auto-add |
| `src/app/[communitySlug]/page.tsx`, `src/app/[communitySlug]/(member)/layout.tsx` | Flagged states; owner-only money tabs |
| `src/components/admin/settings/*` | Owner-only tabs; new Payouts tab; digest default off |
| `src/app/settings/notifications/page.tsx` | Real digest setting |
| `src/app/settings/layout.tsx` | Settings no longer require `flag-skool` membership |
| `src/actions/admin/dashboard.ts` | Revenue excludes test payments |
| `src/actions/admin/roles.ts` | Creators' network sync on role change / ownership transfer |
| `src/actions/profiles.ts` | Account deletion turns the digest off |
| `src/lib/community-slugs.ts`, `src/lib/validations/community.ts` | Reserve `platform`, `creators-network` |

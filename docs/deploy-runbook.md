# Production deploy runbook — flagschool.com

Owner: Tobi (hosting, domain, env). Run top to bottom. Each step says who you need.

Order constraint for the weekend: **David's DB wipe + seed → DNS cutover → final merge + deploy → smoke test.**

## Audited state (2026-09-19)

Check these before following the steps below. Several steps are already done or are blocked.

| Item | State |
|---|---|
| Vercel project | **Already exists**: `flag-skool` in the `flag-iq` team, Git-connected to `mustangakin/flag-skool`, and production branch `main` is live at `https://flag-skool.vercel.app`. **Skip step 2.** |
| `NEXT_PUBLIC_APP_URL` (Production) | **Missing.** Live `robots.txt` and `sitemap.xml` point to `http://localhost:3000`, so Paystack callbacks do too. Set it now to `https://flag-skool.vercel.app` (then to the custom domain once connected), and redeploy. |
| `flagschool.com` | **Not ours.** Its nameservers are HugeDomains "domain for sale" parking (registrar: NameBright). Buy it, or use a domain we own. |
| `flagskool.com` | Registered 2026-07-25 at **Namecheap**. It currently shows Namecheap parking. This is probably the intended domain. Confirm with Teni. |
| Supabase project the app uses | The ref in `.env.local` (`xnkl…txjk`) is **not** in Tobi's Supabase CLI account (which only has "Flag Skool App" `dgyf…`). Whoever owns it has to do step 5, or add Tobi to that org. |
| Google OAuth | Not implemented in the code (see step 5). |
| `DATABASE_URL` (Production) | Points at the **session pooler (5432)**. Vercel logs show 93 `EMAXCONNSESSION` errors across 24 users in 7 days. Switch it to the transaction pooler (**6543**), then redeploy. The pool-size cap is in PR #5. |

---

## 1. Build check (before creating anything on Vercel)

On an up-to-date `main` (after Teni's and David's PRs are merged):

```bash
git switch main && git pull --ff-only
npm ci                 # postinstall runs `prisma generate`
npm run typecheck && npm run lint && npm test && npm run build
```

Don't point the domain at anything until this passes.

## 2. Vercel project

1. vercel.com → Add New → Project → import `mustangakin/flag-skool`.
2. Framework preset: **Next.js** (auto-detected). Leave build/install commands on default.
3. Production branch: `main`.
4. Don't deploy yet. Set the env vars first (step 3), then deploy.

## 3. Environment variables (Vercel → Settings → Environment Variables)

Prod reuses the **current** Supabase project, so copy the values from `.env.local`. The exceptions are marked below.
**You're the only person who adds or renames env vars.**

| Variable | Scope | Value / note |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Prod + Preview | from Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Prod + Preview | from Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Prod + Preview | **server-only**, never `NEXT_PUBLIC_` |
| `DATABASE_URL` | Prod + Preview | Supabase **Transaction pooler** URL, port **6543** (not the 5432 session pooler: it caps at 15 connections and prod hit `EMAXCONNSESSION`). Keep 5432 locally for migrations. |
| `NEXT_PUBLIC_APP_URL` | **Prod** | `https://flagschool.com`, with **no trailing slash** |
| `NEXT_PUBLIC_APP_URL` | Preview | leave unset or use the preview URL |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Prod | Paystack dashboard → Settings → API |
| `PAYSTACK_SECRET_KEY` | Prod | Paystack dashboard → Settings → API |
| `PAYSTACK_PLAN_BASIC_MONTHLY` | Prod | `PLN_...` codes from `node scripts/paystack-setup-plans.mjs` |
| `PAYSTACK_PLAN_BASIC_YEARLY` | Prod | 〃 |
| `PAYSTACK_PLAN_PRO_MONTHLY` | Prod | 〃 |
| `PAYSTACK_PLAN_PRO_YEARLY` | Prod | 〃 |
| `AUTH_AUTO_CONFIRM` | Prod | `false` for public beta (require email verification). Keep it unset only if testers must sign up without email. |

Why `NEXT_PUBLIC_APP_URL` matters:
- Teni's #12 (About sidebar URL) reads it. **Set it before Teni pushes**, or the sidebar renders empty.
- If it's missing, the code falls back to `localhost` in `robots.ts`, `sitemap.ts`, the root `layout.tsx` `metadataBase`, and **the Paystack callback URL in `src/actions/payments.ts` / `src/actions/admin/billing.ts`**. Payments would redirect testers to localhost.
- `NEXT_PUBLIC_*` values are baked in at build time. After changing one, **redeploy**.

Then: Deployments → Deploy. Open the `*.vercel.app` URL and check `/`, `/about` and `/login` before touching DNS.

## 4. Connect flagschool.com

Coordinate with David first: the wipe and seed must be **finished** before cutover.

1. Vercel → Settings → Domains → add `flagschool.com`, then add `www.flagschool.com` and choose **Redirect to flagschool.com** (308).
2. At the domain registrar, create exactly the records Vercel displays. Typically:
   - `A` record, host `@` → Vercel's IP (currently `76.76.21.21`, but use what the dashboard shows)
   - `CNAME` record, host `www` → `cname.vercel-dns.com`
   - Remove any old `A`/`AAAA`/`CNAME` records for `@` or `www` that point elsewhere (parking pages).
3. Wait for both domains to show **Valid Configuration** and the SSL certificate to issue (minutes to a few hours).
4. Check: `https://flagschool.com` loads over HTTPS, and `https://www.flagschool.com` redirects to the apex.

## 5. Supabase auth URLs (do this at the same time as DNS, or login breaks)

Supabase dashboard → Authentication → URL Configuration:

- **Site URL:** `https://flagschool.com`
- **Redirect URLs** (add them, and keep localhost for dev):
  - `https://flagschool.com/**`
  - `https://*-<vercel-team>.vercel.app/**` (preview deploys)
  - `http://localhost:3000/**`

Email templates (confirmation and reset links) use the Site URL, so this also fixes those links.

> ⚠️ **Google OAuth:** the codebase currently has **no Google sign-in**. There's no `signInWithOAuth` call and no auth callback route, so there's nothing to test. Raised in the group chat. It's out of scope for this branch.

## 6. Paystack

Paystack dashboard → Settings → API Keys & Webhooks:

- **Webhook URL:** `https://flagschool.com/api/webhooks/paystack`
- The callback URLs are built from `NEXT_PUBLIC_APP_URL`, so they need no dashboard change.
- Confirm whether prod uses **test** or **live** keys for beta, and make sure the keys and the `PLN_` codes come from the same mode.

## 7. Final merge + deploy

1. Teni's `fix/community-posts` merges → David's `fix/classroom-dashboard` merges → this branch (`chore/hosting-public-pages`) merges last.
2. The Vercel production deploy is triggered by the push to `main`. Watch the build log and confirm it goes green.

## 8. Post-deploy smoke test (live domain)

Walk the 34 flows in the audit's page-by-page table. Log each one as ✅, ❌ (regressed) or ➖ (known stub). At minimum:

- [ ] `/` landing (logged out) and `/about` return 200 (#10)
- [ ] `www.flagschool.com` → apex redirect, valid SSL
- [ ] Sign up (email) → confirmation email link points to `flagschool.com` → log in
- [ ] `/discover` → join the seeded community (free and paid) → Paystack test payment → lands back on `flagschool.com`
- [ ] Community feed → open a post detail (#1) → comment
- [ ] Create post appears without refresh (#4)
- [ ] Community nav tabs highlight correctly (#8, #9); Map tab handled (#6)
- [ ] About sidebar shows `flagschool.com/...` from env (#12)
- [ ] Invite button hidden for plain members (#13)
- [ ] Classroom → course → lesson one plays (#2)
- [ ] `/dashboard` shows enrolled courses and progress (#5)
- [ ] "Tes" community is gone (#3)
- [ ] `/settings/communities`, `/affiliates` and `/payouts` show "Coming soon" copy (#7)
- [ ] Admin panel: course CRUD (#11)
- [ ] `/robots.txt` and `/sitemap.xml` use `https://flagschool.com`

Report regressions in the group chat, tagging the owner of that area.

# Production deploy runbook — flagskool.com

Owner: Tobi (hosting, domain, env). Run top to bottom. Each step says who you need.

Order constraint for the weekend: **David's DB wipe + seed → DNS verify → final merge + deploy → smoke test.**

> **The domain is `flagskool.com`, with a K.** `flagschool.com` (with `sch`) is parked for
> sale by a third party and is **not ours** — don't buy it, don't point anything at it.

## Audited state (2026-09-20)

Check these before following the steps below. Several steps are already done.

| Item | State |
|---|---|
| Vercel project | **Already exists**: `flag-skool` in the `flag-iq` team, Git-connected to `mustangakin/flag-skool`, production branch `main`. **Skip step 2.** |
| `flagskool.com` | **Resolved — this is our domain.** Registered 2026-07-25 at Namecheap. Apex and `www` are **already attached** to the Vercel project and serving the app. Step 4 is now a verification, not a setup. |
| `flagschool.com` | **Not ours and not wanted.** Parked for sale at HugeDomains (registrar: NameBright). It appeared throughout an earlier draft of this runbook and in the app's UI strings; both have been corrected. |
| `NEXT_PUBLIC_APP_URL` (Production) | **Set, but to the wrong value.** Live `robots.txt` serves `Sitemap: http://localhost:3000/sitemap.xml`. The code's fallback is `http://localhost:3000`, so a *missing* variable would look identical — but the value is almost certainly set to that literal string. **Verify in the dashboard, then edit it** (step 3). Paystack callbacks read the same variable, so testers are being sent to localhost. |
| Supabase project the app uses | The ref in `.env.local` (`xnkl…txjk`) is **not** in Tobi's Supabase CLI account (which only has "Flag Skool App" `dgyf…`). Whoever owns it has to do step 5, or add Tobi to that org. |
| Google OAuth | Not implemented in the code (see step 5). |
| `DATABASE_URL` (Production) | Points at the **session pooler (5432)**. Vercel logs show 93 `EMAXCONNSESSION` errors across 24 users in 7 days. Switch it to the transaction pooler (**6543**), then redeploy. The pool-size cap shipped in PR #5. |

---

## 1. Build check

On an up-to-date `main`:

```bash
git switch main && git pull --ff-only
npm ci                 # postinstall runs `prisma generate`
npm run typecheck && npm run lint && npm test && npm run build
```

Don't change DNS or env vars until this passes.

## 2. Vercel project — skip

The project already exists and is Git-connected. Nothing to do. (Kept as a step so the
numbering matches what the team has already been given.)

## 3. Environment variables (Vercel → Settings → Environment Variables)

Prod reuses the **current** Supabase project, so copy the values from `.env.local`. The exceptions are marked below.
**You're the only person who adds or renames env vars.**

| Variable | Scope | Value / note |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Prod + Preview | from Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Prod + Preview | from Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Prod + Preview | **server-only**, never `NEXT_PUBLIC_`. See the warning below before changing its scope. |
| `DATABASE_URL` | Prod + Preview | Supabase **Transaction pooler** URL, port **6543** (not the 5432 session pooler: it caps at 15 connections and prod hit `EMAXCONNSESSION`). Keep 5432 locally for migrations. |
| `NEXT_PUBLIC_APP_URL` | **Prod** | `https://flagskool.com`, with **no trailing slash**. Likely already set to `http://localhost:3000` — **edit** it rather than adding a second one. |
| `NEXT_PUBLIC_APP_URL` | Preview | Unset means previews fall back to `http://localhost:3000`, so preview metadata and Paystack callbacks point off-box. Set it per-branch to that branch's preview URL if you need to test payments on a preview. |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Prod | Paystack dashboard → Settings → API |
| `PAYSTACK_SECRET_KEY` | Prod | Paystack dashboard → Settings → API |
| `PAYSTACK_PLAN_BASIC_MONTHLY` | Prod | `PLN_...` codes from `node scripts/paystack-setup-plans.mjs` |
| `PAYSTACK_PLAN_BASIC_YEARLY` | Prod | 〃 |
| `PAYSTACK_PLAN_PRO_MONTHLY` | Prod | 〃 |
| `PAYSTACK_PLAN_PRO_YEARLY` | Prod | 〃 |
| `AUTH_AUTO_CONFIRM` | Prod | `false` for public beta (require email verification). Keep it unset only if testers must sign up without email. |

> ⚠️ **The service-role key and Preview deployments.** Prod and Preview share **one**
> Supabase project, so a preview deployment's server actions run `createAdminClient()` —
> which bypasses RLS — against the **production database**. A bad branch can therefore
> write or delete real data.
>
> It stays scoped to Preview anyway, for now, because removing it breaks preview signup,
> avatar/thumbnail/video uploads and every admin action, and what contains the risk is that
> previews are **not public**: the project has Vercel SSO protection on
> (`all_except_custom_domains`), so only `flag-iq` team members can open them.
>
> **Follow-up after beta:** stand up a separate Supabase project for Preview and give it its
> own key. That is the real fix; the above is the trade-off we are knowingly shipping.

Why `NEXT_PUBLIC_APP_URL` matters:
- The About sidebar (#12) reads it, and falls back to `flagskool.com` for display.
- Everything else derives from it through `src/lib/app-url.ts`: `robots.ts`, `sitemap.ts`,
  the root `layout.tsx` `metadataBase`, and **the Paystack callback URLs in
  `src/actions/payments.ts` and `src/actions/admin/billing.ts`**. If it is wrong, payments
  redirect testers off the site.
- `NEXT_PUBLIC_*` values are baked in at build time. After changing one, **redeploy** — an
  env-var edit alone changes nothing.

Then: Deployments → Deploy. Open the `*.vercel.app` URL and check `/`, `/about` and `/login`.

## 4. Verify flagskool.com

Both domains are already attached to the project, so this is a check, not a setup. Coordinate
with David first: the wipe and seed must be **finished** before you announce the URL.

1. Vercel → Settings → Domains. Confirm `flagskool.com` and `www.flagskool.com` both show
   **Valid Configuration** with an issued SSL certificate.
2. Confirm `www.flagskool.com` is set to **Redirect to flagskool.com** (308).
3. If either shows an error, create exactly the records Vercel displays at Namecheap —
   typically an `A` record for `@` and a `CNAME` for `www` → `cname.vercel-dns.com` — and
   remove any leftover parking records for `@` or `www`.
4. Check: `https://flagskool.com` loads over HTTPS and `https://www.flagskool.com` redirects
   to the apex.

## 5. Supabase auth URLs (do this at the same time as the deploy, or login breaks)

Supabase dashboard → Authentication → URL Configuration:

- **Site URL:** `https://flagskool.com`
- **Redirect URLs** (add them, and keep localhost for dev):
  - `https://flagskool.com/**`
  - `https://*-flag-iq.vercel.app/**` (preview deploys)
  - `http://localhost:3000/**`

Email templates (confirmation and reset links) use the Site URL, so this also fixes those links.

> ⚠️ **Google OAuth:** the codebase currently has **no Google sign-in**. There's no
> `signInWithOAuth` call and no auth callback route, so there's nothing to test or configure.

## 6. Paystack

Paystack dashboard → Settings → API Keys & Webhooks:

- **Webhook URL:** `https://flagskool.com/api/webhooks/paystack`
- The callback URLs are built from `NEXT_PUBLIC_APP_URL`, so they need no dashboard change —
  but they are only correct once step 3 is done and redeployed.
- Confirm whether prod uses **test** or **live** keys for beta, and make sure the keys and the
  `PLN_` codes come from the same mode.

## 7. Deploy

PRs #3, #4 and #5 are merged. The Vercel production deploy is triggered by any push to `main`.
Watch the build log and confirm it goes green before starting the smoke test.

## 8. Post-deploy smoke test (live domain)

Log each one as ✅, ❌ (regressed) or ➖ (known stub). The numbers in brackets are the
pre-beta audit issue numbers.

- [ ] `/robots.txt` and `/sitemap.xml` show `https://flagskool.com` — **not** `localhost`.
      This is the specific thing that is wrong in production today; check it first.
- [ ] `/` landing (logged out) and `/about` return 200 (#10)
- [ ] `www.flagskool.com` → apex redirect, valid SSL
- [ ] Sign up (email) → confirmation email link points to `flagskool.com` → log in
- [ ] `/discover` → join the seeded community (free and paid) → Paystack test payment → lands
      back on `flagskool.com`
- [ ] Community feed → open a post detail (#1) → comment
- [ ] Create post appears without refresh (#4)
- [ ] Community nav tabs highlight correctly (#8, #9); Map tab handled (#6)
- [ ] About sidebar shows `flagskool.com/...` from env (#12)
- [ ] Invite button hidden for plain members (#13)
- [ ] Classroom → course → lesson one plays (#2)
- [ ] `/dashboard` shows enrolled courses and progress (#5)
- [ ] "Tes" community is gone (#3)
- [ ] `/settings/communities`, `/affiliates` and `/payouts` show "Coming soon" copy (#7)
- [ ] Admin panel: course CRUD (#11)
- [ ] Profile picture upload on `/settings/profile`
- [ ] Lesson video upload (admin) — confirm the Supabase storage file-size limit first

Report regressions in the group chat, tagging the owner of that area.

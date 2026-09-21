/**
 * Marks a Supabase Auth account's email as confirmed, by hand.
 *
 *   npx tsx scripts/confirm-email.ts <email>            # report that account's state
 *   npx tsx scripts/confirm-email.ts <email> --apply    # confirm it
 *   npx tsx scripts/confirm-email.ts --list             # every account's state
 *
 * Why this exists: Supabase's built-in email sender is rate-limited and its
 * confirmation links expire, so a tester who misses the mail (or finds it in spam
 * a day later) is locked out with "Email not confirmed" and no way back in —
 * re-sending is also rate-limited, and the account already exists so they can't
 * just sign up again. That is exactly what happened to the owner account: the
 * confirmation was sent 2026-07-25 and never clicked.
 *
 * This is deliberately a manual, one-account-at-a-time tool. It is NOT a fix for
 * broken email delivery — if signups generally can't confirm, either turn off
 * "Confirm email" in Supabase → Authentication → Providers → Email for the beta,
 * or configure real SMTP. Don't paper over that by running this for every signup.
 */
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Check .env.local')
  process.exit(1)
}

const args = process.argv.slice(2)
const apply = args.includes('--apply')
const list = args.includes('--list')
const email = args.find((a) => !a.startsWith('--'))?.toLowerCase()

if (!list && !email) {
  console.error('Usage: npx tsx scripts/confirm-email.ts <email> [--apply]')
  console.error('       npx tsx scripts/confirm-email.ts --list')
  process.exit(1)
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

/** Walks every page of listUsers — it returns 50 at a time, not the whole table. */
async function allUsers() {
  const users = []
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw new Error(`listUsers failed: ${error.message}`)
    users.push(...data.users)
    if (data.users.length < 200) return users
  }
}

async function main() {
  const users = await allUsers()

  if (list) {
    console.log(`${users.length} account(s):\n`)
    for (const u of users) {
      const state = u.email_confirmed_at ? 'confirmed  ' : 'UNCONFIRMED'
      console.log(`  ${state}  ${u.email ?? '(no email)'}`)
    }
    const stuck = users.filter((u) => !u.email_confirmed_at)
    if (stuck.length > 0) {
      console.log(
        `\n${stuck.length} account(s) cannot log in. Confirm one with:\n` +
          `  npx tsx scripts/confirm-email.ts ${stuck[0].email} --apply`,
      )
    }
    return
  }

  const user = users.find((u) => u.email?.toLowerCase() === email)

  if (!user) {
    console.error(`No account with the email ${email}. Run --list to see them all.`)
    process.exit(1)
  }

  if (user.email_confirmed_at) {
    console.log(`${user.email} is already confirmed (${user.email_confirmed_at}). Nothing to do.`)
    console.log('If login still fails, the password is wrong — use "Forgot password", not this.')
    return
  }

  console.log(`${user.email}`)
  console.log(`  confirmed:         no`)
  console.log(`  confirmation sent: ${user.confirmation_sent_at ?? 'never'}`)
  console.log(`  last sign-in:      ${user.last_sign_in_at ?? 'never'}`)

  if (!apply) {
    console.log(`\nReport only. Re-run with --apply to mark this email confirmed.`)
    return
  }

  const { error } = await admin.auth.admin.updateUserById(user.id, { email_confirm: true })
  if (error) {
    console.error(`\nFailed to confirm ${user.email}: ${error.message}`)
    process.exit(1)
  }

  console.log(`\n✅ ${user.email} is now confirmed — it can log in with its existing password.`)
  console.log('   Forgotten the password? Use "Forgot password" on the login page.')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

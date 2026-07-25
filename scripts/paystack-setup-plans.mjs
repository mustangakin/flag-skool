/**
 * One-time setup: create the four platform subscription plans in Paystack and
 * print the plan codes to paste into .env.local. Idempotent — reuses a plan if
 * one with the same name already exists.
 *
 * Amounts mirror src/lib/plans.ts (yearly = 10× monthly = 2 months free):
 *   Basic  ₦9,900/mo   →  monthly 990000 kobo  · annually 9900000 kobo
 *   Pro    ₦99,000/mo  →  monthly 9900000 kobo · annually 99000000 kobo
 *
 * Run: node scripts/paystack-setup-plans.mjs
 */
import fs from 'node:fs'

for (const line of fs.readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"\n]*)"?\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2]
}

const KEY = process.env.PAYSTACK_SECRET_KEY
if (!KEY || !KEY.startsWith('sk_') || /placeholder/i.test(KEY)) {
  console.error('PAYSTACK_SECRET_KEY is missing or a placeholder. Add your sk_test_ key to .env.local first.')
  process.exit(1)
}

const BASE = 'https://api.paystack.co'
const headers = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }

// name, amount (kobo), Paystack interval, and the env var the code should fill.
const PLANS = [
  { envVar: 'PAYSTACK_PLAN_BASIC_MONTHLY', name: 'Flag School Basic (Monthly)', amount: 990_000, interval: 'monthly' },
  { envVar: 'PAYSTACK_PLAN_BASIC_YEARLY', name: 'Flag School Basic (Yearly)', amount: 9_900_000, interval: 'annually' },
  { envVar: 'PAYSTACK_PLAN_PRO_MONTHLY', name: 'Flag School Pro (Monthly)', amount: 9_900_000, interval: 'monthly' },
  { envVar: 'PAYSTACK_PLAN_PRO_YEARLY', name: 'Flag School Pro (Yearly)', amount: 99_000_000, interval: 'annually' },
]

async function api(path, init) {
  const res = await fetch(`${BASE}${path}`, { ...init, headers })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.status) throw new Error(json?.message ?? `Paystack ${path} failed (${res.status})`)
  return json.data
}

async function findExistingPlan(name) {
  // Page through plans (test accounts have few) and match by exact name.
  const data = await api('/plan?perPage=100')
  return data.find((p) => p.name === name) ?? null
}

async function main() {
  const results = []
  for (const plan of PLANS) {
    const existing = await findExistingPlan(plan.name)
    if (existing) {
      results.push({ envVar: plan.envVar, code: existing.plan_code, reused: true })
      continue
    }
    const created = await api('/plan', {
      method: 'POST',
      body: JSON.stringify({ name: plan.name, amount: plan.amount, interval: plan.interval, currency: 'NGN' }),
    })
    results.push({ envVar: plan.envVar, code: created.plan_code, reused: false })
  }

  console.log('\n✅ Plans ready. Paste these into .env.local:\n')
  for (const r of results) {
    console.log(`${r.envVar}=${r.code}${r.reused ? '   # reused existing' : ''}`)
  }
  console.log('\nThen restart the dev server.')
}

main().catch((e) => {
  console.error('❌', e.message)
  process.exit(1)
})

'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  listPayoutBanks,
  resolveBankAccount,
  connectPayoutAccount,
  getPayoutSummary,
} from '@/actions/admin/payouts'
import { transactionFeePct } from '@/lib/plans'
import { formatNaira } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import type { CommunitySettings } from '../types'

type Bank = { name: string; code: string }
type Summary = { netEarnedKobo: number; platformFeesKobo: number; payingMembers: number }

function maskAccount(n: string | null): string {
  if (!n) return ''
  return `•••• ${n.slice(-4)}`
}

function ConnectForm({
  community,
  onDone,
}: {
  community: CommunitySettings
  onDone: () => void
}) {
  const router = useRouter()
  const [banks, setBanks] = useState<Bank[]>([])
  const [banksError, setBanksError] = useState<string | null>(null)
  const [businessName, setBusinessName] = useState(community.payoutBusinessName ?? '')
  const [bankCode, setBankCode] = useState(community.payoutBankCode ?? '')
  const [accountNumber, setAccountNumber] = useState(community.payoutAccountNumber ?? '')
  const [resolvedName, setResolvedName] = useState<string | null>(community.payoutAccountName ?? null)
  const [error, setError] = useState<string | null>(null)
  const [verifying, startVerify] = useTransition()
  const [saving, startSave] = useTransition()

  useEffect(() => {
    listPayoutBanks().then((res) => {
      if (res.success) setBanks(res.banks)
      else setBanksError(res.error)
    })
  }, [])

  const canVerify = /^\d{10}$/.test(accountNumber) && bankCode !== ''

  function verify() {
    setError(null)
    setResolvedName(null)
    startVerify(async () => {
      const res = await resolveBankAccount({ accountNumber, bankCode })
      if (res.success) setResolvedName(res.accountName)
      else setError(res.error)
    })
  }

  function save() {
    setError(null)
    startSave(async () => {
      const res = await connectPayoutAccount({ businessName, bankCode, accountNumber })
      if (res.success) {
        router.refresh()
        onDone()
      } else {
        setError(res.error)
      }
    })
  }

  return (
    <div className="space-y-5">
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-fg-muted">Business / display name</span>
        <input
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value.slice(0, 100))}
          placeholder="e.g. Flag Skool"
          className="h-11 w-full rounded-xl border border-border bg-surface-2 px-4 text-sm text-fg focus:border-accent focus:outline-none"
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-fg-muted">Bank</span>
        <select
          value={bankCode}
          onChange={(e) => {
            setBankCode(e.target.value)
            setResolvedName(null)
          }}
          className="h-11 w-full rounded-xl border border-border bg-surface-2 px-4 text-sm text-fg focus:border-accent focus:outline-none"
        >
          <option value="">{banksError ? 'Could not load banks' : 'Select your bank'}</option>
          {banks.map((b) => (
            <option key={b.code} value={b.code}>
              {b.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-fg-muted">Account number</span>
        <div className="flex gap-2">
          <input
            inputMode="numeric"
            value={accountNumber}
            onChange={(e) => {
              setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))
              setResolvedName(null)
            }}
            placeholder="0000000000"
            className="h-11 w-full rounded-xl border border-border bg-surface-2 px-4 text-sm text-fg focus:border-accent focus:outline-none"
          />
          <Button variant="secondary" onClick={verify} isLoading={verifying} disabled={!canVerify}>
            Verify
          </Button>
        </div>
        {resolvedName && (
          <p className="mt-1.5 text-sm font-semibold text-success">✓ {resolvedName}</p>
        )}
      </label>

      {error && <p className="text-sm text-danger">{error}</p>}

      <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button onClick={save} isLoading={saving} disabled={!resolvedName || businessName.trim().length < 2}>
          {community.payoutConnected ? 'Save bank' : 'Connect bank'}
        </Button>
      </div>
    </div>
  )
}

export function PayoutsTab({ community }: { community: CommunitySettings }) {
  const feePct = transactionFeePct(community.plan)
  const keepPct = Math.round((100 - feePct) * 10) / 10
  const [editing, setEditing] = useState(!community.payoutConnected)
  const [summary, setSummary] = useState<Summary | null>(null)

  useEffect(() => {
    if (community.payoutConnected) {
      getPayoutSummary().then((res) => {
        if (res.success) setSummary({ netEarnedKobo: res.netEarnedKobo, platformFeesKobo: res.platformFeesKobo, payingMembers: res.payingMembers })
      })
    }
  }, [community.payoutConnected])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-fg">Payouts</h2>
        <p className="mt-1 text-sm text-fg-muted">
          Connect a bank account to get paid when members join. You keep{' '}
          <span className="font-semibold text-fg">{keepPct}%</span> of every payment — Flag School&apos;s
          fee is {feePct}% on your {community.plan === 'pro' ? 'Pro' : 'Basic'} plan.
        </p>
      </div>

      {editing ? (
        <ConnectForm community={community} onDone={() => setEditing(false)} />
      ) : (
        <div className="space-y-5">
          <div className="rounded-card border border-border bg-surface-2 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-semibold text-fg">
                  <span className="text-success">●</span> Bank connected
                </p>
                <p className="mt-1 text-sm text-fg">{community.payoutAccountName}</p>
                <p className="text-xs text-fg-subtle">
                  {community.payoutBusinessName} · {maskAccount(community.payoutAccountNumber)}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                Edit
              </Button>
            </div>
            <p className="mt-3 border-t border-border pt-3 text-xs text-fg-subtle">
              Payments settle to this account automatically via Paystack, minus the {feePct}% platform fee.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-card border border-border bg-surface p-4">
              <p className="text-xs text-fg-subtle">Net earned</p>
              <p className="mt-1 text-xl font-bold text-fg">{formatNaira(summary?.netEarnedKobo ?? 0)}</p>
            </div>
            <div className="rounded-card border border-border bg-surface p-4">
              <p className="text-xs text-fg-subtle">Platform fees</p>
              <p className="mt-1 text-xl font-bold text-fg">{formatNaira(summary?.platformFeesKobo ?? 0)}</p>
            </div>
            <div className="rounded-card border border-border bg-surface p-4">
              <p className="text-xs text-fg-subtle">Paying members</p>
              <p className="mt-1 text-xl font-bold text-fg">{summary?.payingMembers ?? 0}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

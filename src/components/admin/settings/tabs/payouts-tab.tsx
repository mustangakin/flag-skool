'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  listPayoutBanks,
  resolveBankAccount,
  connectPayoutAccount,
  getPayoutSummary,
  type PayoutSummary,
} from '@/actions/admin/payouts'
import { transactionFeePct } from '@/lib/plans'
import { formatNaira } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Stat } from '@/components/ui/stat'
import { Badge } from '@/components/ui/badge'
import type { CommunitySettings } from '../types'
import { fieldControlClasses, fieldLabelClasses } from '@/components/ui/field'
import { CircleCheck } from 'lucide-react'

type Bank = { name: string; code: string }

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
        <span className={`${fieldLabelClasses} mb-1.5 block`}>Business / display name</span>
        <input
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value.slice(0, 100))}
          placeholder="e.g. Flag Skool"
          className={`${fieldControlClasses} h-11 w-full px-4 md:text-sm`}
        />
      </label>

      <label className="block">
        <span className={`${fieldLabelClasses} mb-1.5 block`}>Bank</span>
        <select
          value={bankCode}
          onChange={(e) => {
            setBankCode(e.target.value)
            setResolvedName(null)
          }}
          className={`${fieldControlClasses} h-11 w-full px-4 md:text-sm`}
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
        <span className={`${fieldLabelClasses} mb-1.5 block`}>Account number</span>
        <div className="flex gap-2">
          <input
            inputMode="numeric"
            value={accountNumber}
            onChange={(e) => {
              setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))
              setResolvedName(null)
            }}
            placeholder="0000000000"
            className={`${fieldControlClasses} h-11 w-full px-4 md:text-sm`}
          />
          <Button variant="secondary" onClick={verify} isLoading={verifying} disabled={!canVerify}>
            Verify
          </Button>
        </div>
        {resolvedName && (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-success">
            <CircleCheck size={16} aria-hidden />
            {resolvedName}
          </p>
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

const PAYOUT_STATUS: Record<string, { label: string; variant: 'published' | 'archived' | 'default' }> = {
  pending: { label: 'Starting', variant: 'default' },
  processing: { label: 'Sending', variant: 'default' },
  success: { label: 'Paid', variant: 'published' },
  failed: { label: 'Failed', variant: 'archived' },
  reversed: { label: 'Reversed', variant: 'archived' },
}

export function PayoutsTab({ community }: { community: CommunitySettings }) {
  const feePct = transactionFeePct(community.plan)
  const keepPct = Math.round((100 - feePct) * 10) / 10
  const [editing, setEditing] = useState(!community.payoutConnected)
  const [summary, setSummary] = useState<PayoutSummary | null>(null)

  useEffect(() => {
    // Earnings accrue even before a bank is connected, so always load them.
    getPayoutSummary().then((res) => {
      if (res.success) setSummary(res.value)
    })
  }, [community.payoutConnected])

  const holdDays = summary?.holdDays ?? 7

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-title-md text-fg">Payouts</h2>
        <p className="mt-1 text-sm text-fg-muted">
          Members pay Flag Skool, and we send your share to your bank. You keep{' '}
          <span className="font-semibold text-fg">{keepPct}%</span> of every payment minus Paystack&apos;s
          processing fee. Flag Skool&apos;s fee is {feePct}% on your {community.plan === 'pro' ? 'Pro' : 'Basic'}{' '}
          plan. A payment can be paid out {holdDays} days after it clears.
        </p>
      </div>

      {summary?.frozen && (
        <p role="status" className="rounded-card bg-danger/10 p-4 text-sm text-danger">
          Payouts are paused while Flag Skool reviews this community. Your balance is safe and is released
          if the review clears.
        </p>
      )}

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-4">
        <Stat className="bg-surface p-4" value={formatNaira(summary?.availableKobo ?? 0)} label="Ready to pay out" />
        <Stat className="bg-surface p-4" value={formatNaira(summary?.onHoldKobo ?? 0)} label={`On hold (${holdDays} days)`} />
        <Stat className="bg-surface p-4" value={formatNaira(summary?.paidOutKobo ?? 0)} label="Paid out" />
        <Stat className="bg-surface p-4" value={summary?.payingMembers ?? 0} label="Paying members" />
      </div>
      {(summary?.inFlightKobo ?? 0) > 0 && (
        <p className="text-caption text-fg-subtle">
          <span className="tabular-nums">{formatNaira(summary?.inFlightKobo ?? 0)}</span> is on its way to your bank.
        </p>
      )}

      {editing ? (
        <ConnectForm community={community} onDone={() => setEditing(false)} />
      ) : (
        <div className="rounded-card border border-border bg-surface-2 p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-semibold text-fg">
                <CircleCheck size={16} className="text-success" aria-hidden /> Bank connected
              </p>
              <p className="mt-1 text-sm text-fg">{community.payoutAccountName}</p>
              <p className="text-caption text-fg-subtle">
                {community.payoutBusinessName} · {maskAccount(community.payoutAccountNumber)}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)} disabled={summary?.frozen}>
              Edit
            </Button>
          </div>
          <p className="mt-3 border-t border-border pt-3 text-caption text-fg-subtle">
            Flag Skool sends your available balance to this account. Changing it only affects future payouts.
          </p>
        </div>
      )}

      {summary && summary.payouts.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-fg-muted">Recent payouts</h3>
          <ul className="divide-y divide-border rounded-card border border-border">
            {summary.payouts.map((p) => {
              const status = PAYOUT_STATUS[p.status] ?? { label: p.status, variant: 'default' as const }
              return (
                <li key={p.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                  <span className="text-fg-muted">{new Date(p.createdAt).toLocaleDateString('en-NG')}</span>
                  <span className="font-semibold tabular-nums text-fg">{formatNaira(p.amountKobo)}</span>
                  <Badge variant={status.variant}>{status.label}</Badge>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}

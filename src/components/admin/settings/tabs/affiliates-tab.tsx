'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateCommunitySettings } from '@/actions/admin/community-settings'
import { Button } from '@/components/ui/button'
import { ProUpgradeNotice } from '../settings-ui'
import { isProPlan } from '@/lib/plans'
import type { CommunitySettings } from '../types'

const PCT_OPTIONS = [0, 10, 20, 30, 40, 50]

export function AffiliatesTab({ community }: { community: CommunitySettings }) {
  const isPro = isProPlan(community.plan)
  const [pct, setPct] = useState(community.affiliatePct)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function save() {
    setError(null)
    setSaved(false)
    startTransition(async () => {
      const res = await updateCommunitySettings({ affiliatePct: pct })
      if (res.success) {
        setSaved(true)
        router.refresh()
      } else {
        setError(res.error)
      }
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-fg">Affiliates</h2>
        <p className="mt-1 text-sm text-fg-muted">
          Reward members who refer new paying members with a share of the revenue.
        </p>
      </div>

      {!isPro && <ProUpgradeNotice feature="Affiliates" slug={community.slug} />}

      <div className={`grid grid-cols-3 gap-2 sm:grid-cols-6 ${isPro ? '' : 'pointer-events-none opacity-50'}`}>
        {PCT_OPTIONS.map((option) => {
          const active = option === pct
          return (
            <button
              key={option}
              type="button"
              onClick={() => setPct(option)}
              className={`rounded-xl border py-3 text-center text-sm font-bold transition-colors ${
                active ? 'border-link bg-link/10 text-link ring-1 ring-link' : 'border-border text-fg-muted hover:bg-surface-2'
              }`}
            >
              {option === 0 ? 'Off' : `${option}%`}
            </button>
          )
        })}
      </div>

      <div className="rounded-card border border-dashed border-border p-4 text-sm text-fg-muted">
        {pct === 0 ? (
          <p>Affiliates are turned off. No referral commission is offered.</p>
        ) : (
          <p>
            Members earn <span className="font-semibold text-fg">{pct}%</span> of the first payment from anyone they
            refer. Referral tracking and payouts arrive with the multi-community monetization layer.
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-4 border-t border-border pt-4">
        {error && <p className="text-sm text-danger">{error}</p>}
        {saved && <p className="text-sm text-success">Saved.</p>}
        <Button onClick={save} isLoading={isPending} disabled={!isPro}>
          Save changes
        </Button>
      </div>
    </div>
  )
}

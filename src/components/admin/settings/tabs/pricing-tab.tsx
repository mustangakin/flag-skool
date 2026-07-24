'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateCommunitySettings } from '@/actions/admin/community-settings'
import { Button } from '@/components/ui/button'
import type { CommunitySettings } from '../types'

type PricingType = 'free' | 'subscription' | 'freemium' | 'tiers' | 'onetime'

const PRICING_OPTIONS: { value: PricingType; icon: string; title: string; desc: string; paid: boolean }[] = [
  { value: 'free', icon: '🎉', title: 'Free', desc: 'Anyone can join at no cost.', paid: false },
  { value: 'subscription', icon: '🔁', title: 'Subscription', desc: 'Recurring monthly membership fee.', paid: true },
  { value: 'freemium', icon: '✨', title: 'Freemium', desc: 'Free to join; charge for premium access.', paid: true },
  { value: 'tiers', icon: '🪜', title: 'Tiers', desc: 'Multiple paid levels of access.', paid: true },
  { value: 'onetime', icon: '💳', title: 'One-time', desc: 'A single payment for lifetime access.', paid: true },
]

export function PricingTab({ community }: { community: CommunitySettings }) {
  const [pricingType, setPricingType] = useState<PricingType>(
    (community.pricingType as PricingType) ?? 'free',
  )
  const [priceNaira, setPriceNaira] = useState<string>(
    community.priceKobo > 0 ? String(Math.round(community.priceKobo / 100)) : '',
  )
  const [doorsOpen, setDoorsOpen] = useState(community.doorsOpen)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const selected = PRICING_OPTIONS.find((o) => o.value === pricingType)
  const isPaid = selected?.paid ?? false

  function save() {
    setError(null)
    setSaved(false)
    const naira = Number(priceNaira)
    if (isPaid && (!Number.isFinite(naira) || naira <= 0)) {
      setError('Enter a valid price.')
      return
    }
    const priceKobo = isPaid ? Math.round(naira * 100) : 0

    startTransition(async () => {
      const result = await updateCommunitySettings({ pricingType, priceKobo, doorsOpen })
      if (result.success) {
        setSaved(true)
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-fg">Pricing</h2>
        <p className="mt-1 text-sm text-fg-muted">Choose how members pay to join your community.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {PRICING_OPTIONS.map((opt) => {
          const active = opt.value === pricingType
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setPricingType(opt.value)}
              className={`rounded-card border p-4 text-left transition-colors ${
                active ? 'border-link ring-1 ring-link' : 'border-border hover:bg-surface-2'
              }`}
            >
              <p className="font-semibold text-fg">
                {opt.icon} {opt.title}
              </p>
              <p className="mt-1 text-xs text-fg-muted">{opt.desc}</p>
            </button>
          )
        })}
      </div>

      {isPaid && (
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-fg-muted">
            Price {pricingType === 'subscription' ? '(per month)' : ''}
          </span>
          <div className="flex items-center rounded-xl border border-border bg-surface-2 focus-within:border-accent">
            <span className="pl-4 pr-2 text-sm font-semibold text-fg-subtle">₦</span>
            <input
              inputMode="numeric"
              value={priceNaira}
              onChange={(e) => setPriceNaira(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="0"
              className="h-11 w-full bg-transparent pr-4 text-sm text-fg focus:outline-none"
            />
          </div>
          <span className="mt-1 block text-xs text-fg-subtle">
            Charged in Naira via Paystack. Stored as {priceNaira ? Number(priceNaira) * 100 : 0} kobo.
          </span>
        </label>
      )}

      <div className="flex items-center justify-between gap-4 rounded-card border border-border bg-surface-2 p-4">
        <div className="min-w-0">
          <p className="font-semibold text-fg">{doorsOpen ? '🚪 Doors open' : '🔒 Doors closed'}</p>
          <p className="mt-0.5 text-sm text-fg-muted">
            {doorsOpen
              ? 'New members can join right now.'
              : 'New members cannot join until you reopen the doors.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={doorsOpen}
          onClick={() => setDoorsOpen((v) => !v)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            doorsOpen ? 'bg-accent' : 'bg-border-strong'
          }`}
        >
          <span
            className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${
              doorsOpen ? 'translate-x-5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}
      {saved && <p className="text-sm text-success">Saved.</p>}

      <div className="flex justify-end border-t border-border pt-4">
        <Button onClick={save} isLoading={isPending}>
          Save changes
        </Button>
      </div>
    </div>
  )
}

'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { updateCommunitySettings } from '@/actions/admin/community-settings'
import { CreditCard, DoorClosed, DoorOpen, ExternalLink, Gift, Landmark, Layers, Repeat, Sparkles, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ChoiceCard } from '@/components/ui/choice-card'
import { fieldAffixClasses, fieldAffixInputClasses, fieldLabelClasses } from '@/components/ui/field'
import { Toggle } from '../settings-ui'
import type { CommunitySettings } from '../types'

type PricingType = 'free' | 'subscription' | 'freemium' | 'tiers' | 'onetime'

const PRICING_OPTIONS: { value: PricingType; icon: LucideIcon; title: string; desc: string; paid: boolean }[] = [
  { value: 'free', icon: Gift, title: 'Free', desc: 'Anyone can join at no cost.', paid: false },
  { value: 'subscription', icon: Repeat, title: 'Subscription', desc: 'Recurring monthly membership fee.', paid: true },
  { value: 'freemium', icon: Sparkles, title: 'Freemium', desc: 'Free to join; charge for premium access.', paid: true },
  { value: 'tiers', icon: Layers, title: 'Tiers', desc: 'Multiple paid levels of access.', paid: true },
  { value: 'onetime', icon: CreditCard, title: 'One-time', desc: 'A single payment for lifetime access.', paid: true },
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
  const pathname = usePathname()

  const selected = PRICING_OPTIONS.find((o) => o.value === pricingType)
  const isPaid = selected?.paid ?? false
  // Paid joins split each sale to the owner's payout bank, so without one there is
  // nowhere to settle and visitors get no checkout. The action enforces this too.
  const needsPayout = isPaid && !community.payoutConnected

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
        <h2 className="text-title-md text-fg">Pricing</h2>
        <p className="mt-1 text-sm text-fg-muted">Choose how members pay to join your community.</p>
      </div>

      <div role="radiogroup" aria-label="Pricing model" className="grid gap-2 sm:grid-cols-2">
        {PRICING_OPTIONS.map((opt) => (
          <ChoiceCard
            key={opt.value}
            icon={opt.icon}
            title={opt.title}
            description={opt.desc}
            selected={opt.value === pricingType}
            onSelect={() => setPricingType(opt.value)}
          />
        ))}
      </div>

      {isPaid && (
        <label className="block">
          <span className={`${fieldLabelClasses} mb-1.5 block`}>
            Price {pricingType === 'subscription' ? '(per month)' : ''}
          </span>
          <div className={fieldAffixClasses}>
            <span className="pl-3 pr-1.5 text-fg-muted">₦</span>
            <input
              inputMode="numeric"
              value={priceNaira}
              onChange={(e) => setPriceNaira(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="0"
              className={`${fieldAffixInputClasses} pr-3`}
            />
          </div>
          <span className="mt-1.5 block text-sm text-fg-subtle">Charged in naira through Paystack.</span>
        </label>
      )}

      <div className="flex items-center justify-between gap-4 rounded-card border border-border p-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-fg-muted">
            {doorsOpen ? <DoorOpen size={16} aria-hidden /> : <DoorClosed size={16} aria-hidden />}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-fg">{doorsOpen ? 'Doors open' : 'Doors closed'}</p>
            <p className="mt-0.5 text-sm text-fg-muted">
              {doorsOpen ? 'New members can join right now.' : 'New members cannot join until you reopen the doors.'}
            </p>
          </div>
        </div>
        <Toggle checked={doorsOpen} onChange={setDoorsOpen} label="Doors open" />
      </div>

      {needsPayout && (
        <div className="flex items-start gap-3 rounded-card border border-border bg-surface-2 p-4">
          <Landmark size={16} aria-hidden className="mt-0.5 shrink-0 text-fg-muted" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-fg">Connect a payout bank to charge members</p>
            <p className="mt-0.5 text-fg-muted">
              Paystack sends your share of every sale to this bank. Until it&apos;s connected, visitors can&apos;t pay to join.
            </p>
            <Link
              href={`${pathname}?settings=payouts`}
              replace
              scroll={false}
              className="mt-2 inline-block font-semibold text-accent hover:underline"
            >
              Go to Payouts
            </Link>
          </div>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {saved && <p role="status" className="text-sm text-success">Saved.</p>}

      <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
        <a
          href={`/${community.slug}?preview=1`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-fg-muted hover:text-fg"
        >
          View as a visitor
          <ExternalLink size={14} aria-hidden />
        </a>
        <Button onClick={save} isLoading={isPending} disabled={needsPayout}>
          Save changes
        </Button>
      </div>
    </div>
  )
}

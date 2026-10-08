'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { Eye, Library, MessageSquareText, Sparkles, Tag as TagIcon, TrendingUp } from 'lucide-react'
import {
  getCohostAdminSettings,
  updateCohostSettings,
  type CohostAdminSettings,
} from '@/actions/admin/cohost'
import { TEACHING_RULES_MAX } from '@/lib/validations/cohost'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { fieldControlClasses } from '@/components/ui/field'
import { LevelSelect, SettingGroup, SettingRow, Tag, Toggle } from '../settings-ui'

/**
 * Co-Host (the AI assistant) settings in the Plugins tab: switch it on, name
 * it, give it teaching rules, choose who sees answers by default, and watch
 * this month's usage against the plan's cap.
 */
export function CohostSettings() {
  const [settings, setSettings] = useState<CohostAdminSettings | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const slug = useCommunitySlug()

  useEffect(() => {
    let active = true
    getCohostAdminSettings().then((res) => {
      if (!active) return
      if (res.success) setSettings(res.value)
      else setLoadError(res.error)
    })
    return () => {
      active = false
    }
  }, [])

  if (loadError) return <p role="alert" className="text-sm text-danger">{loadError}</p>
  if (!settings) return <Skeleton className="h-64 w-full" />

  function patch(next: Partial<CohostAdminSettings>) {
    setSaved(false)
    setSettings((s) => (s ? { ...s, ...next } : s))
  }

  function save() {
    if (!settings) return
    setError(null)
    startTransition(async () => {
      const res = await updateCohostSettings({
        enabled: settings.enabled,
        displayName: settings.displayName,
        teachingRules: settings.teachingRules,
        defaultVisibility: settings.defaultVisibility,
        allowPublicAnswers: settings.allowPublicAnswers,
        minLevelToAsk: settings.minLevelToAsk,
      })
      if (res.success) setSaved(true)
      else setError(res.error)
    })
  }

  const usagePct = Math.min(100, Math.round((settings.answersThisMonth / Math.max(1, settings.monthlyCap)) * 100))

  return (
    <section aria-labelledby="cohost-heading" className="space-y-3">
      <div className="flex items-center gap-2">
        <h3 id="cohost-heading" className="text-title-sm text-fg">Co-Host</h3>
        <Tag>AI</Tag>
      </div>
      <p className="text-sm text-fg-muted">
        Members tag <span className="font-semibold text-fg">@cohost</span> in a post or comment and get an answer
        from your lessons and posts, right under their question. It never messages anyone and never posts on its own.
      </p>
      {!settings.platformReady && (
        <p role="status" className="rounded-card border border-border bg-surface-2 px-3 py-2 text-sm text-fg-muted">
          Co-Host isn’t switched on for Flag Skool yet. Your settings save now and apply once it is.
        </p>
      )}

      <SettingGroup>
        <SettingRow icon={Sparkles} title="Turn on Co-Host" description="Let members tag the assistant in this community.">
          <Toggle checked={settings.enabled} onChange={(enabled) => patch({ enabled })} label="Turn on Co-Host" />
        </SettingRow>
        <SettingRow icon={TagIcon} title="Name" description="What members see on its answers. They still tag @cohost.">
          <input
            aria-label="Co-Host name"
            value={settings.displayName}
            maxLength={30}
            onChange={(e) => patch({ displayName: e.target.value })}
            className={`${fieldControlClasses} h-9 w-40 shrink-0 px-2 md:text-sm`}
          />
        </SettingRow>
        <SettingRow icon={Eye} title="Allow public answers" description="Askers can choose to show the answer to every member.">
          <Toggle
            checked={settings.allowPublicAnswers}
            onChange={(allowPublicAnswers) =>
              patch({ allowPublicAnswers, defaultVisibility: allowPublicAnswers ? settings.defaultVisibility : 'private' })
            }
            label="Allow public answers"
          />
        </SettingRow>
        <SettingRow icon={MessageSquareText} title="Answers are public by default" description="Off keeps answers visible only to the asker unless they share them.">
          <Toggle
            checked={settings.defaultVisibility === 'public'}
            disabled={!settings.allowPublicAnswers}
            onChange={(on) => patch({ defaultVisibility: on ? 'public' : 'private' })}
            label="Answers are public by default"
          />
        </SettingRow>
        <SettingRow icon={TrendingUp} title="Ask from level" description="Members below this level can’t tag Co-Host. Staff always can.">
          <LevelSelect value={settings.minLevelToAsk} onChange={(minLevelToAsk) => patch({ minLevelToAsk })} label="Ask from level" />
        </SettingRow>
      </SettingGroup>

      <div className="space-y-1.5">
        <label htmlFor="cohost-rules" className="text-sm font-semibold text-fg">Teaching rules</label>
        <p id="cohost-rules-hint" className="text-caption text-fg-muted">
          How Co-Host should answer in your community. For example: answer in Pidgin when asked in Pidgin; never share
          the Module 4 template; point struggling members to the Friday call.
        </p>
        <textarea
          id="cohost-rules"
          aria-describedby="cohost-rules-hint"
          rows={5}
          maxLength={TEACHING_RULES_MAX}
          value={settings.teachingRules ?? ''}
          onChange={(e) => patch({ teachingRules: e.target.value || null })}
          className={`${fieldControlClasses} px-3 py-2`}
        />
      </div>

      <div className="rounded-card border border-border px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm text-fg-muted">
            <span className="stat text-title-md tabular-nums text-fg">{settings.answersThisMonth.toLocaleString()}</span>
            {' '}of <span className="tabular-nums">{settings.monthlyCap.toLocaleString()}</span> answers this month
          </p>
          <p className="inline-flex items-center gap-1.5 text-caption text-fg-subtle">
            <Library size={14} aria-hidden />
            <span className="tabular-nums">{settings.indexedSources.toLocaleString()}</span> pages and posts indexed
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="Answers used this month"
          aria-valuenow={usagePct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2 h-1.5 overflow-hidden rounded-pill bg-surface-2"
        >
          <div className="h-full origin-left rounded-pill bg-accent" style={{ transform: `scaleX(${usagePct / 100})` }} />
        </div>
      </div>

      <p className="text-sm text-fg-muted">
        Review every question in the{' '}
        <Link href={`/${slug}/desk`} className="font-medium text-link hover:underline">
          Co-Host desk
        </Link>
        .
      </p>

      <div className="flex items-center justify-between border-y border-border py-4">
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {saved && <p role="status" className="text-sm text-success">Saved.</p>}
        <span className="flex-1" />
        <Button onClick={save} isLoading={isPending}>
          Save Co-Host
        </Button>
      </div>
    </section>
  )
}

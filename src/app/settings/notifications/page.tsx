import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { DigestToggle } from '@/components/settings/digest-toggle'
import { SettingGroup } from '@/components/admin/settings/settings-ui'

export const metadata: Metadata = { title: 'Notifications — Settings' }

const IN_APP = ['Likes', 'Comments & replies', 'New courses & lessons in your communities'] as const

export default async function NotificationsSettingsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.profile.findUnique({ where: { id: user.id }, select: { digest_opt_in: true } })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-title-lg text-fg">Notifications</h1>
        <p className="mt-1 text-sm text-fg-muted">Choose how Flag Skool keeps you posted.</p>
      </div>

      <SettingGroup label="Email">
        <DigestToggle initial={profile?.digest_opt_in ?? false} />
      </SettingGroup>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-fg-muted">In the app</h3>
        <p className="text-sm text-fg-subtle">You always get these in the bell inside each community.</p>
        <ul className="divide-y divide-border rounded-card border border-border">
          {IN_APP.map((t) => (
            <li key={t} className="flex items-center justify-between p-4">
              <span className="text-sm text-fg">{t}</span>
              <span className="inline-flex h-6 items-center rounded-md bg-success/12 px-2 text-caption font-semibold text-success">On</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

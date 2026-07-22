import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Notifications — Settings' }

const TYPES = ['New follower', 'Likes', 'Comments & replies', 'New posts'] as const

export default function NotificationsSettingsPage() {
  return (
    <div>
      <h1 className="mb-2 text-xl font-bold text-fg">Notifications</h1>
      <p className="mb-6 text-sm text-fg-muted">
        Fine-grained delivery preferences are coming soon. Today you receive in-app
        notifications for the activity below.
      </p>
      <ul className="divide-y divide-border rounded-card border border-border">
        {TYPES.map((t) => (
          <li key={t} className="flex items-center justify-between p-4">
            <span className="text-sm text-fg">{t}</span>
            <span className="rounded-pill bg-success/15 px-2.5 py-0.5 text-xs font-medium text-success">On</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

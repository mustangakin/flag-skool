import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getViewerProfile } from '@/lib/community'
import { formatNaira } from '@/lib/utils'
import { formatEventWhen } from '@/lib/dates'
import { Receipt } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'Payment history — Settings' }

export default async function PaymentHistoryPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const viewer = await getViewerProfile()
  const payments = await prisma.payment.findMany({
    where: { user_id: user.id, paystack_status: 'success' },
    orderBy: { paid_at: 'desc' },
    select: {
      id: true,
      amount_kobo: true,
      kind: true,
      paid_at: true,
      course: { select: { title: true } },
    },
  })

  return (
    <div>
      <h1 className="mb-6 text-title-lg text-fg">Payment history</h1>
      {payments.length === 0 ? (
        <div className="rounded-card border border-border">
          <EmptyState icon={Receipt} title="No payments yet" description="Receipts for memberships and courses you buy show up here." />
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border">
          {payments.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-medium text-fg">
                  {p.kind === 'membership' ? 'Community membership' : (p.course?.title ?? 'Course')}
                </p>
                <p className="text-caption text-fg-subtle">
                  {p.paid_at ? formatEventWhen(p.paid_at, viewer?.timezone ?? 'UTC') : '—'}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-fg">{formatNaira(p.amount_kobo)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

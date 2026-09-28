import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SiteHeader } from '@/components/layout/site-header'
import { getCurrentNavUser } from '@/lib/nav-user'
import { CreateFlow } from '@/components/create/create-flow'

export const metadata: Metadata = {
  title: 'Create a paid community',
  description:
    'Start your own paid community and online school on Flag Skool. Sell courses online, get paid in naira with Paystack. 14-day free trial.',
  // Logged-out visitors are redirected to /signup, so there is nothing to index.
  robots: { index: false, follow: true },
}

export default async function CreatePage() {
  const user = await getCurrentNavUser()
  // Creating a community requires an account — send guests to sign up first.
  if (!user) redirect('/signup')

  return (
    <div className="min-h-screen bg-bg">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <CreateFlow />
      </main>
    </div>
  )
}

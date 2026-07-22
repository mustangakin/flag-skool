'use server'

import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { isTheme, type Theme } from '@/lib/theme'

type SetThemeResult = { success: true } | { success: false; error: string }

/**
 * Persist the current user's theme preference to their Profile. The client also
 * writes to localStorage (read by the pre-hydration script) so the choice is
 * applied before paint; this makes it durable across devices too. A no-op
 * (still "success") for logged-out users, who rely on localStorage only.
 */
export async function setThemePreference(theme: Theme): Promise<SetThemeResult> {
  if (!isTheme(theme)) {
    return { success: false, error: 'Invalid theme' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: true }
  }

  try {
    await prisma.profile.update({
      where: { id: user.id },
      data: { theme },
    })
    return { success: true }
  } catch {
    return { success: false, error: 'Could not save theme preference' }
  }
}

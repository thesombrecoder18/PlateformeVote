import 'server-only'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import type { Locale } from '@/types'

export function onboardingClient() {
  return createServerSupabaseClient({ httpOnly: true })
}

export async function centralSession() {
  const client = await onboardingClient()
  const {
    data: { user },
  } = await client.auth.getUser()
  if (!user) return null
  const { data: active } = await client.rpc('is_platform_admin')
  return active ? { client, user } : null
}

export function onboardingPath(locale: Locale, page: string) {
  return `/${locale}/${page}` as const
}

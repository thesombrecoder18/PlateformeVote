import 'server-only'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { createAdminSupabaseClient } from '@/lib/supabase/admin'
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

// Only for selecting the sign-in path of an already verified Auth user.
// Central data and actions still use the AAL2-protected RPC.
export async function hasCentralRole(userId: string) {
  const { data, error } = await createAdminSupabaseClient()
    .from('platform_administrators')
    .select('active')
    .eq('user_id', userId)
    .eq('active', true)
    .maybeSingle()
  if (error) throw new Error('Unable to determine the account role')
  return data?.active === true
}

export function onboardingPath(locale: Locale, page: string) {
  return `/${locale}/${page}` as const
}

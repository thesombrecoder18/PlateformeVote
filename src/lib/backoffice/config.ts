import { readPublicSupabaseEnv } from '@/lib/supabase/env'
import { onboardingEnabled } from '@/lib/onboarding/config'

export function backofficeEnabled() {
  return isBackofficeSandboxEnabled() || (onboardingEnabled() && readPublicSupabaseEnv().configured)
}

export function isBackofficeSandboxEnabled() {
  if (process.env.BACKOFFICE_SANDBOX !== 'true') return false
  const { url, configured } = readPublicSupabaseEnv()
  if (!configured) return false
  try {
    const origin = new URL(url)
    return (
      (origin.protocol === 'http:' || origin.protocol === 'https:') &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname) &&
      !origin.username &&
      !origin.password
    )
  } catch {
    return false
  }
}

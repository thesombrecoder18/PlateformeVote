import 'server-only'
import { cache } from 'react'
import { onboardingEnabled } from '@/lib/onboarding/config'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { backofficeEnabled, isBackofficeSandboxEnabled } from './config'

export const getBackofficeSession = cache(async () => {
  if (!backofficeEnabled()) return { state: 'unavailable' } as const
  const client = await createServerSupabaseClient({ httpOnly: true })
  const { data, error } = await client.auth.getUser()
  if (
    error &&
    error.name !== 'AuthSessionMissingError' &&
    error.status !== 401 &&
    error.status !== 403
  ) {
    return { state: 'failed' } as const
  }
  if (!data.user) return { state: 'signed-out' } as const
  if (onboardingEnabled() || !isBackofficeSandboxEnabled()) {
    const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel()
    if (assurance.error) return { state: 'failed' } as const
    if (assurance.data.nextLevel === 'aal2' && assurance.data.currentLevel !== 'aal2')
      return { state: 'needs-mfa' } as const
  }
  return { state: 'authenticated', client, userId: data.user.id } as const
})

type ActiveSession = Extract<
  Awaited<ReturnType<typeof getBackofficeSession>>,
  { state: 'authenticated' }
>

export async function getOrganizations(session: ActiveSession) {
  // RLS filters active member organizations. The explicit membership read also
  // scopes the application if later policies expose additional organization rows.
  const { data: memberships, error } = await session.client
    .from('organization_memberships')
    .select('tenant_id, role')
    .eq('user_id', session.userId)
  if (error) throw new Error('Membership lookup failed')
  const ids = memberships
    .filter(({ role }) => role === 'organization_admin' || role === 'election_manager')
    .map(({ tenant_id }) => tenant_id)
  if (!ids.length) return []
  const { data, error: lookupError } = await session.client
    .from('organizations')
    .select('tenant_id, slug, name')
    .in('tenant_id', ids)
    .eq('status', 'active')
    .order('name')
  if (lookupError) throw new Error('Organization lookup failed')
  const roles = new Map(memberships.map(({ tenant_id, role }) => [tenant_id, role]))
  return data.map((organization) => ({ ...organization, role: roles.get(organization.tenant_id) }))
}

export const draftColumns = 'id, title, status, starts_on, ends_on, created_at, updated_at' as const

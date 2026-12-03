'use server'

import { redirect } from 'next/navigation'
import type { Route } from 'next'
import { cookies } from 'next/headers'
import { resolveLocale } from '@/lib/i18n/format'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { backofficeEnabled } from './config'
import { getBackofficeSession, getOrganizations } from './data'
import type { DraftState, LoginState } from './form-state'
import { isElectionId, isOrganizationSlug, validateDraft, workspaceSlug } from './validation'

function field(form: FormData, name: string) {
  const value = form.get(name)
  return typeof value === 'string' ? value : ''
}

export async function signIn(
  locale: string,
  _state: LoginState,
  form: FormData,
): Promise<LoginState> {
  if (!backofficeEnabled()) return { error: 'unavailable' }
  const email = field(form, 'email').trim()
  const password = field(form, 'password')
  if (!email || !password || email.length > 254 || password.length > 256)
    return { error: 'credentials' }

  const client = await createServerSupabaseClient({ httpOnly: true })
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) return { error: error.status && error.status < 500 ? 'credentials' : 'unavailable' }
  const slug = workspaceSlug(form.get('workspace'))
  redirect(`/${resolveLocale(locale)}/backoffice${slug ? '/' + slug : ''}`)
}

export async function signOut(locale: string) {
  if (backofficeEnabled()) {
    const client = await createServerSupabaseClient({ httpOnly: true })
    const { error } = await client.auth.signOut({ scope: 'local' })
    if (error && error.name !== 'AuthSessionMissingError') throw new Error('Sign-out failed')
  }
  redirect(`/${resolveLocale(locale)}/backoffice/connexion`)
}

export async function saveDraft(
  locale: string,
  slug: string,
  id: string,
  version: string | null,
  _state: DraftState,
  form: FormData,
): Promise<DraftState> {
  const values = {
    title: field(form, 'title'),
    starts: field(form, 'starts'),
    ends: field(form, 'ends'),
  }
  const base = `/${resolveLocale(locale)}/backoffice`
  if (!isElectionId(id) || !isOrganizationSlug(slug)) return { values, issue: 'denied' }
  const session = await getBackofficeSession()
  if (session.state === 'signed-out') redirect(`${base}/connexion` as Route)
  if (session.state !== 'authenticated') return { values, issue: 'unavailable' }
  const { data, errors } = validateDraft(values)
  if (Object.keys(errors).length) return { values, errors }

  try {
    const tenant = (await getOrganizations(session)).find(
      (organization) => organization.slug === slug,
    )
    if (!tenant) return { values, issue: 'denied' }

    if (version === null) {
      const { error } = await session.client
        .from('elections')
        .insert({ ...data, id, tenant_id: tenant.tenant_id })
      if (error?.code === '23505') {
        // A repeat of the same create may arrive even when its first response was lost.
        const { data: existing, error: readError } = await session.client
          .from('elections')
          .select('title, starts_on, ends_on')
          .eq('tenant_id', tenant.tenant_id)
          .eq('id', id)
          .maybeSingle()
        if (readError) return { values, issue: 'unavailable' }
        if (
          !existing ||
          existing.title !== data.title ||
          existing.starts_on !== data.starts_on ||
          existing.ends_on !== data.ends_on
        ) {
          return { values, issue: 'conflict' }
        }
      } else if (error) {
        return { values, issue: error.code === '42501' ? 'denied' : 'unavailable' }
      }
    } else {
      const { data: updated, error } = await session.client
        .from('elections')
        .update(data)
        .eq('tenant_id', tenant.tenant_id)
        .eq('id', id)
        .eq('status', 'draft')
        .eq('updated_at', version)
        .select('id')
        .maybeSingle()
      if (error) return { values, issue: error.code === '42501' ? 'denied' : 'unavailable' }
      if (!updated) return { values, issue: 'conflict' }
    }
  } catch {
    return { values, issue: 'unavailable' }
  }

  const confirmation = await cookies()
  const path = `${base}/${slug}/${id}`
  confirmation.set('pv-draft-saved', id, { path, httpOnly: true, sameSite: 'lax', maxAge: 15 })
  redirect(`${path}?saved=1` as Route)
}

'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import type { Route } from 'next'
import { cookies, headers } from 'next/headers'
import { createHash } from 'node:crypto'
import { resolveLocale } from '@/lib/i18n/format'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { createAdminSupabaseClient, readSupabaseServiceRoleKey } from '@/lib/supabase/admin'
import { sendOnboardingMail } from '@/lib/onboarding/mail'
import { backofficeEnabled } from './config'
import { getBackofficeSession, getOrganizations } from './data'
import type { DraftState, LoginState } from './form-state'
import { isElectionId, isOrganizationSlug, validateDraft, workspaceSlug } from './validation'
import { readContest, type ContestError } from './contest'
import { normalizeVoterEmail, parseVoterImport } from './voter-import'
import { readElectionRules, type RuleError } from './election-rules'
import {
  validateElectionMessage,
  type ElectionMessageKind,
  type ElectionMessageIssue,
} from './election-messages'
import { readOrganizationIdentity, type IdentityIssue } from './organization-identity'
import { readOrganizationLogo } from './organization-logo'
import { deliverElectionTestMail, electionTestMailbox } from './election-test-mail'
import { readRecoverySession, recoveryCookie, recoveryMarker, recoveryOrigin, recoveryPath, recoveryTokenPattern } from './password-recovery'

function field(form: FormData, name: string) {
  const value = form.get(name)
  return typeof value === 'string' ? value : ''
}

export async function changeBackofficePassword(
  _previous: 'saved' | 'invalid' | 'rejected' | 'unavailable' | null,
  form: FormData,
): Promise<'saved' | 'invalid' | 'rejected' | 'unavailable'> {
  const currentPassword = field(form, 'currentPassword')
  const password = field(form, 'password')
  if (
    !currentPassword || currentPassword.length > 256 ||
    password.length < 12 || new TextEncoder().encode(password).length > 72 ||
    password === currentPassword || password !== field(form, 'passwordConfirmation')
  ) return 'invalid'

  const session = await getBackofficeSession()
  if (session.state !== 'authenticated') return 'unavailable'

  const { error } = await session.client.auth.updateUser({
    password,
    current_password: currentPassword,
  })
  if (!error) return 'saved'
  return error.status && error.status < 500 ? 'rejected' : 'unavailable'
}

export async function requestBackofficeRecovery(
  locale: 'fr' | 'en',
  _previous: 'sent' | 'invalid' | 'unavailable' | null,
  form: FormData,
): Promise<'sent' | 'invalid' | 'unavailable'> {
  const email = normalizeVoterEmail(field(form, 'email'))
  if (!email) return 'invalid'
  if (!recoveryOrigin() || !backofficeEnabled() || !readSupabaseServiceRoleKey() ||
    !process.env.BREVO_API_KEY || !process.env.BREVO_SENDER_EMAIL) return 'unavailable'
  try {
    const admin = createAdminSupabaseClient()
    const digest = (value: string) => createHash('sha256').update(value).digest('hex')
    const ip = process.env.VERCEL === '1'
      ? (await headers()).get('x-vercel-forwarded-for')?.split(',')[0]?.trim()
      : null
    const origin = await admin.rpc('onboarding_allow', {
      p_scope: 'password_recovery_origin', p_subject: digest(ip || 'local'), p_limit: 12,
    })
    if (origin.data !== true) return 'sent'
    const address = await admin.rpc('onboarding_allow', {
      p_scope: 'password_recovery_email', p_subject: digest(email), p_limit: 3,
    })
    if (address.data !== true) return 'sent'
    const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email })
    const token = data?.properties?.hashed_token
    if (!error && token && recoveryTokenPattern.test(token)) {
      await sendOnboardingMail(locale, email, 'password_recovery', 'backoffice/connexion/recuperation', token)
    }
  } catch {
    // Keep the same public response for every address.
  }
  return 'sent'
}

export async function finishBackofficeRecovery(
  locale: 'fr' | 'en',
  _previous: 'invalid' | 'rejected' | 'unavailable' | null,
  form: FormData,
): Promise<'invalid' | 'rejected' | 'unavailable'> {
  if (!backofficeEnabled()) return 'unavailable'
  const password = field(form, 'password')
  if (
    password.length < 12 || new TextEncoder().encode(password).length > 72 ||
    password !== field(form, 'passwordConfirmation')
  ) return 'invalid'
  const jar = await cookies()
  const token = field(form, 'recoveryToken')
  if (token && !recoveryTokenPattern.test(token)) return 'rejected'
  const proof = token ? createHash('sha256').update(token).digest('hex') : undefined
  let client = await readRecoverySession(proof)
  if (proof) {
    if (!client) {
      const recovery = await createServerSupabaseClient({ httpOnly: true })
      const { data, error } = await recovery.auth.verifyOtp({ type: 'recovery', token_hash: token })
      if (error || !data.session) return 'rejected'
      const claims = await recovery.auth.getClaims(data.session.access_token)
      const sessionId = claims.data?.claims.session_id
      if (claims.error || !sessionId) return 'unavailable'
      jar.set(recoveryCookie, recoveryMarker(sessionId, proof, Date.now() + 900_000), {
        path: recoveryPath(locale), httpOnly: true, sameSite: 'lax',
        secure: recoveryOrigin()?.startsWith('https:') ?? true, maxAge: 900,
      })
      client = recovery
    }
  }
  if (!client) return 'unavailable'
  const { error } = await client.auth.updateUser({ password })
  if (error) return error.status && error.status < 500 ? 'rejected' : 'unavailable'
  jar.set(recoveryCookie, '', { path: recoveryPath(locale), maxAge: 0 })
  await client.auth.signOut({ scope: 'local' })
  redirect(`/${locale}/backoffice/connexion?mdp=change` as Route)
}

export async function changeOrganizationMemberRole(
  locale: 'fr' | 'en',
  slug: string,
  memberId: string,
  expected: 'organization_admin' | 'election_manager',
): Promise<'conflict' | 'unavailable' | null> {
  if (!isOrganizationSlug(slug) || !isElectionId(memberId)) return 'unavailable'
  const session = await getBackofficeSession()
  if (session.state !== 'authenticated' || session.userId === memberId) return 'unavailable'
  const organizations = await getOrganizations(session).catch(() => null)
  const organization = organizations?.find(
    (entry) => entry.slug === slug && entry.role === 'organization_admin',
  )
  if (!organization) return 'unavailable'
  const { data, error } = await session.client.rpc('change_organization_member_role', {
    p_tenant: organization.tenant_id,
    p_member: memberId,
    p_expected: expected,
    p_role: expected === 'organization_admin' ? 'election_manager' : 'organization_admin',
  })
  if (error) return 'unavailable'
  if (!data) return 'conflict'
  revalidatePath(`/${locale}/backoffice/${slug}/equipe`)
  return null
}

export type TestMailResult = 'delivered' | 'invalid' | 'unavailable'

export async function sendElectionTestMessage(
  slug: string,
  electionId: string,
  context: { election: string; organization: string },
  _previous: TestMailResult | null,
  form: FormData,
): Promise<TestMailResult> {
  const origin = electionTestMailbox()
  if (!origin || !(await getDraftEditor(slug, electionId))) return 'unavailable'
  const message = validateElectionMessage(field(form, 'subject'), field(form, 'body'))
  if (!message) return 'invalid'
  try {
    return (await deliverElectionTestMail(origin, message, context)) ? 'delivered' : 'unavailable'
  } catch {
    return 'unavailable'
  }
}

export async function updateDraftArchive(
  locale: 'fr' | 'en',
  slug: string,
  electionId: string,
  version: string,
  archive: boolean,
): Promise<'conflict' | 'unavailable' | null> {
  if (!isElectionId(electionId) || !isOrganizationSlug(slug)) return 'unavailable'
  const session = await getBackofficeSession()
  if (session.state !== 'authenticated') return 'unavailable'
  const organizations = await getOrganizations(session).catch(() => null)
  const tenant = organizations?.find((entry) => entry.slug === slug)
  if (!tenant) return 'unavailable'
  const { data, error } = await session.client.rpc('set_election_draft_archive', {
    p_election: electionId,
    p_tenant: tenant.tenant_id,
    p_version: version,
    p_archive: archive,
  })
  if (error) return 'unavailable'
  if (!data) return 'conflict'
  const path = `/${locale}/backoffice/${slug}/${electionId}`
  revalidatePath(path)
  revalidatePath(`/${locale}/backoffice/${slug}`)
  redirect(path as Route)
}

export async function saveOrganizationIdentity(
  locale: 'fr' | 'en',
  slug: string,
  version: string | null,
  _result: IdentityIssue | 'saved' | null,
  form: FormData,
): Promise<IdentityIssue | 'saved'> {
  if (!isOrganizationSlug(slug)) return 'unavailable'
  const values = readOrganizationIdentity(form)
  if (!values) return 'invalid'
  const session = await getBackofficeSession()
  if (session.state !== 'authenticated') return 'unavailable'
  const organizations = await getOrganizations(session).catch(() => null)
  const organization = organizations?.find(
    (entry) => entry.slug === slug && entry.role === 'organization_admin',
  )
  if (!organization) return 'unavailable'
  const upload = await readOrganizationLogo(form)
  if (upload.error) return 'invalid'
  const update = upload.logo === undefined ? values : { ...values, logo_png: upload.logo }
  const branding = session.client.from('organization_branding')
  const result =
    version === null
      ? await branding
          .insert({ ...update, tenant_id: organization.tenant_id })
          .select('updated_at')
          .single()
      : await branding
          .update(update)
          .eq('tenant_id', organization.tenant_id)
          .eq('updated_at', version)
          .select('updated_at')
          .maybeSingle()
  if (result.error) return result.error.code === '23505' ? 'conflict' : 'unavailable'
  if (!result.data) return 'conflict'
  revalidatePath(`/${locale}/backoffice/${slug}`, 'page')
  revalidatePath(`/${locale}/backoffice/${slug}/identite`)
  return 'saved'
}

async function getDraftEditor(slug: string, electionId: string) {
  if (!isOrganizationSlug(slug) || !isElectionId(electionId)) return null
  const session = await getBackofficeSession()
  if (session.state !== 'authenticated') return null
  const organizations = await getOrganizations(session).catch(() => null)
  const tenant = organizations?.find((entry) => entry.slug === slug)
  if (!tenant) return null
  const election = await session.client
    .from('elections')
    .select('id')
    .eq('id', electionId)
    .eq('tenant_id', tenant.tenant_id)
    .eq('status', 'draft')
    .maybeSingle()
  return election.data && !election.error ? session.client : null
}

export async function duplicateElectionDraft(
  locale: 'fr' | 'en',
  slug: string,
  source: string,
  destination: string,
  _result: 'invalid' | 'unavailable' | 'conflict' | null,
  form: FormData,
): Promise<'invalid' | 'unavailable' | 'conflict'> {
  const title = field(form, 'title').trim()
  if (!title || title.length > 160 || !isElectionId(destination) || destination === source)
    return 'invalid'
  const client = await getDraftEditor(slug, source)
  if (!client) return 'unavailable'
  const { data, error } = await client.rpc('duplicate_election_draft', {
    p_source: source,
    p_destination: destination,
    p_title: title,
  })
  if (error) return 'unavailable'
  if (!data) return 'conflict'
  redirect(`/${locale}/backoffice/${slug}/${destination}` as Route)
}

export async function saveElectionIdentity(
  locale: 'fr' | 'en',
  slug: string,
  electionId: string,
  version: string,
  _result: IdentityIssue | 'saved' | null,
  form: FormData,
): Promise<IdentityIssue | 'saved'> {
  const values = readOrganizationIdentity(form)
  if (!values) return 'invalid'
  const client = await getDraftEditor(slug, electionId)
  if (!client) return 'unavailable'
  const { data, error } = await client
    .from('elections')
    .update({
      brand_name: values.display_name,
      brand_accent_color: values.accent_color,
      brand_support_email: values.support_email,
    })
    .eq('id', electionId)
    .eq('status', 'draft')
    .eq('updated_at', version)
    .select('id')
    .maybeSingle()
  if (error) return 'unavailable'
  if (!data) return 'conflict'
  revalidatePath(`/${locale}/backoffice/${slug}/${electionId}`)
  return 'saved'
}

export async function saveElectionMessage(
  locale: 'fr' | 'en',
  slug: string,
  electionId: string,
  messageLocale: 'fr' | 'en',
  kind: ElectionMessageKind,
  revision: number | null,
  _result: ElectionMessageIssue | 'saved' | null,
  form: FormData,
): Promise<ElectionMessageIssue | 'saved'> {
  const values = validateElectionMessage(field(form, 'subject'), field(form, 'body'))
  if (!values) return 'invalid'
  const client = await getDraftEditor(slug, electionId)
  if (!client) return 'unavailable'
  const messages = client.from('election_messages')
  const result =
    revision === null
      ? await messages
          .insert({ ...values, election_id: electionId, locale: messageLocale, kind })
          .select('revision')
          .single()
      : await messages
          .update(values)
          .eq('election_id', electionId)
          .eq('locale', messageLocale)
          .eq('kind', kind)
          .eq('revision', revision)
          .select('revision')
          .maybeSingle()
  if (result.error) return result.error.code === '23505' ? 'conflict' : 'unavailable'
  if (!result.data) return 'conflict'
  revalidatePath(`/${locale}/backoffice/${slug}/${electionId}`)
  return 'saved'
}

export async function applyElectionTemplate(
  locale: string,
  slug: string,
  electionId: string,
  _issue: 'conflict' | 'unavailable' | null,
  form: FormData,
): Promise<'conflict' | 'unavailable' | null> {
  const template = form.get('template')
  if (template !== 'office' && template !== 'board' && template !== 'yes_no') return 'unavailable'
  const client = await getDraftEditor(slug, electionId)
  if (!client) return 'unavailable'
  const { data, error } = await client.rpc('apply_election_template', {
    p_election: electionId,
    p_template: template,
    p_locale: resolveLocale(locale),
  })
  if (error) return error.code === '23505' ? 'conflict' : 'unavailable'
  if (!data) return 'conflict'
  redirect(`/${resolveLocale(locale)}/backoffice/${slug}/${electionId}#ballot` as Route)
}

export type VoterImportResult =
  | { error: 'empty' | 'invalid' | 'limit' | 'unavailable' }
  | { added: number; skipped: number }

export type VoterSearchResult =
  | { error: 'invalid' | 'unavailable' }
  | { rows: { id: string; email: string; eligible: boolean; page: number }[] }

export async function findDraftVoters(
  slug: string,
  electionId: string,
  tenantId: string,
  _previous: VoterSearchResult | null,
  form: FormData,
): Promise<VoterSearchResult> {
  const query = field(form, 'query').trim()
  if (query.length < 2 || query.length > 254) return { error: 'invalid' }
  const client = await getDraftEditor(slug, electionId)
  if (!client) return { error: 'unavailable' }
  const { data, error } = await client.rpc('find_election_draft_voters', {
    p_election: electionId,
    p_tenant: tenantId,
    p_query: query,
  })
  return error ? { error: 'unavailable' } : { rows: data }
}

export type VoterAddressResult = 'saved' | 'invalid' | 'duplicate' | 'conflict' | 'unavailable'

export async function updateVoterAddress(
  locale: 'fr' | 'en',
  slug: string,
  electionId: string,
  voterId: string,
  revision: number,
  _previous: VoterAddressResult | null,
  form: FormData,
): Promise<VoterAddressResult> {
  const email = normalizeVoterEmail(field(form, 'email'))
  if (!email || !isElectionId(voterId)) return 'invalid'
  const client = await getDraftEditor(slug, electionId)
  if (!client) return 'unavailable'
  const { data, error } = await client
    .from('election_voters')
    .update({ email })
    .eq('id', voterId)
    .eq('election_id', electionId)
    .eq('revision', revision)
    .select('id')
    .maybeSingle()
  if (error) return error.code === '23505' ? 'duplicate' : 'unavailable'
  if (!data) return 'conflict'
  revalidatePath(`/${locale}/backoffice/${slug}/${electionId}`)
  return 'saved'
}

export async function saveElectionRules(
  locale: string,
  slug: string,
  electionId: string,
  version: string,
  _error: RuleError | null,
  form: FormData,
): Promise<RuleError | null> {
  const values = readElectionRules(form)
  if (!values) return 'invalid'
  const client = await getDraftEditor(slug, electionId)
  if (!client) return 'unavailable'
  const { data, error } = await client
    .from('elections')
    .update(values)
    .eq('id', electionId)
    .eq('status', 'draft')
    .eq('updated_at', version)
    .select('id')
    .maybeSingle()
  if (error) return 'unavailable'
  if (!data) return 'conflict'
  const path = `/${resolveLocale(locale)}/backoffice/${slug}/${electionId}`
  const jar = await cookies()
  jar.set('pv-rules-saved', electionId, { path, httpOnly: true, sameSite: 'lax', maxAge: 15 })
  redirect(`${path}?regles=1#rules` as Route)
}

export async function importVoters(
  locale: string,
  slug: string,
  electionId: string,
  _previous: VoterImportResult | null,
  form: FormData,
): Promise<VoterImportResult> {
  const parsed = parseVoterImport(field(form, 'addresses'))
  if (parsed.error) return { error: parsed.error }
  const client = await getDraftEditor(slug, electionId)
  if (!client) return { error: 'unavailable' }
  const { data, error } = await client
    .from('election_voters')
    .upsert(
      parsed.emails.map((email) => ({ election_id: electionId, email })),
      { onConflict: 'election_id,email', ignoreDuplicates: true },
    )
    .select('id')
  if (error || !data) return { error: 'unavailable' }
  revalidatePath(`/${resolveLocale(locale)}/backoffice/${slug}/${electionId}`)
  return { added: data.length, skipped: parsed.emails.length + parsed.duplicates - data.length }
}

export async function setVoterEligibility(
  locale: string,
  slug: string,
  electionId: string,
  voterId: string,
  revision: number,
  eligible: boolean,
): Promise<'conflict' | 'unavailable' | null> {
  if (!isElectionId(voterId)) return 'unavailable'
  const client = await getDraftEditor(slug, electionId)
  if (!client) return 'unavailable'
  const { data, error } = await client
    .from('election_voters')
    .update({ eligible })
    .eq('id', voterId)
    .eq('election_id', electionId)
    .eq('revision', revision)
    .select('id')
    .maybeSingle()
  if (error) return 'unavailable'
  if (!data) return 'conflict'
  revalidatePath(`/${resolveLocale(locale)}/backoffice/${slug}/${electionId}`)
  return null
}

export async function saveContest(
  locale: string,
  slug: string,
  electionId: string,
  contestId: string,
  revision: number | null,
  _error: ContestError | null,
  form: FormData,
): Promise<ContestError | null> {
  const path = `/${resolveLocale(locale)}/backoffice/${slug}/${electionId}`
  if (!isOrganizationSlug(slug) || !isElectionId(electionId) || !isElectionId(contestId))
    return 'invalid'
  const removing = form.get('operation') === 'remove'
  const values = readContest(form)
  if (removing ? revision === null : !values) return 'invalid'
  const client = await getDraftEditor(slug, electionId)
  if (!client) return 'unavailable'
  const contests = client.from('election_contests')
  const result =
    revision === null && values
      ? await contests
          .insert({ ...values, id: contestId, election_id: electionId })
          .select('id')
          .single()
      : await (removing ? contests.delete() : contests.update(values ?? {}))
          .eq('election_id', electionId)
          .eq('id', contestId)
          .eq('revision', revision ?? 0)
          .select('id')
          .maybeSingle()
  if (result.error) return result.error.code === '23505' ? 'positionUsed' : 'unavailable'
  if (!result.data) return 'conflict'
  redirect(`${path}#ballot` as Route)
}

export type ChoiceError = 'invalid' | 'duplicate' | 'unavailable' | 'conflict'

export async function saveChoice(
  locale: string,
  slug: string,
  electionId: string,
  contestId: string,
  choiceId: string,
  revision: number | null,
  _error: ChoiceError | null,
  form: FormData,
): Promise<ChoiceError | null> {
  if (!isElectionId(contestId) || !isElectionId(choiceId)) return 'invalid'
  const removing = form.get('operation') === 'remove'
  const title = field(form, 'title').trim()
  const description = field(form, 'description').trim()
  const order = field(form, 'position')
  if (
    removing
      ? revision === null
      : !title ||
        title.length > 160 ||
        description.length > 2000 ||
        !/^(?:[1-9][0-9]?|100)$/.test(order)
  )
    return 'invalid'

  const client = await getDraftEditor(slug, electionId)
  if (!client) return 'unavailable'
  const contest = await client
    .from('election_contests')
    .select('id')
    .eq('id', contestId)
    .eq('election_id', electionId)
    .maybeSingle()
  if (contest.error || !contest.data) return 'unavailable'

  const values = { title, description, position: Number(order) }
  const choices = client.from('election_choices')
  const result =
    revision === null
      ? await choices
          .insert({ ...values, id: choiceId, contest_id: contestId })
          .select('id')
          .single()
      : await (removing ? choices.delete() : choices.update(values))
          .eq('contest_id', contestId)
          .eq('id', choiceId)
          .eq('revision', revision)
          .select('id')
          .maybeSingle()
  if (result.error) return result.error.code === '23505' ? 'duplicate' : 'unavailable'
  if (!result.data) return 'conflict'
  redirect(
    `/${resolveLocale(locale)}/backoffice/${slug}/${electionId}?poste=${contestId}#contest-${contestId}` as Route,
  )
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

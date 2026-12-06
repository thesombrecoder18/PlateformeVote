'use server'

import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { Route } from 'next'
import { headers, cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createAdminSupabaseClient } from '@/lib/supabase/admin'
import { resolveLocale } from '@/lib/i18n/format'
import { workspaceSlug } from '@/lib/backoffice/validation'
import { getBackofficeSession, getOrganizations } from '@/lib/backoffice/data'
import { isBackofficeSandboxEnabled } from '@/lib/backoffice/config'
import { onboardingEnabled } from './config'
import { sendOnboardingMail } from './mail'
import { centralSession, onboardingClient, onboardingPath } from './session'

const tokenPattern = /^[a-f0-9]{48}$/
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const pendingInvite = 'pv-pending-invitation'

function field(form: FormData, name: string) {
  const value = form.get(name)
  return typeof value === 'string' ? value.trim() : ''
}

function digest(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

function token() {
  return randomBytes(24).toString('hex')
}

async function allowed(scope: string, subject: string, limit: number) {
  const { data } = await createAdminSupabaseClient().rpc('onboarding_allow', {
    p_scope: scope,
    p_subject: digest(subject),
    p_limit: limit,
  })
  return data === true
}

async function originAllowed(scope: string, limit: number) {
  const request = await headers()
  const ip = process.env.VERCEL === '1' ? request.get('x-vercel-forwarded-for') : null
  return allowed(scope, ip?.split(',')[0]?.trim() || 'local', limit)
}

export type OnboardingState = {
  notice?: 'invalid' | 'failed' | 'sent' | 'saved' | 'confirmed' | 'limited' | 'mailFailed'
  factor?: { id: string; qr: string; secret: string }
}

export async function requestWorkspace(
  localeInput: string,
  _: OnboardingState,
  form: FormData,
): Promise<OnboardingState> {
  if (!onboardingEnabled()) return { notice: 'failed' }
  const locale = resolveLocale(localeInput)
  const email = field(form, 'email').toLowerCase()
  const contact = field(form, 'contact')
  const organization = field(form, 'organization')
  const details = field(form, 'details')
  const file = form.get('document')
  const document = file instanceof File && file.size > 0 ? file : null
  if (
    !emailPattern.test(email) ||
    email.length > 254 ||
    contact.length < 2 ||
    contact.length > 120 ||
    organization.length < 2 ||
    organization.length > 160 ||
    details.length > 4000
  ) {
    return { notice: 'invalid' }
  }
  if (
    document &&
    (document.type !== 'application/pdf' ||
      document.size > 1_048_576 ||
      (await document.slice(0, 5).text()) !== '%PDF-')
  )
    return { notice: 'invalid' }
  if (!(await originAllowed('request_origin', 12)) || !(await allowed('request_email', email, 3))) {
    return { notice: 'limited' }
  }
  const client = createAdminSupabaseClient()
  const id = randomUUID()
  const code = token()
  const document_path = document ? `${id}/document.pdf` : null
  const storage = client.storage.from('workspace-documents')
  if (document && document_path) {
    const { error } = await storage.upload(document_path, document, {
      contentType: 'application/pdf',
    })
    if (error) return { notice: 'failed' }
  }
  const { error } = await client.from('workspace_requests').insert({
    id,
    email,
    contact,
    organization,
    details,
    locale,
    verification_hash: digest(code),
    document_path,
  })
  if (error) {
    if (document_path) await storage.remove([document_path])
    return { notice: 'failed' }
  }
  return {
    notice: (await sendOnboardingMail(locale, email, 'verify', 'confirmer-demande', code))
      ? 'sent'
      : 'mailFailed',
  }
}

export async function confirmRequest(_: OnboardingState, form: FormData): Promise<OnboardingState> {
  if (!onboardingEnabled()) return { notice: 'failed' }
  const code = field(form, 'code').toLowerCase()
  if (!tokenPattern.test(code)) return { notice: 'invalid' }
  if (!(await originAllowed('confirm_origin', 20))) return { notice: 'limited' }
  const client = createAdminSupabaseClient()
  const details = field(form, 'details')
  const result = details
    ? await client.rpc('supplement_workspace_request', { p_hash: digest(code), p_details: details })
    : await client.rpc('confirm_workspace_request', { p_hash: digest(code) })
  return { notice: result.error ? 'failed' : result.data ? 'confirmed' : 'invalid' }
}

async function readInvitation(code: string) {
  const client = createAdminSupabaseClient()
  const { data } = await client
    .from('workspace_invitations')
    .select('email')
    .eq('code_hash', digest(code))
    .is('consumed_at', null)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()
  return data
}

async function sendInvitation(
  locale: ReturnType<typeof resolveLocale>,
  email: string,
  code: string,
  organization?: string,
  activationMessage: 'workspace_approved' | 'team_invitation' = 'workspace_approved',
) {
  const admin = createAdminSupabaseClient()
  const activation = organization ? await generateActivationCode(email, code) : null
  const sent = organization
    ? Boolean(
        activation &&
          (await sendOnboardingMail(
            locale,
            email,
            activationMessage,
            'activation',
            activation,
            organization,
            code,
          )),
      )
    : await sendOnboardingMail(locale, email, 'invitation', 'invitation', code)
  await admin
    .from('workspace_invitations')
    .update({ delivery: sent ? 'accepted' : 'failed' })
    .eq('code_hash', digest(code))
  return sent
}

export type TeamInviteResult = 'sent' | 'invalid' | 'unavailable' | 'mailFailed'

export async function inviteOrganizationManager(
  localeInput: string,
  slug: string,
  _previous: TeamInviteResult | null,
  form: FormData,
): Promise<TeamInviteResult> {
  if (!onboardingEnabled() || isBackofficeSandboxEnabled()) return 'unavailable'
  const email = field(form, 'email').toLowerCase()
  if (!emailPattern.test(email) || email.length > 254) return 'invalid'
  const session = await getBackofficeSession()
  if (session.state !== 'authenticated') return 'unavailable'
  const organizations = await getOrganizations(session).catch(() => null)
  const target = organizations?.find(
    (entry) => entry.slug === slug && entry.role === 'organization_admin',
  )
  if (!target) return 'unavailable'
  const code = token()
  const { data, error } = await session.client.rpc('invite_organization_manager', {
    p_tenant: target.tenant_id,
    p_email: email,
    p_hash: digest(code),
  })
  if (!data || error) return 'unavailable'
  return (await sendInvitation(
    resolveLocale(localeInput),
    email,
    code,
    target.name,
    'team_invitation',
  ))
    ? 'sent'
    : 'mailFailed'
}

async function generateActivationCode(email: string, code: string) {
  const admin = createAdminSupabaseClient()
  let result = await admin.auth.admin.generateLink({ type: 'invite', email })
  if (result.error?.code === 'email_exists' || result.error?.code === 'user_already_exists') {
    result = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  }
  if (result.error || !result.data.properties?.hashed_token) return null
  const type = result.data.properties.verification_type === 'invite' ? 'invite' : 'email'
  return [code, type, result.data.properties.hashed_token].join('.')
}

async function finishInvitation(localeInput: string, code: string) {
  const locale = resolveLocale(localeInput)
  const client = await onboardingClient()
  const { data } = await client.rpc('accept_workspace_invitation', { p_hash: digest(code) })
  if (!data) return { notice: 'invalid' } as const
  const store = await cookies()
  store.delete(pendingInvite)
  redirect(onboardingPath(locale, data === 'administration' ? data : `backoffice/${data}`))
}

export async function useInvitation(
  localeInput: string,
  _: OnboardingState,
  form: FormData,
): Promise<OnboardingState> {
  if (!onboardingEnabled()) return { notice: 'failed' }
  const locale = resolveLocale(localeInput)
  const code = field(form, 'code').toLowerCase()
  if (!tokenPattern.test(code)) return { notice: 'invalid' }
  if (!(await originAllowed('invite_origin', 20))) return { notice: 'limited' }
  const client = await onboardingClient()
  const {
    data: { user },
  } = await client.auth.getUser()
  if (user) return finishInvitation(locale, code)
  const invitation = await readInvitation(code)
  if (!invitation) return { notice: 'invalid' }
  if (!(await allowed('invitation_email', invitation.email, 4))) return { notice: 'limited' }
  const value = await generateActivationCode(invitation.email, code)
  if (!value) return { notice: 'failed' }
  return {
    notice: (await sendOnboardingMail(locale, invitation.email, 'activate', 'activation', value))
      ? 'sent'
      : 'mailFailed',
  }
}

export async function verifyActivation(
  localeInput: string,
  _: OnboardingState,
  form: FormData,
): Promise<OnboardingState> {
  if (!onboardingEnabled()) return { notice: 'failed' }
  const locale = resolveLocale(localeInput)
  const [code, type, token_hash, extra] = field(form, 'code').split('.')
  if (
    extra ||
    !tokenPattern.test(code) ||
    (type !== 'invite' && type !== 'email') ||
    !token_hash ||
    !/^[a-zA-Z0-9_-]{20,256}$/.test(token_hash)
  )
    return { notice: 'invalid' }
  if (!(await originAllowed('activation_origin', 20))) return { notice: 'limited' }
  const invitation = await readInvitation(code)
  if (!invitation) return { notice: 'invalid' }
  const client = await onboardingClient()
  const { data, error } = await client.auth.verifyOtp({ type, token_hash })
  if (error || data.user?.email?.toLowerCase() !== invitation.email) {
    if (data.session) await client.auth.signOut({ scope: 'local' })
    return { notice: 'invalid' }
  }
  if (type === 'email') return finishInvitation(locale, code)
  const store = await cookies()
  store.set(pendingInvite, code, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 900,
    path: '/',
  })
  redirect(onboardingPath(locale, 'mot-de-passe'))
}

export async function setInvitationPassword(
  locale: string,
  _: OnboardingState,
  form: FormData,
): Promise<OnboardingState> {
  if (!onboardingEnabled()) return { notice: 'failed' }
  const code = (await cookies()).get(pendingInvite)?.value
  const password = form.get('password')
  if (
    !code ||
    !tokenPattern.test(code) ||
    typeof password !== 'string' ||
    password.length < 12 ||
    password.length > 72 ||
    password !== form.get('passwordConfirmation')
  )
    return { notice: 'invalid' }
  const invitation = await readInvitation(code)
  const client = await onboardingClient()
  const {
    data: { user },
  } = await client.auth.getUser()
  if (!user || !invitation || user.email?.toLowerCase() !== invitation.email)
    return { notice: 'invalid' }
  const { error } = await client.auth.updateUser({ password })
  if (error) return { notice: 'failed' }
  return finishInvitation(locale, code)
}

export async function reviewRequest(
  localeInput: string,
  id: string,
  _: OnboardingState,
  form: FormData,
): Promise<OnboardingState> {
  if (!onboardingEnabled() || !uuidPattern.test(id)) return { notice: 'invalid' }
  const session = await centralSession()
  if (!session) return { notice: 'invalid' }
  const decision = field(form, 'decision')
  const reason = field(form, 'reason')
  if (
    !['under_review', 'needs_information', 'approve', 'reject', 'resend'].includes(decision) ||
    reason.length > 2000
  )
    return { notice: 'invalid' }
  const code = token()
  const { data: request } = await session.client
    .from('workspace_requests')
    .select('locale, organization')
    .eq('id', id)
    .maybeSingle()
  if (!request) return { notice: 'invalid' }
  const { data, error } = await session.client.rpc('review_workspace_request', {
    p_id: id,
    p_action: decision === 'reject' ? 'rejected' : decision,
    p_reason: reason,
    p_hash: digest(code),
  })
  if (error || !data) return { notice: error ? 'failed' : 'invalid' }
  const locale = request?.locale ?? resolveLocale(localeInput)
  if (decision === 'approve' || decision === 'resend') {
    if (!(await sendInvitation(locale, data, code, request.organization)))
      return { notice: 'mailFailed' }
  }
  if (decision === 'needs_information' || decision === 'reject') {
    const sent =
      decision === 'needs_information'
        ? await sendOnboardingMail(
            locale,
            data,
            'needs_information',
            'completer-demande',
            code,
            reason,
          )
        : await sendOnboardingMail(locale, data, 'rejected', null, reason)
    if (!sent) return { notice: 'mailFailed' }
  }
  return { notice: 'saved' }
}

export async function manageAdministrator(
  localeInput: string,
  _: OnboardingState,
  form: FormData,
): Promise<OnboardingState> {
  if (!onboardingEnabled()) return { notice: 'failed' }
  const session = await centralSession()
  if (!session) return { notice: 'invalid' }
  const user = field(form, 'user')
  const email = field(form, 'email').toLowerCase()
  if (user ? !uuidPattern.test(user) : !emailPattern.test(email) || email.length > 254)
    return { notice: 'invalid' }
  const code = token()
  const { data, error } = await session.client.rpc('change_platform_admin', {
    p_email: user ? null : email,
    p_user: user || null,
    p_hash: user ? null : digest(code),
  })
  if (!data || error) return { notice: error ? 'failed' : 'invalid' }
  if (!user && !(await sendInvitation(resolveLocale(localeInput), email, code))) {
    return { notice: 'mailFailed' }
  }
  return { notice: 'saved' }
}

export async function saveProfile(_: OnboardingState, form: FormData): Promise<OnboardingState> {
  if (!onboardingEnabled()) return { notice: 'failed' }
  const session = await centralSession()
  const name = field(form, 'name')
  if (!session || name.length < 2 || name.length > 120) return { notice: 'invalid' }
  const { error } = await session.client.auth.updateUser({ data: { display_name: name } })
  return { notice: error ? 'failed' : 'saved' }
}

export async function signIntoCentral(
  locale: string,
  _: OnboardingState,
  form: FormData,
): Promise<OnboardingState> {
  if (!onboardingEnabled()) return { notice: 'failed' }
  const email = field(form, 'email')
  const password = form.get('password')
  if (
    !emailPattern.test(email) ||
    email.length > 254 ||
    typeof password !== 'string' ||
    password.length === 0 ||
    password.length > 256
  )
    return { notice: 'invalid' }
  const client = await onboardingClient()
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) return { notice: 'invalid' }
  redirect(onboardingPath(resolveLocale(locale), 'administration'))
}

export async function signOutOnboarding(locale: string, destination: string) {
  if (onboardingEnabled()) {
    const client = await onboardingClient()
    await client.auth.signOut({ scope: 'local' })
  }
  redirect(
    onboardingPath(
      resolveLocale(locale),
      destination === 'administration' ? destination : 'invitation',
    ),
  )
}

export async function downloadDocument(id: string, _: OnboardingState): Promise<OnboardingState> {
  if (!onboardingEnabled() || !uuidPattern.test(id)) return { notice: 'invalid' }
  const session = await centralSession()
  if (!session) return { notice: 'invalid' }
  const { data: path } = await session.client.rpc('access_workspace_document', { p_id: id })
  if (!path) return { notice: 'invalid' }
  const { data, error } = await createAdminSupabaseClient()
    .storage.from('workspace-documents')
    .createSignedUrl(path, 30, { download: true })
  if (error || !data?.signedUrl) return { notice: 'failed' }
  redirect(data.signedUrl as Route)
}

export async function beginMfa(_: OnboardingState): Promise<OnboardingState> {
  if (!onboardingEnabled()) return { notice: 'failed' }
  const client = await onboardingClient()
  const {
    data: { user },
  } = await client.auth.getUser()
  if (!user) return { notice: 'invalid' }
  const { data: factors } = await client.auth.mfa.listFactors()
  if (!factors || factors.totp.length) return { notice: 'invalid' }
  for (const factor of factors.all) {
    if (factor.factor_type !== 'totp' || factor.status !== 'unverified') continue
    const { error } = await client.auth.mfa.unenroll({ factorId: factor.id })
    if (error) return { notice: 'failed' }
  }
  const { data, error } = await client.auth.mfa.enroll({
    factorType: 'totp',
    issuer: 'PlateformeVote',
  })
  return error || !data
    ? { notice: 'failed' }
    : {
        factor: { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret },
      }
}

export async function verifyMfa(
  localeInput: string,
  _: OnboardingState,
  form: FormData,
): Promise<OnboardingState> {
  if (!onboardingEnabled()) return { notice: 'failed' }
  const locale = resolveLocale(localeInput)
  const factorId = field(form, 'factor')
  const code = field(form, 'code')
  if (!uuidPattern.test(factorId) || !/^\d{6}$/.test(code)) return { notice: 'invalid' }
  const client = await onboardingClient()
  const { error } = await client.auth.mfa.challengeAndVerify({ factorId, code })
  if (error) return { notice: 'invalid' }
  const target = field(form, 'destination')
  if (target === 'administration') {
    const { data } = await client.rpc('is_platform_admin')
    if (data) redirect(onboardingPath(locale, 'administration'))
  }
  const slug = target.startsWith('backoffice/')
    ? workspaceSlug(target.slice('backoffice/'.length))
    : undefined
  redirect(onboardingPath(locale, slug ? `backoffice/${slug}` : 'backoffice'))
}

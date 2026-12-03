import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { SiteHeader } from '@/components/site-shell'
import { OnboardingForm } from '@/components/onboarding/forms'
import {
  downloadDocument,
  manageAdministrator,
  reviewRequest,
  saveProfile,
  signIntoCentral,
  signOutOnboarding,
} from '@/lib/onboarding/actions'
import { onboardingEnabled } from '@/lib/onboarding/config'
import { onboardingCopy } from '@/lib/onboarding/copy'
import { onboardingClient } from '@/lib/onboarding/session'
import { formatDateTime, resolveLocale } from '@/lib/i18n/format'
import '@/styles/onboarding.css'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ tab?: string; page?: string }>
}

export default async function AdministrationPage({ params, searchParams }: Props) {
  if (!onboardingEnabled()) notFound()
  const locale = resolveLocale((await params).locale)
  const copy = onboardingCopy(locale)
  const client = await onboardingClient()
  const {
    data: { user },
  } = await client.auth.getUser()
  const base = `/${locale}/administration` as const
  if (!user)
    return (
      <>
        <SiteHeader locale={locale} page="home" localizedPath="administration" />
        <main id="content" className="site-wrap onboarding-page">
          <h1>{copy.admin}</h1>
          <OnboardingForm
            copy={copy}
            action={signIntoCentral.bind(null, locale)}
            submit={copy.login}
          >
            <label>
              {copy.email}
              <input type="email" name="email" autoComplete="username" required />
            </label>
            <label>
              {copy.password}
              <input type="password" name="password" autoComplete="current-password" required />
            </label>
          </OnboardingForm>
        </main>
      </>
    )
  const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel()
  if (assurance.error) throw new Error('Unable to verify assurance level')
  if (assurance.data.currentLevel !== 'aal2')
    redirect(`/${locale}/securite?destination=administration`)
  const { data: active, error } = await client.rpc('is_platform_admin')
  if (error) throw new Error('Unable to verify administrator role')
  const query = await searchParams
  const tab = query.tab === 'administrateurs' ? 'administrateurs' : 'demandes'
  const page = /^\d{1,4}$/.test(query.page ?? '') ? Math.max(1, Number(query.page)) : 1
  const offset = (page - 1) * 20
  const requests =
    active && tab === 'demandes'
      ? await client
          .from('workspace_requests')
          .select(
            'id, email, contact, organization, details, supplement, status, document_path, created_at',
          )
          .order('created_at', { ascending: false })
          .order('id')
          .range(offset, offset + 20)
      : null
  const requestIds = requests?.data?.slice(0, 20).map(({ id }) => id) ?? []
  const audit = requestIds.length
    ? await client
        .from('onboarding_audit')
        .select('id, request_id, actor_id, event, reason, created_at')
        .in('request_id', requestIds)
        .order('created_at', { ascending: false })
    : null
  const directory =
    active && tab === 'administrateurs' ? await client.rpc('list_platform_administrators') : null
  if (requests?.error || audit?.error || directory?.error)
    throw new Error('Unable to read the administration workspace')
  const delivery = new Map(
    await Promise.all(
      (requests?.data?.slice(0, 20) ?? [])
        .filter(({ status }) => status === 'active')
        .map(async ({ id }) => {
          const { data, error: deliveryError } = await client.rpc('workspace_invitation_delivery', {
            p_id: id,
          })
          if (deliveryError) throw new Error('Unable to read invitation delivery')
          return [id, data] as const
        }),
    ),
  )
  return (
    <>
      <SiteHeader locale={locale} page="home" localizedPath="administration" />
      <main id="content" className="site-wrap onboarding-page onboarding-central">
        <div className="onboarding-heading">
          <h1>{copy.admin}</h1>
          <form action={signOutOnboarding.bind(null, locale, 'administration')}>
            <button className="portal-text-link">{copy.logout}</button>
          </form>
        </div>
        {!active && <p>{copy.noAccess}</p>}
        {active && (
          <nav className="onboarding-tabs" aria-label={copy.admin}>
            <Link href={base} aria-current={tab === 'demandes' ? 'page' : undefined}>
              {copy.requests}
            </Link>
            <Link
              href={`${base}?tab=administrateurs`}
              aria-current={tab === 'administrateurs' ? 'page' : undefined}
            >
              {copy.administrators}
            </Link>
          </nav>
        )}
        {!!requests && (
          <>
            <h2>{copy.requests}</h2>
            {!requests.data?.length && <p>{copy.noRequests}</p>}
            <ul className="onboarding-list">
              {requests.data?.slice(0, 20).map((request) => {
                const deliveryStatus = delivery.get(request.id)
                const options =
                  request.status === 'submitted'
                    ? [['under_review', copy.review]]
                    : request.status === 'needs_information'
                      ? [
                          ['under_review', copy.review],
                          ['needs_information', copy.needsInformation],
                        ]
                      : request.status === 'under_review'
                        ? [
                            ['needs_information', copy.needsInformation],
                            ['approve', copy.approve],
                            ['reject', copy.reject],
                          ]
                        : request.status === 'active' && deliveryStatus !== 'used'
                          ? [['resend', copy.resend]]
                          : []
                return (
                  <li key={request.id} className="onboarding-card">
                    <div className="onboarding-heading">
                      <h3>{request.organization}</h3>
                      <span>
                        {copy.status[request.status as keyof typeof copy.status] ?? request.status}
                      </span>
                    </div>
                    <p>
                      {request.contact} · {request.email}
                    </p>
                    <p>{formatDateTime(new Date(request.created_at), locale)}</p>
                    {deliveryStatus && (
                      <p>{copy.delivery[deliveryStatus as keyof typeof copy.delivery]}</p>
                    )}
                    {request.details && <p className="whitespace-pre-wrap">{request.details}</p>}
                    {request.supplement && (
                      <p className="whitespace-pre-wrap">{request.supplement}</p>
                    )}
                    {request.document_path && (
                      <OnboardingForm
                        action={downloadDocument.bind(null, request.id)}
                        copy={copy}
                        submit={copy.attachment}
                      />
                    )}
                    {!!options.length && (
                      <OnboardingForm
                        action={reviewRequest.bind(null, locale, request.id)}
                        copy={copy}
                        submit={copy.save}
                        refresh
                      >
                        <label>
                          {copy.requests}
                          <select name="decision">
                            {options.map(([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </label>
                        {options.some(
                          ([value]) => value === 'approve' || value === 'needs_information',
                        ) && (
                          <label>
                            {copy.reason}
                            <textarea name="reason" maxLength={2000} rows={2} />
                          </label>
                        )}
                      </OnboardingForm>
                    )}
                    <details>
                      <summary>{copy.history}</summary>
                      <ul>
                        {audit?.data
                          ?.filter((entry) => entry.request_id === request.id)
                          .map((entry) => (
                            <li key={entry.id}>
                              {formatDateTime(new Date(entry.created_at), locale)} ·{' '}
                              {entry.actor_id && `${entry.actor_id} · `}
                              {copy.events[entry.event as keyof typeof copy.events] ?? entry.event}
                              {entry.reason && ` · ${entry.reason}`}
                            </li>
                          ))}
                      </ul>
                    </details>
                  </li>
                )
              })}
            </ul>
            <nav className="onboarding-tabs" aria-label={copy.requests}>
              {page > 1 && <Link href={`${base}?page=${page - 1}`}>{copy.previous}</Link>}
              {(requests.data?.length ?? 0) > 20 && (
                <Link href={`${base}?page=${page + 1}`}>{copy.next}</Link>
              )}
            </nav>
          </>
        )}
        {!!directory && (
          <>
            <h2>{copy.profile}</h2>
            <p>{user.email}</p>
            <OnboardingForm action={saveProfile} copy={copy} submit={copy.save} refresh>
              <label>
                {copy.displayName}
                <input
                  name="name"
                  defaultValue={
                    typeof user.user_metadata.display_name === 'string'
                      ? user.user_metadata.display_name
                      : ''
                  }
                  minLength={2}
                  maxLength={120}
                  required
                />
              </label>
            </OnboardingForm>
            <h2>{copy.administrators}</h2>
            <ul className="onboarding-list">
              {directory.data
                ?.filter((account) => account.active)
                .map((account) => (
                  <li key={account.user_id} className="onboarding-heading">
                    <span>{account.email}</span>
                    {(directory.data?.filter(({ active }) => active).length ?? 0) > 1 && (
                      <OnboardingForm
                        action={manageAdministrator.bind(null, locale)}
                        copy={copy}
                        submit={copy.revoke}
                        refresh
                      >
                        <input type="hidden" name="user" value={account.user_id} />
                      </OnboardingForm>
                    )}
                  </li>
                ))}
            </ul>
            <OnboardingForm
              action={manageAdministrator.bind(null, locale)}
              copy={copy}
              submit={copy.inviteAdmin}
            >
              <label>
                {copy.email}
                <input type="email" name="email" required maxLength={254} />
              </label>
            </OnboardingForm>
          </>
        )}
      </main>
    </>
  )
}

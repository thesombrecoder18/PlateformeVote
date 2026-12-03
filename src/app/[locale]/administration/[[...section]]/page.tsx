import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import {
  AdministrationAccess,
  AdministrationShell,
} from '@/components/onboarding/administration-shell'
import { AdministrationDecision } from '@/components/onboarding/administration-decision'
import {
  AdministrationQueue,
  AdministrationRequest,
  queueFilters,
  queueSuffix,
  type QueueQuery,
} from '@/components/onboarding/administration-requests'
import { OnboardingForm } from '@/components/onboarding/forms'
import {
  AdministrationActivity,
  AdministrationOrganizations,
  AdministrationOverview,
} from '@/components/onboarding/administration-supervision'
import {
  manageAdministrator,
  saveProfile,
  signIntoCentral,
  signOutOnboarding,
} from '@/lib/onboarding/actions'
import { onboardingEnabled } from '@/lib/onboarding/config'
import { onboardingCopy } from '@/lib/onboarding/copy'
import { administrationCopy } from '@/lib/onboarding/administration-copy'
import { onboardingClient } from '@/lib/onboarding/session'
import { resolveLocale } from '@/lib/i18n/format'
import '@/styles/onboarding.css'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}
export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ locale: string; section?: string[] }>
  searchParams: Promise<QueueQuery>
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export default async function AdministrationPage({ params, searchParams }: Props) {
  if (!onboardingEnabled()) notFound()
  const { locale: code, section: parts = [] } = await params
  const locale = resolveLocale(code)
  const [segment, id] = parts
  const isRequest = parts.length === 2 && segment === 'demandes' && uuid.test(id)
  if (
    parts.length &&
    !isRequest &&
    !(
      parts.length === 1 &&
      ['administrateurs', 'profil', 'vue-ensemble', 'organisations', 'activite'].includes(segment)
    )
  )
    notFound()
  const copy = onboardingCopy(locale)
  const labels = administrationCopy(locale)
  const client = await onboardingClient()
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser()
  const base = `/${locale}/administration` as const
  if (
    authError &&
    authError.name !== 'AuthSessionMissingError' &&
    ![401, 403].includes(authError.status ?? 0)
  ) {
    throw new Error('Unable to verify session')
  }
  if (!user)
    return (
      <AdministrationAccess locale={locale} title={copy.admin} description={labels.loginIntro}>
        <OnboardingForm copy={copy} action={signIntoCentral.bind(null, locale)} submit={copy.login}>
          <label>
            {copy.email}
            <input type="email" name="email" autoComplete="username" required />
          </label>
          <label>
            {copy.password}
            <input type="password" name="password" autoComplete="current-password" required />
          </label>
        </OnboardingForm>
      </AdministrationAccess>
    )
  const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel()
  if (assurance.error) throw new Error('Unable to verify assurance level')
  if (assurance.data.currentLevel !== 'aal2')
    redirect(`/${locale}/securite?destination=administration`)
  const { data: active, error } = await client.rpc('is_platform_admin')
  if (error) throw new Error('Unable to verify administrator role')
  if (!active)
    return (
      <AdministrationAccess locale={locale} title={copy.admin} description={copy.noAccess}>
        <form
          className="onboarding-form"
          action={signOutOnboarding.bind(null, locale, 'administration')}
        >
          <button className="admin-button">{copy.logout}</button>
        </form>
      </AdministrationAccess>
    )
  const query = await searchParams
  if (!segment && query.tab === 'administrateurs') redirect(`${base}/administrateurs`)
  const sections = {
    administrateurs: 'administrators',
    profil: 'profile',
    'vue-ensemble': 'overview',
    organisations: 'organizations',
    activite: 'activity',
  } as const
  const section = Object.hasOwn(sections, segment)
    ? sections[segment as keyof typeof sections]
    : 'requests'
  const filters = queueFilters(query)
  const relative = '/administration' + (parts.length ? '/' + parts.join('/') : '')
  const displayName =
    typeof user.user_metadata.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : ''

  return (
    <AdministrationShell
      locale={locale}
      section={section}
      alternatePath={relative + (section === 'requests' ? queueSuffix(filters) : '')}
      account={displayName || user.email || copy.admin}
    >
      {section === 'requests' &&
        (isRequest ? (
          <AdministrationRequest client={client} locale={locale} id={id} filters={filters} />
        ) : (
          <Suspense
            fallback={
              <p role="status" className="admin-panel admin-section">
                {labels.loading}
              </p>
            }
          >
            <AdministrationQueue client={client} locale={locale} filters={filters} />
          </Suspense>
        ))}
      {section === 'administrators' && <Directory client={client} locale={locale} />}
      {section === 'overview' && <AdministrationOverview client={client} locale={locale} />}
      {section === 'organizations' && <AdministrationOrganizations locale={locale} input={query} />}
      {section === 'activity' && (
        <AdministrationActivity client={client} locale={locale} page={filters.page} />
      )}
      {section === 'profile' && (
        <>
          <header className="admin-page-heading">
            <h1>{copy.profile}</h1>
            <p>{labels.profileIntro}</p>
          </header>
          <section className="admin-panel admin-section admin-settings">
            <dl className="admin-record">
              <div>
                <dt>{copy.email}</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>{copy.mfa}</dt>
                <dd>
                  <span className="admin-status" data-status="active">
                    {labels.active}
                  </span>
                </dd>
              </div>
            </dl>
            <OnboardingForm action={saveProfile} copy={copy} submit={copy.save} refresh>
              <label>
                {copy.displayName}
                <input
                  name="name"
                  defaultValue={displayName}
                  minLength={2}
                  maxLength={120}
                  required
                />
              </label>
            </OnboardingForm>
          </section>
        </>
      )}
    </AdministrationShell>
  )
}

async function Directory({
  client,
  locale,
}: {
  client: Awaited<ReturnType<typeof onboardingClient>>
  locale: ReturnType<typeof resolveLocale>
}) {
  const copy = onboardingCopy(locale)
  const labels = administrationCopy(locale)
  const { data, error } = await client.rpc('list_platform_administrators')
  if (error) throw new Error('Unable to load platform administrators')
  const activeCount = data.filter(({ active }) => active).length
  return (
    <>
      <header className="admin-page-heading">
        <h1>{copy.administrators}</h1>
        <p>{labels.directoryIntro}</p>
      </header>
      <div className="admin-detail-grid">
        <section className="admin-panel admin-section">
          {activeCount === 1 && <p className="admin-muted">{labels.lastAdmin}</p>}
          <ul className="admin-directory">
            {data.map((account) => (
              <li key={account.user_id}>
                <div>
                  <strong>{account.email}</strong>
                  <span
                    className="admin-status"
                    data-status={account.active ? 'active' : 'rejected'}
                  >
                    {account.active ? labels.active : labels.inactive}
                  </span>
                </div>
                {account.active && activeCount > 1 && (
                  <AdministrationDecision
                    action={manageAdministrator.bind(null, locale)}
                    labels={labels}
                    copy={copy}
                    account={{ id: account.user_id, email: account.email }}
                    options={[{ value: 'revoke', label: copy.revoke, danger: true }]}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
        <section className="admin-panel admin-section">
          <h2>{copy.inviteAdmin}</h2>
          <OnboardingForm
            action={manageAdministrator.bind(null, locale)}
            copy={copy}
            submit={copy.send}
          >
            <label>
              {copy.email}
              <input type="email" name="email" required maxLength={254} />
            </label>
          </OnboardingForm>
        </section>
      </div>
    </>
  )
}

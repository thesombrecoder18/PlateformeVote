import type { Metadata, Route } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { SiteFooter, SiteHeader } from '@/components/site-shell'
import { LinkCode, MfaForm, OnboardingForm } from '@/components/onboarding/forms'
import { EmailStep } from '@/components/onboarding/email-step'
import { AdministrationAccess } from '@/components/onboarding/administration-shell'
import { administrationCopy } from '@/lib/onboarding/administration-copy'
import {
  beginMfa,
  confirmRequest,
  requestWorkspace,
  setInvitationPassword,
  signOutOnboarding,
  useInvitation,
  verifyActivation,
  verifyMfa,
} from '@/lib/onboarding/actions'
import { onboardingEnabled } from '@/lib/onboarding/config'
import { onboardingCopy } from '@/lib/onboarding/copy'
import { hasCentralRole, onboardingClient, onboardingPath } from '@/lib/onboarding/session'
import { workspaceSlug } from '@/lib/backoffice/validation'
import { signOut } from '@/lib/backoffice/actions'
import { resolveLocale } from '@/lib/i18n/format'
import '@/styles/onboarding.css'

const screens = {
  'demander-un-espace': 'request',
  invitation: 'invite',
  'confirmer-demande': 'confirm',
  'completer-demande': 'supplement',
  activation: 'activation',
  'mot-de-passe': 'setPassword',
  securite: 'mfa',
} as const

type Props = {
  params: Promise<{ locale: string; onboardingPage: string }>
  searchParams: Promise<{ destination?: string; espace?: string }>
}

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default async function OnboardingPage({ params, searchParams }: Props) {
  const { locale: code, onboardingPage } = await params
  if (!Object.hasOwn(screens, onboardingPage)) notFound()
  const screen = screens[onboardingPage as keyof typeof screens]
  if (!onboardingEnabled()) notFound()
  const locale = resolveLocale(code)
  const copy = onboardingCopy(locale)
  const { destination: next, espace } = await searchParams
  const isCentral = next === 'administration'
  const slug = isCentral ? undefined : workspaceSlug(espace)
  const destination = isCentral ? 'administration' : slug ? `backoffice/${slug}` : 'backoffice'
  let factor: string | undefined
  let signedIn = false
  if (screen === 'invite') {
    const client = await onboardingClient()
    const { data } = await client.auth.getUser()
    signedIn = Boolean(data.user)
  }
  if (screen === 'mfa') {
    const client = await onboardingClient()
    const {
      data: { user },
    } = await client.auth.getUser()
    if (!user)
      redirect(
        isCentral
          ? `/${locale}/administration`
          : `/${locale}/backoffice/connexion${slug ? '?espace=' + slug : ''}`,
      )
    if (isCentral && !(await hasCentralRole(user.id))) redirect(`/${locale}/backoffice`)
    const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel()
    if (assurance.error) throw new Error('Unable to verify assurance level')
    if (
      assurance.data.currentLevel === 'aal2' ||
      (!isCentral && assurance.data.nextLevel !== 'aal2')
    )
      redirect(onboardingPath(locale, destination))
    const factors = await client.auth.mfa.listFactors()
    if (factors.error) throw new Error('Unable to list authentication factors')
    factor = factors.data.totp[0]?.id
  }
  if (screen === 'mfa') {
    return (
      <AdministrationAccess
        locale={locale}
        title={isCentral ? copy.mfa : copy.organizationSecurity}
        description={
          isCentral ? administrationCopy(locale).securityIntro : copy.organizationSecurityIntro
        }
        organization={!isCentral}
        alternatePath={
          isCentral
            ? '/securite?destination=administration'
            : `/securite?destination=organisation${slug ? '&espace=' + slug : ''}`
        }
      >
        <MfaForm
          copy={copy}
          enroll={beginMfa}
          verify={verifyMfa.bind(null, locale)}
          factor={factor}
          destination={destination}
        />
        <form
          action={
            isCentral
              ? signOutOnboarding.bind(null, locale, 'administration')
              : signOut.bind(null, locale)
          }
        >
          <button className="admin-link">{copy.logout}</button>
        </form>
      </AdministrationAccess>
    )
  }
  if (screen === 'confirm' || screen === 'supplement') {
    return (
      <EmailStep locale={locale} screen={screen} action={confirmRequest}>
        {screen === 'supplement' && (
          <label>
            {copy.details}
            <textarea name="details" rows={5} minLength={2} maxLength={4000} required />
          </label>
        )}
      </EmailStep>
    )
  }
  if (screen === 'activation') {
    return (
      <EmailStep locale={locale} screen={screen} action={verifyActivation.bind(null, locale)} />
    )
  }
  if (screen === 'setPassword') {
    return (
      <EmailStep locale={locale} screen={screen} action={setInvitationPassword.bind(null, locale)}>
        <label>
          {copy.password}
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            aria-describedby="email-step-password-help"
            required
          />
          <small id="email-step-password-help">{copy.passwordHelp}</small>
        </label>
        <label>
          {copy.passwordConfirmation}
          <input
            name="passwordConfirmation"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            required
          />
        </label>
      </EmailStep>
    )
  }
  return (
    <>
      <SiteHeader
        locale={locale}
        page="home"
        localizedPath={screen === 'request' || screen === 'invite' ? onboardingPage : undefined}
      />
      <main id="content" tabIndex={-1} className="site-wrap onboarding-page">
        <h1>{copy[screen]}</h1>
        {screen === 'request' && (
          <>
            <p>{copy.requestIntro}</p>
            <OnboardingForm
              action={requestWorkspace.bind(null, locale)}
              copy={copy}
              submit={copy.send}
            >
              <label>
                {copy.organization}
                <input
                  name="organization"
                  autoComplete="organization"
                  minLength={2}
                  maxLength={160}
                  required
                />
              </label>
              <label>
                {copy.contact}
                <input name="contact" autoComplete="name" minLength={2} maxLength={120} required />
              </label>
              <label>
                {copy.email}
                <input name="email" type="email" autoComplete="email" maxLength={254} required />
              </label>
              <details>
                <summary>{copy.detailed}</summary>
                <label>
                  {copy.details}
                  <textarea name="details" rows={5} maxLength={4000} />
                </label>
                <label>
                  {copy.document}
                  <input name="document" type="file" accept="application/pdf" />
                </label>
              </details>
            </OnboardingForm>
          </>
        )}
        {screen === 'invite' && (
          <>
            <p>{copy.invitationIntro}</p>
            <OnboardingForm
              action={useInvitation.bind(null, locale)}
              copy={copy}
              submit={copy.continue}
            >
              <LinkCode label={copy.code} />
            </OnboardingForm>
            {signedIn ? (
              <form action={signOutOnboarding.bind(null, locale, 'invitation')}>
                <button className="portal-text-link">{copy.logout}</button>
              </form>
            ) : (
              <>
                <p>{copy.invitationExisting}</p>
                <Link
                  className="portal-text-link"
                  href={onboardingPath(locale, 'backoffice/connexion') as Route}
                >
                  {copy.login}
                </Link>
              </>
            )}
          </>
        )}
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}

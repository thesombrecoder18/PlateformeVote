import type { ReactNode } from 'react'
import type { Route } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import {
  Building2,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  Globe2,
  History,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import type { Locale } from '@/types'
import { signOutOnboarding } from '@/lib/onboarding/actions'
import { onboardingCopy } from '@/lib/onboarding/copy'
import { administrationCopy } from '@/lib/onboarding/administration-copy'
import '@/styles/administration.css'

export type AdministrationSection =
  | 'overview'
  | 'requests'
  | 'organizations'
  | 'activity'
  | 'administrators'
  | 'profile'

function Brand({ locale, organization = false }: { locale: Locale; organization?: boolean }) {
  const copy = onboardingCopy(locale)
  return (
    <Link
      className="admin-brand"
      href={organization ? `/${locale}/backoffice` : `/${locale}/administration`}
    >
      <Image src="/icons/pv-192.png" width={36} height={36} unoptimized alt="" />
      <span>
        PlateformeVote<small>{organization ? copy.organizationSpace : copy.admin}</small>
      </span>
    </Link>
  )
}

export function AdministrationAccess({
  locale,
  title,
  description,
  alternatePath = '/administration',
  organization = false,
  children,
}: {
  locale: Locale
  title: string
  description?: string
  alternatePath?: string
  organization?: boolean
  children: ReactNode
}) {
  const alternate = locale === 'fr' ? 'en' : 'fr'
  return (
    <div className="admin-access">
      <header>
        <Brand locale={locale} organization={organization} />
        <Link href={`/${alternate}${alternatePath}` as Route} hrefLang={alternate} lang={alternate}>
          {alternate === 'en' ? 'English' : 'Français'}
        </Link>
      </header>
      <main id="content" tabIndex={-1} className="admin-access-main">
        <div className="admin-access-icon">
          <ShieldCheck size={25} aria-hidden="true" />
        </div>
        <h1>{title}</h1>
        {description && <p className="admin-muted">{description}</p>}
        {children}
      </main>
      <footer>
        <Link href={`/${locale}`}>
          {administrationCopy(locale).publicSite} <ExternalLink size={14} aria-hidden="true" />
        </Link>
      </footer>
    </div>
  )
}

export function AdministrationShell({
  locale,
  section,
  alternatePath,
  account,
  children,
}: {
  locale: Locale
  section: AdministrationSection
  alternatePath: string
  account: string
  children: ReactNode
}) {
  const copy = onboardingCopy(locale)
  const labels = administrationCopy(locale)
  const base = `/${locale}/administration` as const
  const alternate = locale === 'fr' ? 'en' : 'fr'
  const links = [
    {
      section: 'overview',
      href: `${base}/vue-ensemble`,
      label: labels.overview,
      Icon: LayoutDashboard,
    },
    { section: 'requests', href: base, label: copy.requests, Icon: ClipboardList },
    {
      section: 'organizations',
      href: `${base}/organisations`,
      label: labels.organizations,
      Icon: Building2,
    },
    {
      section: 'administrators',
      href: `${base}/administrateurs`,
      label: copy.administrators,
      Icon: ShieldCheck,
    },
    { section: 'activity', href: `${base}/activite`, label: labels.activity, Icon: History },
  ] as const
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Brand locale={locale} />
        <nav aria-label={labels.navigation}>
          {links.map(({ section: key, href, label, Icon }) => (
            <Link
              key={key}
              href={href as Route}
              aria-current={section === key ? 'page' : undefined}
            >
              <Icon size={19} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
        <Link className="admin-public" href={`/${locale}`}>
          {labels.publicSite}
          <ExternalLink size={14} aria-hidden="true" />
        </Link>
      </aside>
      <div className="admin-workspace">
        <header className="admin-toolbar">
          <span className="admin-location">
            {links.find((link) => link.section === section)?.label ?? copy.profile}
          </span>
          <details className="admin-account">
            <summary aria-label={labels.account}>
              <UserRound size={18} aria-hidden="true" />
              <span>{account}</span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="admin-account-panel">
              <Link
                href={`${base}/profil` as Route}
                aria-current={section === 'profile' ? 'page' : undefined}
              >
                <UserRound size={17} aria-hidden="true" /> {copy.profile}
              </Link>
              <Link
                href={`/${alternate}${alternatePath}` as Route}
                hrefLang={alternate}
                lang={alternate}
              >
                <Globe2 size={17} aria-hidden="true" />{' '}
                {alternate === 'en' ? 'English' : 'Français'}
              </Link>
              <form action={signOutOnboarding.bind(null, locale, 'administration')}>
                <button>
                  <LogOut size={17} aria-hidden="true" /> {copy.logout}
                </button>
              </form>
            </div>
          </details>
        </header>
        <main id="content" tabIndex={-1} className="admin-main">
          {children}
        </main>
      </div>
    </div>
  )
}

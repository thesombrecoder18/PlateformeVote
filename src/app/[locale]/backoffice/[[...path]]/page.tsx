import type { Metadata, Route } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { randomUUID } from 'node:crypto'
import type { ReactNode } from 'react'
import {
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  ClipboardList,
  LogOut,
  Plus,
  UserRound,
} from 'lucide-react'
import { DraftForm, LinkProgress, LoginForm } from '@/components/backoffice/forms'
import { buttonClassName } from '@/components/ui/button'
import { saveDraft, signIn, signOut } from '@/lib/backoffice/actions'
import { draftColumns, getBackofficeSession, getOrganizations } from '@/lib/backoffice/data'
import { isElectionId, isOrganizationSlug, workspaceSlug } from '@/lib/backoffice/validation'
import { onboardingCopy } from '@/lib/onboarding/copy'
import { onboardingEnabled } from '@/lib/onboarding/config'
import { formatDate, formatDateTime, resolveLocale } from '@/lib/i18n/format'
import type { Locale } from '@/types'
import '../../../../styles/backoffice.css'

type Translate = Awaited<ReturnType<typeof getTranslations<'backoffice'>>>
type PageProps = {
  params: Promise<{ locale: string; path?: string[] }>
  searchParams: Promise<{ page?: string; saved?: string; espace?: string }>
}

export const metadata: Metadata = { robots: { index: false, follow: false } }

function Workspace({
  locale,
  organization,
  canSwitch,
  signedIn,
  loginScreen,
  t,
  children,
}: {
  locale: Locale
  organization?: string
  canSwitch?: boolean
  signedIn?: boolean
  loginScreen?: boolean
  t: Translate
  children: ReactNode
}) {
  const home = `/${locale}` as const
  return (
    <div className="bo-shell">
      <header className="bo-header">
        <Link className="bo-brand" href={`${home}/backoffice`}>
          <Image src="/icons/pv-192.png" alt="" width={34} height={34} unoptimized />
          <span>
            PlateformeVote
            <small className="bo-brand-context">{onboardingCopy(locale).organizationSpace}</small>
          </span>
        </Link>
        <div className="bo-header-actions">
          {organization && (
            <div className="bo-header-workspace">
              <span>{organization}</span>
              {canSwitch && (
                <Link href={`${home}/backoffice/espaces` as Route}>
                  <ArrowLeftRight size={16} aria-hidden="true" />
                  {t('switchWorkspace')}
                </Link>
              )}
            </div>
          )}
          {signedIn && (
            <details className="bo-account">
              <summary>
                <UserRound size={18} aria-hidden="true" />
                {t('accountMenu')}
                <ChevronDown size={14} aria-hidden="true" />
              </summary>
              <form action={signOut.bind(null, locale)}>
                <button type="submit">
                  <LogOut size={17} aria-hidden="true" />
                  {t('signOut')}
                </button>
              </form>
            </details>
          )}
        </div>
      </header>
      <main
        id="content"
        tabIndex={-1}
        className={loginScreen ? 'bo-main bo-main-login' : 'bo-main'}
      >
        {children}
      </main>
    </div>
  )
}

export default async function BackofficePage({ params, searchParams }: PageProps) {
  const { locale: code, path = [] } = await params
  const locale = resolveLocale(code)
  const base = `/${locale}/backoffice`
  const [slug, item] = path
  const t = await getTranslations('backoffice')
  const common = await getTranslations('common')
  const session = await getBackofficeSession()
  const login = `${base}/connexion` as Route
  const query = await searchParams
  const destination = slug === 'connexion' ? workspaceSlug(query.espace) : workspaceSlug(slug)

  if (path.length > 2 || (item && item !== 'nouveau' && !isElectionId(item))) notFound()
  if (session.state === 'unavailable' || session.state === 'failed') {
    return (
      <Workspace locale={locale} t={t}>
        <div className="bo-login">
          <h1>{t('unavailableTitle')}</h1>
          <p>{t(session.state === 'failed' ? 'retryBody' : 'unavailableBody')}</p>
          <Link className="bo-text" href={`/${locale}`}>
            {t('home')}
          </Link>
        </div>
      </Workspace>
    )
  }
  if (session.state === 'signed-out') {
    if (slug !== 'connexion' || item)
      redirect(destination ? (`${login}?espace=${destination}` as Route) : login)
    return (
      <Workspace locale={locale} t={t} loginScreen>
        <div className="bo-login-layout">
          <div className="bo-login bo-login-access">
            <h1>{t('loginTitle')}</h1>
            <p>{t('loginBody')}</p>
            <LoginForm
              workspace={destination}
              action={signIn.bind(null, locale)}
              labels={{
                email: t('email'),
                password: t('password'),
                showPassword: t('showPassword'),
                hidePassword: t('hidePassword'),
                submit: t('signIn'),
                pending: t('signingIn'),
                credentials: t('credentials'),
                unavailable: t('retryBody'),
              }}
            />
            <div className="bo-login-help">
              {onboardingEnabled() ? (
                <Link href={`/${locale}/invitation` as Route} className="bo-text">
                  {t('useInvitation')}
                </Link>
              ) : (
                <Link href={`/${locale}#aide`} className="bo-text">
                  {t('loginHelpLink')}
                </Link>
              )}
            </div>
          </div>
          <div className="bo-login-image" aria-hidden="true">
            <Image
              src="/images/participation.webp"
              alt=""
              fill
              priority
              sizes="(min-width: 860px) 46vw, 1px"
            />
          </div>
        </div>
      </Workspace>
    )
  }

  if (session.state === 'needs-mfa')
    redirect(
      `/${locale}/securite?destination=organisation${destination ? '&espace=' + destination : ''}`,
    )
  const organizations = await getOrganizations(session)
  if (!slug || slug === 'connexion' || slug === 'espaces') {
    if (item) notFound()
    if (organizations.length === 1 && slug !== 'espaces')
      redirect(`${base}/${organizations[0].slug}` as Route)
    return (
      <Workspace locale={locale} signedIn t={t}>
        <h1>{t('workspaces')}</h1>
        {organizations.length ? (
          <ul className="bo-rows">
            {organizations.map((organization) => (
              <li key={organization.tenant_id}>
                <Link className="bo-workspace-link" href={`${base}/${organization.slug}` as Route}>
                  {organization.name}
                  <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status">{t('noMembership')}</p>
        )}
      </Workspace>
    )
  }
  if (!isOrganizationSlug(slug)) notFound()
  const tenant = organizations.find((organization) => organization.slug === slug)
  if (!tenant) notFound()

  const list = `${base}/${tenant.slug}` as Route
  const create = `${list}/nouveau` as Route
  const search = query
  if (!item) {
    const page = /^\d{1,5}$/.test(search.page ?? '') ? Math.max(1, Number(search.page)) : 1
    const offset = (page - 1) * 30
    const { data, error } = await session.client
      .from('elections')
      .select(draftColumns)
      .eq('tenant_id', tenant.tenant_id)
      .order('updated_at', { ascending: false })
      .order('id')
      .range(offset, offset + 30)
    if (error) throw new Error('Draft list failed')
    return (
      <Workspace
        locale={locale}
        organization={tenant.name}
        canSwitch={organizations.length > 1}
        signedIn
        t={t}
      >
        <div className="bo-heading">
          <div>
            <h1>{t('elections')}</h1>
            {!!data.length && <p>{t('listIntro')}</p>}
          </div>
          <Link className={buttonClassName()} href={create}>
            <Plus size={17} aria-hidden="true" />
            {t('create')}
            <LinkProgress message={common('loading')} />
          </Link>
        </div>
        {data.length ? (
          <ul className="bo-rows">
            {data.slice(0, 30).map((draft) => (
              <li key={draft.id}>
                <div>
                  <Link href={`${list}/${draft.id}` as Route}>
                    {draft.title}
                    <LinkProgress message={common('loading')} />
                  </Link>
                  <span className="bo-dates-summary">
                    {draft.starts_on || draft.ends_on
                      ? [draft.starts_on, draft.ends_on]
                          .map((date) => (date ? formatDate(new Date(date), locale) : '—'))
                          .join(' → ')
                      : t('noDates')}
                  </span>
                </div>
                <div className="bo-row-meta">
                  <span>{t('draft')}</span>
                  <time dateTime={draft.updated_at}>
                    {t('lastUpdated', { date: formatDateTime(new Date(draft.updated_at), locale) })}
                  </time>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="bo-empty">
            <ClipboardList size={25} aria-hidden="true" />
            <h2>{t(page === 1 ? 'emptyTitle' : 'noPage')}</h2>
            {page === 1 && <p>{t('emptyBody')}</p>}
          </div>
        )}
        {(page > 1 || data.length > 30) && (
          <nav className="bo-pagination" aria-label={t('pagination')}>
            {page > 1 && <Link href={`${list}?page=${page - 1}` as Route}>{t('previous')}</Link>}
            {data.length > 30 && (
              <Link href={`${list}?page=${page + 1}` as Route}>{t('next')}</Link>
            )}
          </nav>
        )}
      </Workspace>
    )
  }

  const creating = item === 'nouveau'
  const id = creating ? randomUUID() : item
  let draft = null
  if (!creating) {
    const { data, error } = await session.client
      .from('elections')
      .select(draftColumns)
      .eq('tenant_id', tenant.tenant_id)
      .eq('id', id)
      .eq('status', 'draft')
      .maybeSingle()
    if (error) throw new Error('Draft lookup failed')
    if (!data) notFound()
    draft = data
  }

  const saved =
    !creating && search.saved === '1' && (await cookies()).get('pv-draft-saved')?.value === id

  return (
    <Workspace
      locale={locale}
      organization={tenant.name}
      canSwitch={organizations.length > 1}
      signedIn
      t={t}
    >
      <Link className="bo-text" href={list}>
        {t('backToElections')}
      </Link>
      <div className="bo-heading">
        <div>
          <h1>{draft?.title ?? t('create')}</h1>
          <p>{t(creating ? 'createIntro' : 'editIntro')}</p>
        </div>
      </div>
      <div className="bo-detail">
        <section aria-label={t('details')}>
          {saved && (
            <p role="status" className="bo-success">
              {t('saved')}
            </p>
          )}
          <DraftForm
            key={draft?.updated_at ?? id}
            action={saveDraft.bind(null, locale, slug, id, draft?.updated_at ?? null)}
            initial={{
              values: {
                title: draft?.title ?? '',
                starts: draft?.starts_on ?? '',
                ends: draft?.ends_on ?? '',
              },
            }}
            labels={{
              title: t('titleField'),
              starts: t('starts'),
              ends: t('ends'),
              submit: t('save'),
              pending: t('saving'),
              cancel: t('backToElections'),
              unsaved: t('unsaved'),
              reload: t('reload'),
              requiredTitle: t('requiredTitle'),
              invalidDate: t('invalidDate'),
              invalidOrder: t('invalidOrder'),
              unavailable: t('retryBody'),
              denied: t('noMembership'),
              conflict: t('conflict'),
            }}
            back={list}
          />
        </section>
        <aside className="bo-aside" aria-label={t('nextSteps')}>
          <h2>{t('draft')}</h2>
          <p>{t('draftOnly')}</p>
          {draft && (
            <p>{t('lastUpdated', { date: formatDateTime(new Date(draft.updated_at), locale) })}</p>
          )}
        </aside>
      </div>
    </Workspace>
  )
}

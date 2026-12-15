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
import { DraftForm, LinkProgress, LoginForm, PasswordChangeForm } from '@/components/backoffice/forms'
import { ContestForm, type ContestLabels } from '@/components/backoffice/contest-form'
import { ChoiceForm, type ChoiceLabels } from '@/components/backoffice/choice-form'
import { BallotPreview } from '@/components/backoffice/ballot-preview'
import { BallotTemplateForm } from '@/components/backoffice/ballot-template-form'
import {
  VoterAddressForm,
  VoterEligibilityForm,
  VoterImportForm,
  VoterSearchForm,
} from '@/components/backoffice/voter-forms'
import { ElectionRulesForm } from '@/components/backoffice/election-rules-form'
import { ElectionMessageForm } from '@/components/backoffice/election-message-form'
import { OrganizationIdentityForm } from '@/components/backoffice/organization-identity-form'
import { OrganizationLogo } from '@/components/backoffice/organization-logo'
import { DuplicateDraftForm } from '@/components/backoffice/duplicate-draft-form'
import { DraftArchiveForm } from '@/components/backoffice/draft-archive-form'
import { DraftActivity, OrganizationDraftActivity } from '@/components/backoffice/draft-activity'
import { TeamInviteForm, TeamRoleForm } from '@/components/backoffice/team-role-form'
import { inviteOrganizationManager } from '@/lib/onboarding/actions'
import { isBackofficeSandboxEnabled } from '@/lib/backoffice/config'
import { buttonClassName } from '@/components/ui/button'
import {
  applyElectionTemplate,
  changeOrganizationMemberRole,
  changeBackofficePassword,
  duplicateElectionDraft,
  updateDraftArchive,
  importVoters,
  sendElectionTestMessage,
  findDraftVoters,
  updateVoterAddress,
  saveChoice,
  saveContest,
  saveDraft,
  saveElectionRules,
  saveElectionMessage,
  saveOrganizationIdentity,
  saveElectionIdentity,
  setVoterEligibility,
  signIn,
  signOut,
} from '@/lib/backoffice/actions'
import { reviewContest } from '@/lib/backoffice/ballot-review'
import { electionRulesColumns } from '@/lib/backoffice/election-rules'
import { electionMessageKinds } from '@/lib/backoffice/election-messages'
import { electionTestMailbox } from '@/lib/backoffice/election-test-mail'
import { logoDataUrl } from '@/lib/backoffice/organization-logo'
import {
  accentText,
  defaultAccent,
  electionIdentityColumns,
  identityColumns,
  resolvePresentation,
} from '@/lib/backoffice/organization-identity'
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
  searchParams: Promise<{
    page?: string
    saved?: string
    espace?: string
    poste?: string
    liste?: string
    eligibilite?: string
    regles?: string
    langueMessage?: string
    recherche?: string
    calendrier?: string
    archives?: string
    activite?: string
    mdp?: string
  }>
}

export const metadata: Metadata = { robots: { index: false, follow: false } }

function Workspace({
  locale,
  alternateHref,
  profileHref,
  organization,
  canSwitch,
  signedIn,
  loginScreen,
  t,
  children,
}: {
  locale: Locale
  alternateHref: string
  profileHref?: Route
  organization?: string
  canSwitch?: boolean
  signedIn?: boolean
  loginScreen?: boolean
  t: Translate
  children: ReactNode
}) {
  const home = `/${locale}` as const
  const alternateLocale = locale === 'fr' ? 'en' : 'fr'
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
          <a className="bo-language bo-text" href={alternateHref} hrefLang={alternateLocale} lang={alternateLocale}>
            {alternateLocale === 'en' ? 'English' : 'Français'}
          </a>
          {signedIn && (
            <details className="bo-account">
              <summary>
                <UserRound size={18} aria-hidden="true" />
                {t('accountMenu')}
                <ChevronDown size={14} aria-hidden="true" />
              </summary>
              <div className="bo-account-menu">
                {profileHref && <Link href={profileHref}>{t('profile')}</Link>}
                <form action={signOut.bind(null, locale)}>
                  <button type="submit">
                    <LogOut size={17} aria-hidden="true" />
                    {t('signOut')}
                  </button>
                </form>
              </div>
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
  const alternateBase = locale === 'fr' ? '/en/backoffice' : '/fr/backoffice'
  const alternatePath = [alternateBase, ...path.map(encodeURIComponent)].join('/')
  const alternateQuery = new URLSearchParams()
  for (const [name, value] of Object.entries(query)) {
    for (const entry of Array.isArray(value) ? value : [value]) {
      if (typeof entry === 'string') alternateQuery.append(name, entry)
    }
  }
  const queryString = alternateQuery.toString()
  const workspace = workspaceSlug(slug)
  const workspaceProps = {
    locale,
    t,
    alternateHref: queryString ? alternatePath + '?' + queryString : alternatePath,
    profileHref: workspace ? (`${base}/${workspace}/profil` as Route) : undefined,
  }
  const destination = slug === 'connexion' ? workspaceSlug(query.espace) : workspaceSlug(slug)

  if (
    path.length > 2 ||
    (item && !['nouveau', 'identite', 'equipe', 'profil'].includes(item) && !isElectionId(item))
  )
    notFound()
  if (session.state === 'unavailable' || session.state === 'failed') {
    return (
      <Workspace {...workspaceProps}>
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
      <Workspace {...workspaceProps} loginScreen>
        <div className="bo-login-layout">
          <div className="bo-login bo-login-access">
            <h1>{t('loginTitle')}</h1>
            <p>{t('loginBody')}</p>
            {query.mdp === 'change' && <p role="status">{t('passwordSaved')}</p>}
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
              <Link href={`${base}/connexion/recuperation` as Route} className="bo-text">
                {t('forgotPassword')}
              </Link>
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
      <Workspace {...workspaceProps} signedIn>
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
  const identityPath = `${list}/identite` as Route
  const teamPath = `${list}/equipe` as Route
  const search = query
  if (item === 'profil') {
    return (
      <Workspace {...workspaceProps} organization={tenant.name} signedIn canSwitch={organizations.length > 1}>
        <Link className="bo-text" href={list}>{t('backToElections')}</Link>
        <div className="bo-heading"><h1>{t('profile')}</h1></div>
        <section className="bo-ballot" aria-labelledby="password-heading">
          <h2 id="password-heading">{t('changePassword')}</h2>
          <PasswordChangeForm action={changeBackofficePassword} labels={{
            current: t('currentPassword'), password: t('newPassword'),
            confirmation: t('confirmPassword'), hint: t('passwordHint'),
            submit: t('changePassword'), pending: t('saving'),
            saved: t('passwordSaved'), invalid: t('passwordInvalid'),
            rejected: t('passwordRejected'), unavailable: t('retryBody'),
          }} />
        </section>
      </Workspace>
    )
  }
  if ((item === 'identite' || item === 'equipe') && tenant.role !== 'organization_admin') notFound()
  if (item === 'equipe') {
    const memberPage = /^\d{1,5}$/.test(search.page ?? '') ? Math.max(1, Number(search.page)) : 1
    const [{ data, error }, copy] = await Promise.all([
      session.client.rpc('list_organization_team', {
        p_tenant: tenant.tenant_id,
        p_offset: (memberPage - 1) * 25,
      }),
      getTranslations({ locale, namespace: 'organizationTeam' }),
    ])
    return (
      <Workspace
        {...workspaceProps}
        organization={tenant.name}
        canSwitch={organizations.length > 1}
        signedIn
      >
        <Link className="bo-text" href={list}>
          {t('backToElections')}
        </Link>
        <div className="bo-heading">
          <div>
            <h1>{copy('heading')}</h1>
            <p>{copy('intro')}</p>
          </div>
        </div>
        {onboardingEnabled() && !isBackofficeSandboxEnabled() && (
          <section aria-labelledby="team-invite-heading">
            <h2 id="team-invite-heading">{copy('inviteHeading')}</h2>
            <TeamInviteForm
              action={inviteOrganizationManager.bind(null, locale, slug)}
              labels={{
                email: copy('inviteEmail'),
                submit: copy('inviteSubmit'),
                sent: copy('inviteSent'),
                invalid: copy('inviteInvalid'),
                unavailable: copy('inviteUnavailable'),
                mailFailed: copy('inviteFailed'),
              }}
            />
          </section>
        )}
        {error ? (
          <p role="status">{copy('unavailable')}</p>
        ) : data.length === 0 ? (
          <p>{copy('empty')}</p>
        ) : (
          <ul className="bo-rows">
            {data.slice(0, 25).map((member) => (
              <li key={member.user_id}>
                <div className="bo-voter-email">
                  <strong>{member.email ?? copy('noEmail')}</strong>
                  <span className="bo-dates-summary">
                    {copy(member.role)} {member.user_id === session.userId && copy('you')}
                  </span>
                </div>
                {member.user_id !== session.userId && (
                  <TeamRoleForm
                    key={member.role}
                    action={changeOrganizationMemberRole.bind(
                      null,
                      locale,
                      slug,
                      member.user_id,
                      member.role,
                    )}
                    label={copy(member.role === 'organization_admin' ? 'demote' : 'promote')}
                    confirmation={copy(
                      member.role === 'organization_admin' ? 'demoteConfirm' : 'promoteConfirm',
                    )}
                    conflict={copy('conflict')}
                    unavailable={copy('unavailable')}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {!error && (memberPage > 1 || data.length > 25) && (
          <nav className="bo-pagination" aria-label={copy('pagination')}>
            {memberPage > 1 && (
              <Link href={`${teamPath}?page=${memberPage - 1}` as Route}>{t('previous')}</Link>
            )}
            {data.length > 25 && (
              <Link href={`${teamPath}?page=${memberPage + 1}` as Route}>{t('next')}</Link>
            )}
          </nav>
        )}
      </Workspace>
    )
  }
  const identityCopy = await getTranslations({ locale, namespace: 'organizationIdentity' })
  const identity =
    item && item !== 'nouveau'
      ? await session.client
          .from('organization_branding')
          .select(identityColumns)
          .eq('tenant_id', tenant.tenant_id)
          .maybeSingle()
      : null
  const organizationPresentation = resolvePresentation(identity?.data, {
    name: tenant.name,
    color: defaultAccent,
    supportEmail: null,
  })
  const organizationLogo = logoDataUrl(identity?.data?.logo_png)
  if (item === 'identite') {
    return (
      <Workspace
        {...workspaceProps}
        organization={tenant.name}
        canSwitch={organizations.length > 1}
        signedIn
      >
        <Link className="bo-text" href={list}>
          {t('backToElections')}
        </Link>
        <div className="bo-heading">
          <div>
            <h1>{identityCopy('heading')}</h1>
            <p>{identityCopy('intro')}</p>
          </div>
        </div>
        {identity?.error ? (
          <p role="status">{identityCopy('unavailable')}</p>
        ) : (
          <OrganizationIdentityForm
            officialName={tenant.name}
            logo={{
              source: organizationLogo,
              label: identityCopy('logo'),
              help: identityCopy('logoHelp'),
              remove: identityCopy('removeLogo'),
            }}
            values={
              identity?.data ?? { display_name: null, accent_color: null, support_email: null }
            }
            action={saveOrganizationIdentity.bind(
              null,
              locale,
              slug,
              identity?.data?.updated_at ?? null,
            )}
            labels={{
              name: identityCopy('name'),
              accent: identityCopy('accent'),
              supportEmail: identityCopy('supportEmail'),
              save: identityCopy('save'),
              saving: t('saving'),
              invalid: identityCopy('invalidWithLogo'),
              conflict: identityCopy('conflict'),
              unavailable: identityCopy('unavailable'),
              saved: identityCopy('saved'),
            }}
          />
        )}
      </Workspace>
    )
  }
  if (!item) {
    const archived = search.archives === '1'
    const status = archived ? 'archived' : 'draft'
    const archivesPath = `${list}?archives=1` as Route
    const page = /^\d{1,5}$/.test(search.page ?? '') ? Math.max(1, Number(search.page)) : 1
    const offset = (page - 1) * 30
    const term = typeof search.recherche === 'string' ? search.recherche.trim().slice(0, 160) : ''
    const schedule =
      search.calendrier === 'complete' || search.calendrier === 'incomplete'
        ? search.calendrier
        : 'all'
    const filtering = term !== '' || schedule !== 'all'
    const drafts = filtering
      ? session.client
          .rpc('search_election_drafts', {
            p_tenant: tenant.tenant_id,
            p_query: term,
            p_schedule: schedule,
            p_status: status,
          })
          .select(draftColumns)
      : session.client
          .from('elections')
          .select(draftColumns)
          .eq('tenant_id', tenant.tenant_id)
          .eq('status', status)
    const { data, error } = await drafts
      .order('updated_at', { ascending: false })
      .order('id')
      .range(offset, offset + 30)
    const results = data ?? []
    const pageLink = (next: number) => {
      const params = new URLSearchParams({ page: String(next) })
      if (term) params.set('recherche', term)
      if (schedule !== 'all') params.set('calendrier', schedule)
      if (archived) params.set('archives', '1')
      return `${list}?${params}` as Route
    }
    return (
      <Workspace
        {...workspaceProps}
        organization={tenant.name}
        canSwitch={organizations.length > 1}
        signedIn
      >
        <div className="bo-heading">
          <div>
            <h1>{t(archived ? 'archiveHeading' : 'elections')}</h1>
            <p>{t(archived ? 'archiveIntro' : 'workspaceIntro')}</p>
            {tenant.role === 'organization_admin' && (
              <Link className="bo-text" href={identityPath}>
                {identityCopy('heading')}
              </Link>
            )}
          </div>
          {!archived && (
            <Link className={buttonClassName()} href={create}>
              <Plus size={17} aria-hidden="true" />
              {t('create')}
              <LinkProgress message={common('loading')} />
            </Link>
          )}
        </div>
        <nav className="bo-section-nav" aria-label={t('draftViews')}>
          <Link href={list} aria-current={!archived ? 'page' : undefined}>
            {t('drafts')}
          </Link>
          <Link href={archivesPath} aria-current={archived ? 'page' : undefined}>
            {t('archiveHeading')}
          </Link>
          {tenant.role === 'organization_admin' && <Link href={teamPath}>{t('team')}</Link>}
        </nav>
        {(results.length > 0 || filtering || page > 1) && (
          <form className="bo-draft-search" action={list} aria-label={t('filterHeading')}>
            {archived && <input type="hidden" name="archives" value="1" />}
            <label>
              {t('searchTitle')}
              <input type="search" name="recherche" maxLength={160} defaultValue={term} />
            </label>
            <div className="bo-search-field">
              <label htmlFor="draft-schedule-filter">{t('scheduleFilter')}</label>
              <select id="draft-schedule-filter" name="calendrier" defaultValue={schedule}>
                <option value="all">{t('allSchedules')}</option>
                <option value="complete">{t('completeSchedule')}</option>
                <option value="incomplete">{t('incompleteSchedule')}</option>
              </select>
            </div>
            <button className={buttonClassName({ variant: 'secondary' })} type="submit">
              {t('filterSubmit')}
            </button>
            {filtering && (
              <Link className="bo-text" href={archived ? archivesPath : list}>
                {t('filterReset')}
              </Link>
            )}
          </form>
        )}
        {error ? (
          <div className="bo-empty">
            <p role="status">{t('draftListUnavailable')}</p>
            <a className={buttonClassName({ variant: 'secondary' })} href={pageLink(page)}>
              {t('retry')}
            </a>
          </div>
        ) : results.length ? (
          <section aria-labelledby="workspace-drafts">
            <h2 id="workspace-drafts" className="bo-section-title">
              {t(archived ? 'archiveResults' : 'drafts')}
            </h2>
            <ul className="bo-rows">
              {results.slice(0, 30).map((draft) => (
                <li key={draft.id}>
                  <div>
                    <Link href={`${list}/${draft.id}` as Route}>
                      {draft.title}
                      <LinkProgress message={common('loading')} />
                    </Link>
                    <span className="bo-dates-summary">
                      {draft.starts_on && draft.ends_on
                        ? t('dateRange', {
                            start: formatDate(new Date(draft.starts_on), locale),
                            end: formatDate(new Date(draft.ends_on), locale),
                          })
                        : draft.starts_on
                          ? t('startOnly', { date: formatDate(new Date(draft.starts_on), locale) })
                          : draft.ends_on
                            ? t('endOnly', { date: formatDate(new Date(draft.ends_on), locale) })
                            : t('noDates')}
                    </span>
                  </div>
                  <div className="bo-row-meta">
                    <span>{t(archived ? 'archived' : 'draft')}</span>
                    <time dateTime={draft.updated_at}>
                      {t('lastUpdated', {
                        date: formatDateTime(new Date(draft.updated_at), locale),
                      })}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <div className="bo-empty">
            <ClipboardList size={25} aria-hidden="true" />
            <h2>
              {t(
                filtering
                  ? 'searchEmpty'
                  : page > 1
                    ? 'noPage'
                    : archived
                      ? 'archiveEmpty'
                      : 'emptyTitle',
              )}
            </h2>
            {!archived && !filtering && page === 1 && (
              <>
                <p>{t('emptyBody')}</p>
                <ol className="bo-first-steps">
                  <li>{t('firstStepCalendar')}</li>
                  <li>{t('firstStepBallot')}</li>
                  <li>{t('firstStepVoters')}</li>
                  <li>{t('firstStepReview')}</li>
                </ol>
              </>
            )}
          </div>
        )}
        {!error && (page > 1 || results.length > 30) && (
          <nav className="bo-pagination" aria-label={t('pagination')}>
            {page > 1 && <Link href={pageLink(page - 1)}>{t('previous')}</Link>}
            {results.length > 30 && <Link href={pageLink(page + 1)}>{t('next')}</Link>}
          </nav>
        )}
        {!archived && !filtering && page === 1 && (
          <OrganizationDraftActivity
            client={session.client}
            tenantId={tenant.tenant_id}
            path={list}
            locale={locale}
          />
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
      .maybeSingle()
    if (error) throw new Error('Draft lookup failed')
    if (!data) notFound()
    draft = data
  }
  if (draft?.status === 'archived') {
    const { data: archivedBallot } = await session.client
      .from('election_contests')
      .select('id, title, election_choices(id, title)')
      .eq('election_id', id)
      .order('position')
      .order('position', { referencedTable: 'election_choices' })
    return (
      <Workspace
        {...workspaceProps}
        organization={tenant.name}
        canSwitch={organizations.length > 1}
        signedIn
      >
        <Link className="bo-text" href={`${list}?archives=1` as Route}>
          {t('archiveHeading')}
        </Link>
        <div className="bo-heading">
          <div>
            <h1>{draft.title}</h1>
            <p>{t('archivedDetail')}</p>
          </div>
          <DraftArchiveForm
            action={updateDraftArchive.bind(null, locale, slug, id, draft.updated_at, false)}
            label={t('restoreArchive')}
            confirm={t('restoreConfirm')}
            conflict={t('conflict')}
            unavailable={t('retryBody')}
          />
        </div>
        <section aria-label={t('details')}>
          <p>
            {[
              t('starts'),
              draft.starts_on ? formatDate(new Date(draft.starts_on), locale) : '—',
            ].join(' · ')}
          </p>
          <p>
            {[t('ends'), draft.ends_on ? formatDate(new Date(draft.ends_on), locale) : '—'].join(
              ' · ',
            )}
          </p>
          {archivedBallot?.map((contest) => (
            <section key={contest.id}>
              <h2>{contest.title}</h2>
              <ul>
                {contest.election_choices.map((choice) => (
                  <li key={choice.id}>{choice.title}</li>
                ))}
              </ul>
            </section>
          ))}
        </section>
        <DraftActivity
          client={session.client}
          electionId={id}
          path={`${list}/${id}` as Route}
          page={search.activite}
          locale={locale}
        />
      </Workspace>
    )
  }

  const confirmation =
    draft && (search.saved === '1' || search.regles === '1') ? await cookies() : null
  const saved = search.saved === '1' && confirmation?.get('pv-draft-saved')?.value === id
  const rulesSaved = search.regles === '1' && confirmation?.get('pv-rules-saved')?.value === id
  const votersPage = /^\d{1,5}$/.test(search.liste ?? '') ? Math.max(1, Number(search.liste)) : 1
  const voterOffset = (votersPage - 1) * 25
  const voterFilter =
    search.eligibilite === 'eligible' || search.eligibilite === 'ineligible'
      ? search.eligibilite
      : null
  const draftPath = `${list}/${id}` as Route
  const votersLink = (page: number, filter = voterFilter) => {
    const params = new URLSearchParams({ liste: String(page) })
    if (filter) params.set('eligibilite', filter)
    return `${draftPath}?${params}#voters` as Route
  }
  const voterQuery = draft
    ? session.client
        .from('election_voters')
        .select('id, email, eligible, revision')
        .eq('election_id', id)
    : null
  if (voterFilter) voterQuery?.eq('eligible', voterFilter === 'eligible')
  const messageLocale =
    search.langueMessage === 'fr' || search.langueMessage === 'en' ? search.langueMessage : locale
  const [
    messages,
    communicationsCopy,
    messageCopy,
    ballot,
    voters,
    rules,
    readiness,
    ballotCopy,
    votersCopy,
    rulesCopy,
    electionIdentity,
  ] = await Promise.all([
    draft
      ? session.client
          .from('election_messages')
          .select('kind, subject, body, revision')
          .eq('election_id', id)
          .eq('locale', messageLocale)
      : null,
    getTranslations({ locale, namespace: 'electionMessages' }),
    getTranslations({ locale: messageLocale, namespace: 'electionMessages' }),
    draft
      ? session.client
          .from('election_contests')
          .select('*, election_choices(*)')
          .eq('election_id', id)
          .order('position')
          .order('position', { referencedTable: 'election_choices' })
      : null,
    voterQuery?.order('email').range(voterOffset, voterOffset + 25),
    draft
      ? session.client
          .from('elections')
          .select(electionRulesColumns)
          .eq('id', id)
          .eq('tenant_id', tenant.tenant_id)
          .eq('status', 'draft')
          .maybeSingle()
      : null,
    draft
      ? session.client
          .rpc('inspect_election_draft', { p_election: id, p_tenant: tenant.tenant_id })
          .maybeSingle()
      : null,
    getTranslations({ locale, namespace: 'contest' }),
    getTranslations({ locale, namespace: 'voters' }),
    getTranslations({ locale, namespace: 'electionRules' }),
    draft
      ? session.client
          .from('elections')
          .select(electionIdentityColumns)
          .eq('id', id)
          .eq('tenant_id', tenant.tenant_id)
          .eq('status', 'draft')
          .maybeSingle()
      : null,
  ])
  const preflight = readiness?.data
  const eligibleCount = preflight?.eligible_count ?? null
  const preparationSteps = [
    {
      target: 'draft-details',
      label: t('stepCalendar'),
      complete: preflight && !preflight.missing_dates,
      pending: t('calendarPending'),
    },
    {
      target: 'ballot',
      label: t('stepBallot'),
      complete: preflight && preflight.contest_count > 0 && preflight.incomplete_contests === 0,
      pending: preflight?.contest_count
        ? ballotCopy('reviewIncompleteContests', { count: preflight.incomplete_contests })
        : ballotCopy('empty'),
    },
    {
      target: 'voters',
      label: t('stepVoters'),
      complete: preflight && preflight.eligible_count > 0,
      pending: votersCopy('noEligible'),
    },
    {
      target: 'rules',
      label: t('stepRules'),
      complete: preflight && !preflight.missing_tie_policy,
      pending: rulesCopy('incomplete'),
    },
  ]
  const nextStep = preflight ? preparationSteps.find((step) => !step.complete) : undefined
  const customIdentity = electionIdentity?.data && {
    display_name: electionIdentity.data.brand_name,
    accent_color: electionIdentity.data.brand_accent_color,
    support_email: electionIdentity.data.brand_support_email,
  }
  const presentation = resolvePresentation(customIdentity, organizationPresentation)
  const contestLabels: ContestLabels = {
    kind: ballotCopy('kind'),
    office: ballotCopy('office'),
    question: ballotCopy('question'),
    title: ballotCopy('title'),
    description: ballotCopy('description'),
    position: ballotCopy('position'),
    seats: ballotCopy('seats'),
    selections: ballotCopy('selections'),
    save: ballotCopy('save'),
    add: ballotCopy('add'),
    remove: ballotCopy('remove'),
    removeConfirmation: ballotCopy('removeConfirmation'),
    saving: t('saving'),
    invalid: ballotCopy('invalid'),
    conflict: ballotCopy('conflict'),
    unavailable: ballotCopy('unavailable'),
    positionUsed: ballotCopy('positionUsed'),
  }
  const usedPositions = new Set(ballot?.data?.map((contest) => contest.position))
  const nextPosition = Array.from({ length: 100 }, (_, index) => index + 1).find(
    (position) => !usedPositions.has(position),
  )
  const reviews = ballot?.data?.flatMap((contest) => {
    const issues = reviewContest(contest)
    return issues.length ? [{ id: contest.id, title: contest.title, issues }] : []
  })

  return (
    <Workspace
      {...workspaceProps}
      organization={tenant.name}
      canSwitch={organizations.length > 1}
      signedIn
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
      {saved && (
        <p role="status" className="bo-success">
          {t('saved')}
        </p>
      )}
      {draft && (
        <section className="bo-preparation-panel" aria-labelledby="preparation-heading">
          <h2 id="preparation-heading">{t('preparationHeading')}</h2>
          {preflight ? (
            <ol>
              {preparationSteps.map(({ target, label, complete, pending }) => (
                <li key={target} data-complete={complete ? 'true' : 'false'}>
                  <a href={`#${target}`}>{label}</a>
                  <span>{t(complete ? 'stepComplete' : 'stepPending')}</span>
                  {!complete && <p>{pending}</p>}
                </li>
              ))}
            </ol>
          ) : (
            <p role="status">{ballotCopy('reviewUnavailable')}</p>
          )}
          {nextStep ? (
            <a className={buttonClassName()} href={`#${nextStep.target}`}>
              {t('continuePreparation', { step: nextStep.label })}
            </a>
          ) : preflight && ballot?.data ? (
            <a className={buttonClassName()} href="#ballot-preview">
              {t('previewPreparedBallot')}
            </a>
          ) : null}
          <p>{ballotCopy('publicationPending')}</p>
        </section>
      )}
      {draft && (
        <nav className="bo-section-nav" aria-label={t('draftNavigation')}>
          <a href="#draft-details">{t('details')}</a>
          {ballot && <a href="#ballot">{ballotCopy('heading')}</a>}
          {ballot?.data && <a href="#ballot-preview">{ballotCopy('preview')}</a>}
          {voters && <a href="#voters">{votersCopy('heading')}</a>}
          <a href="#rules">{rulesCopy('heading')}</a>
          <a href="#election-identity">{identityCopy('electionHeading')}</a>
          {messages && <a href="#messages">{communicationsCopy('heading')}</a>}
          <a href="#draft-activity">{t('activity')}</a>
        </nav>
      )}
      <div className="bo-detail">
        <section id="draft-details" aria-label={t('details')} tabIndex={-1}>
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
      </div>
      {ballot && (
        <section id="ballot" className="bo-ballot" aria-labelledby="ballot-heading" tabIndex={-1}>
          <h2 id="ballot-heading">{ballotCopy('heading')}</h2>
          {ballot.data && (
            <a className="bo-text" href="#ballot-preview">
              {ballotCopy('preview')}
            </a>
          )}
          {ballot.error ? (
            <p role="status">{ballotCopy('unavailable')}</p>
          ) : (
            <>
              {ballot.data.length === 0 && (
                <BallotTemplateForm
                  action={applyElectionTemplate.bind(null, locale, slug, id)}
                  heading={ballotCopy('templateHeading')}
                  options={[
                    {
                      key: 'office',
                      label: ballotCopy('templateOffice'),
                      description: ballotCopy('templateOfficeHelp'),
                    },
                    {
                      key: 'board',
                      label: ballotCopy('templateBoard'),
                      description: ballotCopy('templateBoardHelp'),
                    },
                    {
                      key: 'yes_no',
                      label: ballotCopy('templateQuestion'),
                      description: ballotCopy('templateQuestionHelp'),
                    },
                  ]}
                  pendingText={t('saving')}
                  descriptions={{
                    conflict: ballotCopy('templateConflict'),
                    unavailable: ballotCopy('unavailable'),
                  }}
                />
              )}
              {ballot.data.map(({ election_choices: choices, ...contest }) => {
                const firstFreeChoice = Array.from({ length: 100 }, (_, index) => index + 1).find(
                  (position) => !choices.some((choice) => choice.position === position),
                )
                const choiceLabels: ChoiceLabels = {
                  ...contestLabels,
                  title: ballotCopy(contest.kind === 'office' ? 'candidateName' : 'optionName'),
                  add: ballotCopy(contest.kind === 'office' ? 'addCandidate' : 'addOption'),
                  confirm: ballotCopy('removeChoiceConfirmation'),
                  duplicate: ballotCopy('duplicateChoice'),
                }
                return (
                  <details
                    className="bo-contest"
                    key={`${contest.id}:${contest.revision}`}
                    id={`contest-${contest.id}`}
                    open={search.poste === contest.id || undefined}
                  >
                    <summary>
                      {contest.position}. {contest.title}
                    </summary>
                    <ContestForm
                      contest={contest}
                      position={contest.position}
                      action={saveContest.bind(
                        null,
                        locale,
                        slug,
                        id,
                        contest.id,
                        contest.revision,
                      )}
                      labels={contestLabels}
                    />
                    <h3>{ballotCopy(contest.kind === 'office' ? 'candidates' : 'options')}</h3>
                    {choices.length === 0 && <p>{ballotCopy('noChoices')}</p>}
                    {choices.map((choice) => (
                      <details className="bo-contest" key={`${choice.id}:${choice.revision}`}>
                        <summary>
                          {choice.position}. {choice.title}
                        </summary>
                        <ChoiceForm
                          choice={choice}
                          position={choice.position}
                          labels={choiceLabels}
                          action={saveChoice.bind(
                            null,
                            locale,
                            slug,
                            id,
                            contest.id,
                            choice.id,
                            choice.revision,
                          )}
                        />
                      </details>
                    ))}
                    {firstFreeChoice ? (
                      <details className="bo-contest">
                        <summary>{choiceLabels.add}</summary>
                        <ChoiceForm
                          key={firstFreeChoice}
                          position={firstFreeChoice}
                          labels={choiceLabels}
                          action={saveChoice.bind(
                            null,
                            locale,
                            slug,
                            id,
                            contest.id,
                            randomUUID(),
                            null,
                          )}
                        />
                      </details>
                    ) : (
                      <p>{ballotCopy('choiceLimit')}</p>
                    )}
                  </details>
                )
              })}
              {nextPosition ? (
                <details className="bo-contest" open={!ballot.data.length}>
                  <summary>{ballotCopy('new')}</summary>
                  <ContestForm
                    key={nextPosition}
                    position={nextPosition}
                    action={saveContest.bind(null, locale, slug, id, randomUUID(), null)}
                    labels={contestLabels}
                  />
                </details>
              ) : (
                <p>{ballotCopy('limit')}</p>
              )}
            </>
          )}
        </section>
      )}
      {ballot?.data && (
        <section id="ballot-preview" className="bo-ballot" aria-labelledby="preview-heading">
          <h2 id="preview-heading">{ballotCopy('preview')}</h2>
          <OrganizationLogo source={organizationLogo} />
          {customIdentity && (
            <a className="bo-text" href="#election-identity">
              {identityCopy('electionHeading')}
            </a>
          )}
          <p
            className="bo-message-cta"
            style={{ background: presentation.color, color: accentText(presentation.color) }}
          >
            {presentation.name}
          </p>
          {presentation.supportEmail && (
            <p>
              {identityCopy('support')} {presentation.supportEmail}
            </p>
          )}
          <p>{ballotCopy('previewScope')}</p>
          <h3>{ballotCopy('review')}</h3>
          <ul className="bo-ballot-review">
            {reviews?.map(({ id: contestId, title, issues }) => (
              <li key={contestId}>
                <Link href={`${list}/${id}?poste=${contestId}#contest-${contestId}` as Route}>
                  {title}
                </Link>
                <ul>
                  {issues.map((issue) => (
                    <li key={issue}>{ballotCopy(issue)}</li>
                  ))}
                </ul>
              </li>
            ))}
            {preflight && (
              <li>
                <a href="#messages">
                  {ballotCopy('reviewMessages', { count: preflight.custom_messages })}
                </a>
              </li>
            )}
          </ul>
          {ballot.data.length > 0 && (
            <BallotPreview
              contests={ballot.data.map((contest) => ({
                id: contest.id,
                title: contest.title,
                description: contest.description,
                kind: contest.kind,
                seats: contest.seats,
                max_selections: contest.max_selections,
                election_choices: contest.election_choices.map(({ id, title, description }) => ({
                  id,
                  title,
                  description,
                })),
              }))}
              headings={Object.fromEntries(
                ballot.data.map((contest) => [
                  contest.id,
                  ballotCopy('previewSelectionLimit', { count: contest.max_selections }),
                ]),
              )}
              reset={ballotCopy('resetPreview')}
              rules={rules?.data}
              simulationLabels={{
                heading: ballotCopy('simulation.heading'),
                intro: ballotCopy('simulation.intro'),
                eligible: ballotCopy('simulation.eligible'),
                record: ballotCopy('simulation.record'),
                recordBlank: ballotCopy('simulation.recordBlank'),
                reset: ballotCopy('simulation.reset'),
                invalid: ballotCopy('simulation.invalid'),
                submitted: ballotCopy.raw('simulation.submitted'),
                blank: ballotCopy.raw('simulation.blank'),
                quorumMet: ballotCopy.raw('simulation.quorumMet'),
                quorumNotMet: ballotCopy.raw('simulation.quorumNotMet'),
                noQuorum: ballotCopy('simulation.noQuorum'),
                download: ballotCopy('simulation.download'),
                votes: ballotCopy.raw('simulation.votes'),
                tie: ballotCopy('simulation.tie'),
                runoff: ballotCopy('simulation.runoff'),
                shared: ballotCopy('simulation.shared'),
                documented: ballotCopy('simulation.documented'),
                unspecified: ballotCopy('simulation.unspecified'),
              }}
            />
          )}
        </section>
      )}
      {voters && (
        <section id="voters" className="bo-ballot" aria-labelledby="voters-heading" tabIndex={-1}>
          <h2 id="voters-heading">{votersCopy('heading')}</h2>
          {voters.error ? (
            <p role="status">{votersCopy('unavailable')}</p>
          ) : (
            <>
              <details className="bo-contest" open={voters.data.length === 0 && votersPage === 1}>
                <summary>{votersCopy('importHeading')}</summary>
                <a
                  className="bo-text"
                  href="data:text/csv;charset=utf-8,email%0A"
                  download="liste-electorale.csv"
                >
                  {votersCopy('template')}
                </a>
                <VoterImportForm
                  action={importVoters.bind(null, locale, slug, id)}
                  labels={{
                    addresses: votersCopy('addresses'),
                    file: votersCopy('file'),
                    help: votersCopy('help'),
                    preview: votersCopy('preview'),
                    submit: votersCopy('submit'),
                    saving: t('saving'),
                    empty: votersCopy('empty'),
                    invalid: votersCopy('invalid'),
                    limit: votersCopy('limit'),
                    unavailable: votersCopy('unavailable'),
                    validCount: votersCopy.raw('validCount'),
                    duplicateCount: votersCopy.raw('duplicateCount'),
                    invalidLines: votersCopy.raw('invalidLines'),
                    fileLimit: votersCopy('fileLimit'),
                    added: votersCopy.raw('added'),
                    skipped: votersCopy.raw('skipped'),
                  }}
                />
              </details>
              <details className="bo-contest">
                <summary>{votersCopy('searchHeading')}</summary>
                <VoterSearchForm
                  action={findDraftVoters.bind(null, slug, id, tenant.tenant_id)}
                  path={draftPath}
                  labels={{
                    query: votersCopy('searchLabel'),
                    submit: votersCopy('searchSubmit'),
                    pending: votersCopy('searchPending'),
                    none: votersCopy('searchNone'),
                    invalid: votersCopy('searchInvalid'),
                    eligible: votersCopy('eligible'),
                    ineligible: votersCopy('ineligible'),
                    unavailable: votersCopy('unavailable'),
                  }}
                />
              </details>
              <nav className="bo-pagination" aria-label={votersCopy('filterHeading')}>
                {([null, 'eligible', 'ineligible'] as const).map((filter) => (
                  <Link
                    href={votersLink(1, filter)}
                    key={filter ?? 'all'}
                    aria-current={filter === voterFilter ? 'page' : undefined}
                  >
                    {votersCopy(
                      filter === 'eligible'
                        ? 'filterEligible'
                        : filter === 'ineligible'
                          ? 'filterIneligible'
                          : 'filterAll',
                    )}
                  </Link>
                ))}
              </nav>
              {voters.data.length === 0 ? (
                <p>{votersCopy('none')}</p>
              ) : (
                <ul className="bo-rows">
                  {voters.data.slice(0, 25).map((voter) => (
                    <li key={voter.id} id={`voter-${voter.id}`}>
                      <div className="bo-voter-email">
                        <strong>{voter.email}</strong>
                        <span className="bo-dates-summary">
                          {votersCopy(voter.eligible ? 'eligible' : 'ineligible')}
                        </span>
                        <VoterAddressForm
                          action={updateVoterAddress.bind(
                            null,
                            locale,
                            slug,
                            id,
                            voter.id,
                            voter.revision,
                          )}
                          email={voter.email}
                          labels={{
                            heading: votersCopy('editHeading'),
                            email: votersCopy('editEmail'),
                            submit: votersCopy('editSubmit'),
                            pending: t('saving'),
                            saved: votersCopy('editSaved'),
                            invalid: votersCopy('editInvalid'),
                            duplicate: votersCopy('editDuplicate'),
                            conflict: ballotCopy('conflict'),
                            unavailable: votersCopy('unavailable'),
                          }}
                        />
                      </div>
                      <VoterEligibilityForm
                        key={voter.revision}
                        action={setVoterEligibility.bind(
                          null,
                          locale,
                          slug,
                          id,
                          voter.id,
                          voter.revision,
                          !voter.eligible,
                        )}
                        label={votersCopy(voter.eligible ? 'exclude' : 'include')}
                        conflict={ballotCopy('conflict')}
                        unavailable={votersCopy('unavailable')}
                      />
                    </li>
                  ))}
                </ul>
              )}
              {(votersPage > 1 || voters.data.length > 25) && (
                <nav className="bo-pagination" aria-label={votersCopy('pagination')}>
                  {votersPage > 1 && <Link href={votersLink(votersPage - 1)}>{t('previous')}</Link>}
                  {voters.data.length > 25 && (
                    <Link href={votersLink(votersPage + 1)}>{t('next')}</Link>
                  )}
                </nav>
              )}
            </>
          )}
        </section>
      )}
      {draft && (
        <section id="rules" className="bo-ballot" aria-labelledby="rules-heading" tabIndex={-1}>
          <h2 id="rules-heading">{rulesCopy('heading')}</h2>
          {rulesSaved && (
            <p role="status" className="bo-success">
              {rulesCopy('saved')}
            </p>
          )}
          {!rules?.data ? (
            <p role="status">{rulesCopy('unavailable')}</p>
          ) : (
            <ElectionRulesForm
              key={draft.updated_at}
              values={rules.data}
              eligible={eligibleCount}
              action={saveElectionRules.bind(null, locale, slug, id, draft.updated_at)}
              labels={{
                quorum: rulesCopy('quorum'),
                quorumHelp: rulesCopy('quorumHelp'),
                quorumEstimate: rulesCopy.raw('quorumEstimate'),
                blank: rulesCopy('blank'),
                blankCounts: rulesCopy('blankCounts'),
                tie: rulesCopy('tie'),
                choose: rulesCopy('choose'),
                runoff: rulesCopy('runoff'),
                shared: rulesCopy('shared'),
                documented: rulesCopy('documented'),
                instructions: rulesCopy('instructions'),
                submit: rulesCopy('submit'),
                saving: t('saving'),
                invalid: rulesCopy('invalid'),
                unavailable: rulesCopy('unavailable'),
                conflict: t('conflict'),
              }}
            />
          )}
        </section>
      )}
      {draft && (
        <section
          id="election-identity"
          className="bo-ballot"
          aria-labelledby="election-identity-heading"
        >
          <h2 id="election-identity-heading">{identityCopy('electionHeading')}</h2>
          <p>{identityCopy('electionIntro')}</p>
          {customIdentity ? (
            <OrganizationIdentityForm
              officialName={organizationPresentation.name}
              inheritedAccent={organizationPresentation.color}
              inheritedSupport={organizationPresentation.supportEmail}
              values={customIdentity}
              action={saveElectionIdentity.bind(null, locale, slug, id, draft.updated_at)}
              labels={{
                name: identityCopy('name'),
                accent: identityCopy('accent'),
                supportEmail: identityCopy('supportEmail'),
                save: identityCopy('electionSave'),
                saving: t('saving'),
                invalid: identityCopy('invalid'),
                conflict: t('conflict'),
                unavailable: identityCopy('unavailable'),
                saved: identityCopy('electionSaved'),
              }}
            />
          ) : (
            <p role="status">{identityCopy('unavailable')}</p>
          )}
        </section>
      )}
      {messages && draft && (
        <section id="messages" className="bo-ballot" aria-labelledby="messages-heading">
          <h2 id="messages-heading">{communicationsCopy('heading')}</h2>
          <p>{communicationsCopy('draftOnly')}</p>
          <nav className="bo-pagination" aria-label={communicationsCopy('language')}>
            {(['fr', 'en'] as const).map((language) => (
              <a
                key={language}
                href={`${list}/${id}?langueMessage=${language}#messages` as Route}
                lang={language}
                aria-current={language === messageLocale ? 'page' : undefined}
              >
                {language === 'fr' ? 'Français' : 'English'}
              </a>
            ))}
          </nav>
          {messages.error ? (
            <p role="status">{communicationsCopy('unavailable')}</p>
          ) : (
            electionMessageKinds.map((kind) => {
              const savedMessage = messages.data.find((message) => message.kind === kind)
              const defaults = {
                subject: messageCopy.raw(`${kind}.subject`),
                body: messageCopy.raw(`${kind}.body`),
              }
              return (
                <details className="bo-contest" key={`${messageLocale}:${kind}`}>
                  <summary>{communicationsCopy(`${kind}.label`)}</summary>
                  <ElectionMessageForm
                    action={saveElectionMessage.bind(
                      null,
                      locale,
                      slug,
                      id,
                      messageLocale,
                      kind,
                      savedMessage?.revision ?? null,
                    )}
                    values={savedMessage ?? defaults}
                    defaults={defaults}
                    context={{ election: draft.title, organization: presentation.name }}
                    testDelivery={
                      electionTestMailbox()
                        ? {
                            action: sendElectionTestMessage.bind(null, slug, id, {
                              election: draft.title,
                              organization: presentation.name,
                            }),
                            label: communicationsCopy('testSend'),
                            delivered: communicationsCopy('testDelivered'),
                            unavailable: communicationsCopy('testUnavailable'),
                          }
                        : undefined
                    }
                    logo={organizationLogo}
                    accent={presentation.color}
                    supportEmail={presentation.supportEmail}
                    callToAction={messageCopy(`${kind}.action`)}
                    labels={{
                      subject: communicationsCopy('subject'),
                      body: communicationsCopy('body'),
                      preview: communicationsCopy('preview'),
                      download: communicationsCopy('download'),
                      previewNotice: messageCopy('previewNotice'),
                      save: communicationsCopy('save'),
                      saving: t('saving'),
                      restore: communicationsCopy('restore'),
                      variables: communicationsCopy('variables'),
                      saved: communicationsCopy('saved'),
                      invalid: communicationsCopy('invalid'),
                      conflict: t('conflict'),
                      unavailable: communicationsCopy('unavailable'),
                    }}
                  />
                </details>
              )
            })
          )}
        </section>
      )}
      {draft && (
        <DraftActivity
          client={session.client}
          electionId={id}
          path={`${list}/${id}` as Route}
          page={search.activite}
          locale={locale}
        />
      )}
      {draft && (
        <DuplicateDraftForm
          action={duplicateElectionDraft.bind(null, locale, slug, id, randomUUID())}
          title={t('copyTitle', { title: draft.title }).slice(0, 160)}
          labels={{
            heading: t('copyHeading'),
            intro: t('copyIntro'),
            title: t('copyTitleLabel'),
            submit: t('copySubmit'),
            pending: t('saving'),
            invalid: t('requiredTitle'),
            unavailable: t('retryBody'),
            conflict: t('copyConflict'),
          }}
        />
      )}
      {draft && (
        <DraftArchiveForm
          action={updateDraftArchive.bind(null, locale, slug, id, draft.updated_at, true)}
          label={t('archiveDraft')}
          confirm={t('archiveConfirm')}
          conflict={t('conflict')}
          unavailable={t('retryBody')}
        />
      )}
    </Workspace>
  )
}

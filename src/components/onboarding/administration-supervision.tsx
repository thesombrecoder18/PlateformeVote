import 'server-only'
import type { Route } from 'next'
import Link from 'next/link'
import { ArrowUpRight, Building2, History } from 'lucide-react'
import type { Locale } from '@/types'
import type { Database } from '@/types/database'
import { createAdminSupabaseClient } from '@/lib/supabase/admin'
import { administrationCopy } from '@/lib/onboarding/administration-copy'
import { onboardingCopy } from '@/lib/onboarding/copy'
import { formatDateTime, formatNumber } from '@/lib/i18n/format'
import { centralSession, type onboardingClient } from '@/lib/onboarding/session'
import { queueFilters, type QueueQuery } from './administration-requests'

type Client = Awaited<ReturnType<typeof onboardingClient>>
type OrganizationStatus = Database['public']['Enums']['organization_status']

// Tenant-facing organization policies are intentionally narrower than platform supervision.
// Scope privileged reads to the organization directory, after verifying role and MFA.
async function organizationDirectory() {
  if (!(await centralSession())) throw new Error('Administration access required')
  return createAdminSupabaseClient().from('organizations')
}

async function getActivity(client: Client, offset: number, limit: number) {
  const { data, error } = await client
    .from('onboarding_audit')
    .select('id,request_id,actor_id,event,created_at')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + limit - 1)
  if (error) throw new Error('Unable to load administration activity')
  return data
}

async function ActivityList({
  entries,
  locale,
  client,
}: {
  entries: Awaited<ReturnType<typeof getActivity>>
  locale: Locale
  client: Client
}) {
  const labels = administrationCopy(locale)
  const copy = onboardingCopy(locale)
  const events: Record<string, string> = { ...copy.events, ...labels.auditEvents }
  const ids = [...new Set(entries.flatMap(({ request_id }) => (request_id ? [request_id] : [])))]
  const [requests, directory] = await Promise.all([
    ids.length ? client.from('workspace_requests').select('id,organization').in('id', ids) : null,
    entries.some(({ actor_id }) => actor_id) ? client.rpc('list_platform_administrators') : null,
  ])
  if (requests?.error || directory?.error) throw new Error('Unable to load audit context')
  const subjects = new Map(requests?.data?.map(({ id, organization }) => [id, organization]))
  const actors = new Map(directory?.data?.map(({ user_id, email }) => [user_id, email]))
  return entries.length ? (
    <ol className="admin-activity-list">
      {entries.map((entry) => (
        <li key={entry.id}>
          <History size={17} aria-hidden="true" />
          <div>
            <strong>{events[entry.event] ?? entry.event}</strong>
            <time dateTime={entry.created_at}>
              {formatDateTime(new Date(entry.created_at), locale)}
            </time>
            {entry.actor_id && actors.has(entry.actor_id) && (
              <small>{actors.get(entry.actor_id)}</small>
            )}
          </div>
          {entry.request_id && (
            <Link
              className="admin-link"
              href={`/${locale}/administration/demandes/${entry.request_id}` as Route}
            >
              {subjects.get(entry.request_id) ?? labels.open}{' '}
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          )}
        </li>
      ))}
    </ol>
  ) : (
    <p className="admin-muted">{labels.noHistory}</p>
  )
}

export async function AdministrationOverview({
  client,
  locale,
}: {
  client: Client
  locale: Locale
}) {
  const labels = administrationCopy(locale)
  const base = `/${locale}/administration`
  const counts = [
    { label: labels.pendingRequests, status: 'submitted' },
    { label: labels.reviewingRequests, status: 'under_review' },
    { label: labels.waitingRequests, status: 'needs_information' },
  ]
  const [requests, organizations, activity] = await Promise.all([
    Promise.all(
      counts.map(({ status }) =>
        client
          .from('workspace_requests')
          .select('id', { head: true, count: 'exact' })
          .eq('status', status),
      ),
    ),
    organizationDirectory().then((table) =>
      table.select('tenant_id', { head: true, count: 'exact' }).eq('status', 'active'),
    ),
    getActivity(client, 0, 6),
  ])
  if (organizations.error || requests.some(({ error }) => error))
    throw new Error('Unable to load supervision metrics')

  return (
    <>
      <header className="admin-page-heading">
        <h1>{labels.overview}</h1>
        <p>{labels.overviewIntro}</p>
      </header>
      <ul className="admin-metrics">
        {counts.map(({ label, status }, index) => (
          <li key={status}>
            <Link className="admin-panel admin-metric" href={`${base}?status=${status}` as Route}>
              <span>
                {label}
                <ArrowUpRight size={15} aria-hidden="true" />
              </span>
              <strong>{formatNumber(requests[index].count ?? 0, locale)}</strong>
            </Link>
          </li>
        ))}
        <li>
          <Link
            className="admin-panel admin-metric"
            href={`${base}/organisations?status=active` as Route}
          >
            <span>
              {labels.activeOrganizations}
              <ArrowUpRight size={15} aria-hidden="true" />
            </span>
            <strong>{formatNumber(organizations.count ?? 0, locale)}</strong>
          </Link>
        </li>
      </ul>
      <section className="admin-panel admin-section">
        <h2>{labels.recentActivity}</h2>
        <ActivityList entries={activity} locale={locale} client={client} />
        <Link className="admin-link" href={`${base}/activite` as Route}>
          {labels.openActivity}
        </Link>
      </section>
    </>
  )
}

export async function AdministrationOrganizations({
  locale,
  input,
}: {
  locale: Locale
  input: QueueQuery
}) {
  const labels = administrationCopy(locale)
  const copy = onboardingCopy(locale)
  const base = `/${locale}/administration/organisations`
  const { query, page } = queueFilters(input)
  const statuses = Object.keys(labels.organizationStatuses) as OrganizationStatus[]
  const status = statuses.find((value) => value === input.status)
  const offset = (page - 1) * 20
  let rows = (await organizationDirectory()).select('tenant_id,name,slug,status,created_at')
  if (status) rows = rows.eq('status', status)
  if (query) rows = rows.ilike('name', '%' + query.replace(/[\\%_]/g, '\\$&') + '%')
  const { data, error } = await rows
    .order('name')
    .order('tenant_id')
    .range(offset, offset + 20)
  if (error) throw new Error('Unable to load organizations')
  const suffix = new URLSearchParams()
  if (query) suffix.set('q', query)
  if (status) suffix.set('status', status)
  return (
    <>
      <header className="admin-page-heading">
        <h1>{labels.organizations}</h1>
        <p>{labels.organizationsIntro}</p>
      </header>
      <section className="admin-panel" aria-label={labels.organizations}>
        <form action={base} className="admin-filters" role="search">
          <label className="admin-filter">
            <span className="sr-only">{labels.organizationSearch}</span>
            <input
              name="q"
              type="search"
              defaultValue={query}
              placeholder={labels.organizationSearch}
              maxLength={120}
            />
          </label>
          <label className="admin-filter">
            <span className="sr-only">{labels.status}</span>
            <select name="status" defaultValue={status ?? ''}>
              <option value="">{labels.allStatuses}</option>
              {statuses.map((value) => (
                <option key={value} value={value}>
                  {labels.organizationStatuses[value]}
                </option>
              ))}
            </select>
          </label>
          <button className="admin-button admin-primary">{labels.searchButton}</button>
        </form>
        {data.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">{copy.organization}</th>
                <th scope="col">{labels.status}</th>
                <th scope="col" className="admin-wide-column">
                  {labels.organizationCreated}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.slice(0, 20).map((row) => (
                <tr key={row.tenant_id}>
                  <th scope="row">
                    {row.name}
                    <small>{row.slug}</small>
                  </th>
                  <td>
                    <span className="admin-status" data-status={row.status}>
                      {labels.organizationStatuses[row.status]}
                    </span>
                  </td>
                  <td className="admin-wide-column">
                    {formatDateTime(new Date(row.created_at), locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="admin-empty">
            <Building2 size={25} aria-hidden="true" />
            <h2>{labels.noOrganizations}</h2>
            {(query || status || page > 1) && (
              <Link className="admin-link" href={base as Route}>
                {labels.reset}
              </Link>
            )}
          </div>
        )}
        <Pagination
          locale={locale}
          base={base}
          page={page}
          next={data.length > 20}
          suffix={suffix}
        />
      </section>
    </>
  )
}

function Pagination({
  locale,
  base,
  page,
  next,
  suffix = new URLSearchParams(),
}: {
  locale: Locale
  base: string
  page: number
  next: boolean
  suffix?: URLSearchParams
}) {
  const copy = onboardingCopy(locale)
  if (page === 1 && !next) return null
  function link(target: number) {
    const params = new URLSearchParams(suffix)
    if (target > 1) params.set('page', String(target))
    return (base + (params.size ? '?' + params.toString() : '')) as Route
  }
  return (
    <nav className="admin-pagination" aria-label={administrationCopy(locale).pagination}>
      {page > 1 && (
        <Link className="admin-button" href={link(page - 1)}>
          {copy.previous}
        </Link>
      )}
      <span>Page {page}</span>
      {next && (
        <Link className="admin-button" href={link(page + 1)}>
          {copy.next}
        </Link>
      )}
    </nav>
  )
}

export async function AdministrationActivity({
  client,
  locale,
  page,
}: {
  client: Client
  locale: Locale
  page: number
}) {
  const labels = administrationCopy(locale)
  const data = await getActivity(client, (page - 1) * 20, 21)
  return (
    <>
      <header className="admin-page-heading">
        <h1>{labels.activity}</h1>
        <p>{labels.activityIntro}</p>
      </header>
      <section className="admin-panel admin-section">
        <ActivityList entries={data.slice(0, 20)} locale={locale} client={client} />
      </section>
      <Pagination
        locale={locale}
        base={`/${locale}/administration/activite`}
        page={page}
        next={data.length > 20}
      />
    </>
  )
}

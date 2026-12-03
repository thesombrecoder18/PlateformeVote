import type { Route } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowUpRight, ClipboardList, Search } from 'lucide-react'
import type { Locale } from '@/types'
import { downloadDocument, reviewRequest } from '@/lib/onboarding/actions'
import { onboardingCopy } from '@/lib/onboarding/copy'
import { administrationCopy } from '@/lib/onboarding/administration-copy'
import type { onboardingClient } from '@/lib/onboarding/session'
import { formatDateTime } from '@/lib/i18n/format'
import { AdministrationDecision, type Decision } from './administration-decision'
import { OnboardingForm } from './forms'

type Client = Awaited<ReturnType<typeof onboardingClient>>
const queueStatuses = [
  'submitted',
  'under_review',
  'needs_information',
  'approved',
  'active',
  'rejected',
] as const
type QueueStatus = (typeof queueStatuses)[number]

export type QueueQuery = Record<string, string | string[] | undefined>

export function queueFilters(input: QueueQuery) {
  const query = typeof input.q === 'string' ? input.q.trim().slice(0, 120) : ''
  const status = queueStatuses.find((value) => value === input.status)
  const oldest = input.order === 'oldest'
  const page =
    typeof input.page === 'string' && /^\d{1,4}$/.test(input.page)
      ? Math.max(1, Number(input.page))
      : 1
  return { query, status, oldest, page }
}

export function queueSuffix(filters: ReturnType<typeof queueFilters>, page = filters.page) {
  const params = new URLSearchParams()
  if (filters.query) params.set('q', filters.query)
  if (filters.status) params.set('status', filters.status)
  if (filters.oldest) params.set('order', 'oldest')
  if (page > 1) params.set('page', String(page))
  return params.size ? '?' + params.toString() : ''
}

function Status({ status, locale }: { status: string; locale: Locale }) {
  const copy = onboardingCopy(locale)
  return (
    <span className="admin-status" data-status={status}>
      {copy.status[status as QueueStatus] ?? status}
    </span>
  )
}

export async function AdministrationQueue({
  client,
  locale,
  filters,
}: {
  client: Client
  locale: Locale
  filters: ReturnType<typeof queueFilters>
}) {
  const copy = onboardingCopy(locale)
  const labels = administrationCopy(locale)
  const base = `/${locale}/administration`
  const { query, status, oldest, page } = filters
  const offset = (page - 1) * 20
  let rows = client
    .from('workspace_requests')
    .select('id,email,contact,organization,status,created_at')
  if (status) rows = rows.eq('status', status)
  if (query) {
    const pattern = '%' + query.replace(/[\\%_]/g, '\\$&') + '%'
    const literal = '"' + pattern.replace(/[\\"]/g, '\\$&') + '"'
    rows = rows.or(`organization.ilike.${literal},contact.ilike.${literal},email.ilike.${literal}`)
  }
  const { data, error } = await rows
    .order('created_at', { ascending: oldest })
    .order('id')
    .range(offset, offset + 20)
  if (error) throw new Error('Unable to load workspace requests')
  const suffix = queueSuffix(filters)

  return (
    <>
      <header className="admin-page-heading">
        <h1>{copy.requests}</h1>
        <p>{labels.queueIntro}</p>
      </header>
      <section className="admin-panel" aria-label={copy.requests}>
        <form action={base} className="admin-filters" role="search">
          <label className="admin-search">
            <span className="sr-only">{labels.search}</span>
            <Search size={18} aria-hidden="true" />
            <input
              name="q"
              type="search"
              defaultValue={query}
              placeholder={labels.search}
              maxLength={120}
            />
          </label>
          <label className="admin-filter">
            <span className="sr-only">{labels.status}</span>
            <select name="status" defaultValue={status ?? ''}>
              <option value="">{labels.allStatuses}</option>
              {queueStatuses.map((value) => (
                <option key={value} value={value}>
                  {copy.status[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-filter">
            <span className="sr-only">{labels.order}</span>
            <select name="order" defaultValue={oldest ? 'oldest' : ''}>
              <option value="">{labels.newest}</option>
              <option value="oldest">{labels.oldest}</option>
            </select>
          </label>
          <button className="admin-button admin-primary">{labels.searchButton}</button>
        </form>
        {!data.length ? (
          <div className="admin-empty">
            <ClipboardList size={26} aria-hidden="true" />
            <h2>{query || status || page > 1 ? labels.noResults : copy.noRequests}</h2>
            {query || status || page > 1 ? (
              <Link className="admin-link" href={base as Route}>
                {labels.reset}
              </Link>
            ) : (
              <p>{labels.emptyHelp}</p>
            )}
          </div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">{copy.organization}</th>
                <th scope="col" className="admin-wide-column">
                  {copy.contact}
                </th>
                <th scope="col" className="admin-wide-column">
                  {labels.received}
                </th>
                <th scope="col">{labels.status}</th>
              </tr>
            </thead>
            <tbody>
              {data.slice(0, 20).map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <Link
                      className="admin-row-link"
                      href={`${base}/demandes/${row.id}${suffix}` as Route}
                    >
                      {row.organization}
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                    <small>{row.email}</small>
                  </th>
                  <td className="admin-wide-column">{row.contact}</td>
                  <td className="admin-wide-column">
                    {formatDateTime(new Date(row.created_at), locale)}
                  </td>
                  <td>
                    <Status status={row.status} locale={locale} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {(page > 1 || data.length > 20) && (
          <nav aria-label={copy.requests} className="admin-pagination">
            {page > 1 && (
              <Link
                className="admin-button"
                href={`${base}${queueSuffix(filters, page - 1)}` as Route}
              >
                {copy.previous}
              </Link>
            )}
            <span>Page {page}</span>
            {data.length > 20 && (
              <Link
                className="admin-button"
                href={`${base}${queueSuffix(filters, page + 1)}` as Route}
              >
                {copy.next}
              </Link>
            )}
          </nav>
        )}
      </section>
    </>
  )
}

export async function AdministrationRequest({
  client,
  locale,
  id,
  filters,
}: {
  client: Client
  locale: Locale
  id: string
  filters: ReturnType<typeof queueFilters>
}) {
  const copy = onboardingCopy(locale)
  const labels = administrationCopy(locale)
  const { data: request, error } = await client
    .from('workspace_requests')
    .select('id,email,contact,organization,details,supplement,status,document_path,created_at')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error('Unable to load workspace request')
  if (!request) notFound()

  const [history, delivery, directory] = await Promise.all([
    client
      .from('onboarding_audit')
      .select('id,actor_id,event,reason,created_at')
      .eq('request_id', id)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false }),
    request.status === 'active' ? client.rpc('workspace_invitation_delivery', { p_id: id }) : null,
    client.rpc('list_platform_administrators'),
  ])
  if (history.error || delivery?.error || directory.error)
    throw new Error('Unable to load request history')
  const actors = new Map(directory.data.map(({ user_id, email }) => [user_id, email]))
  const review = { value: 'under_review', label: copy.review }
  const information = { value: 'needs_information', label: copy.needsInformation, reason: true }
  const previousInformation = history.data.find(({ event }) => event === 'needs_information')
  const options: Decision[] =
    {
      submitted: [review],
      needs_information: [
        {
          ...information,
          label: labels.resendInformation,
          initialReason: previousInformation?.reason ?? '',
        },
        review,
      ],
      under_review: [
        information,
        { value: 'approve', label: copy.approve, reason: true },
        { value: 'reject', label: copy.reject, reason: true, danger: true },
      ],
      active: delivery?.data !== 'used' ? [{ value: 'resend', label: copy.resend }] : [],
    }[request.status] ?? []

  return (
    <>
      <Link
        className="admin-link admin-back"
        href={`/${locale}/administration${queueSuffix(filters)}` as Route}
      >
        <ArrowLeft size={17} aria-hidden="true" />
        {labels.back}
      </Link>
      <header className="admin-page-heading">
        <h1>{request.organization}</h1>
        <p>
          {labels.dossier} <span aria-hidden="true">·</span>{' '}
          {formatDateTime(new Date(request.created_at), locale)}
        </p>
      </header>
      <div className="admin-detail-grid">
        <section className="admin-panel admin-section">
          <h2>{copy.organization}</h2>
          <dl className="admin-record">
            <div>
              <dt>{copy.contact}</dt>
              <dd>{request.contact}</dd>
            </div>
            <div>
              <dt>{copy.email}</dt>
              <dd>{request.email}</dd>
            </div>
            {request.details && (
              <div>
                <dt>{copy.details}</dt>
                <dd>{request.details}</dd>
              </div>
            )}
            {request.supplement && (
              <div>
                <dt>{copy.supplement}</dt>
                <dd>{request.supplement}</dd>
              </div>
            )}
          </dl>
          {request.document_path && (
            <OnboardingForm
              action={downloadDocument.bind(null, id)}
              copy={copy}
              submit={copy.attachment}
            />
          )}
        </section>
        <section className="admin-panel admin-section">
          <h2>{labels.decision}</h2>
          <Status status={request.status} locale={locale} />
          {delivery?.data && (
            <p className="admin-muted">
              {copy.delivery[delivery.data as keyof typeof copy.delivery]}
            </p>
          )}
          <AdministrationDecision
            action={reviewRequest.bind(null, locale, id)}
            options={options}
            labels={labels}
            copy={copy}
          />
        </section>
        <section className="admin-panel admin-section admin-history">
          <h2>{copy.history}</h2>
          {!history.data.length && <p className="admin-muted">{labels.noHistory}</p>}
          <ol>
            {history.data.map((entry) => (
              <li key={entry.id}>
                <strong>
                  {copy.events[entry.event as keyof typeof copy.events] ?? entry.event}
                </strong>
                <small>
                  {formatDateTime(new Date(entry.created_at), locale)}
                  {entry.actor_id &&
                    actors.has(entry.actor_id) &&
                    ` · ${actors.get(entry.actor_id)}`}
                </small>
                {entry.reason && <p>{entry.reason}</p>}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  )
}

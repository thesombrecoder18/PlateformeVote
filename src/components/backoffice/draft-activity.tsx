import type { Route } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import type { Locale } from '@/types'
import { formatDateTime } from '@/lib/i18n/format'

const pageSize = 10

export async function OrganizationDraftActivity({
  client,
  tenantId,
  path,
  locale,
}: {
  client: SupabaseClient<Database>
  tenantId: string
  path: Route
  locale: Locale
}) {
  const [{ data }, t] = await Promise.all([
    client
      .from('election_draft_activity')
      .select('id, election_id, occurred_at, event, affected_count, elections!inner(title)')
      .eq('elections.tenant_id', tenantId)
      .order('id', { ascending: false })
      .limit(5),
    getTranslations({ locale, namespace: 'draftActivity' }),
  ])
  if (!data?.length) return null

  return (
    <section className="bo-ballot" aria-labelledby="organization-activity-heading">
      <h2 id="organization-activity-heading" className="bo-section-title">
        {t('recent')}
      </h2>
      <ul className="bo-rows">
        {data.map(({ id, election_id, occurred_at, event, affected_count, elections }) => (
          <li key={id}>
            <div>
              <Link href={`${path}/${election_id}#draft-activity` as Route}>{elections.title}</Link>
              <span className="bo-dates-summary">{t(event, { count: affected_count })}</span>
            </div>
            <time dateTime={occurred_at}>{formatDateTime(new Date(occurred_at), locale)}</time>
          </li>
        ))}
      </ul>
    </section>
  )
}

export async function DraftActivity({
  client,
  electionId,
  path,
  page,
  locale,
}: {
  client: SupabaseClient<Database>
  electionId: string
  path: Route
  page: string | undefined
  locale: Locale
}) {
  const pageNumber = /^\d{1,5}$/.test(page ?? '') ? Math.max(1, Number(page)) : 1
  const offset = (pageNumber - 1) * pageSize
  const [{ data, error }, t] = await Promise.all([
    client
      .from('election_draft_activity')
      .select('id, occurred_at, event, affected_count')
      .eq('election_id', electionId)
      .order('id', { ascending: false })
      .range(offset, offset + pageSize),
    getTranslations({ locale, namespace: 'draftActivity' }),
  ])
  const pageLink = (newPage: number) => `${path}?activite=${newPage}#draft-activity` as Route

  return (
    <section id="draft-activity" className="bo-ballot" aria-labelledby="draft-activity-heading">
      <h2 id="draft-activity-heading">{t('heading')}</h2>
      {error ? (
        <p role="status">{t('unavailable')}</p>
      ) : data.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <ul className="bo-rows">
          {data.slice(0, pageSize).map(({ id, occurred_at, event, affected_count }) => (
            <li key={id}>
              <span>{t(event, { count: affected_count })}</span>
              <time dateTime={occurred_at}>{formatDateTime(new Date(occurred_at), locale)}</time>
            </li>
          ))}
        </ul>
      )}
      {!error && (pageNumber > 1 || data.length > pageSize) && (
        <nav className="bo-pagination" aria-label={t('pagination')}>
          {pageNumber > 1 && <Link href={pageLink(pageNumber - 1)}>{t('previous')}</Link>}
          {data.length > pageSize && <Link href={pageLink(pageNumber + 1)}>{t('next')}</Link>}
        </nav>
      )}
    </section>
  )
}

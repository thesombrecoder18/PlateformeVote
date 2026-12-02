import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import { SiteFooter, SiteHeader } from '@/components/site-shell'
import { resolveLocale } from '@/lib/i18n/format'

export default async function MissingPage() {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations('portal.missing')

  return (
    <>
      <SiteHeader locale={locale} page="missing" />
      <main id="content" tabIndex={-1} className="site-wrap portal-missing">
        <h1 className="portal-section-title">{t('title')}</h1>
        <p className="portal-intro">{t('body')}</p>
        <div className="portal-actions">
          <Link className="portal-primary" href={`/${locale}`}>
            {t('home')}
          </Link>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}

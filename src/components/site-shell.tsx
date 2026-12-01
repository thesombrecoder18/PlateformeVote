import { ArrowUpRight, Check, Globe2 } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { Locale } from '@/types'

export async function SiteHeader({ locale, page }: { locale: Locale; page: 'home' | 'design' }) {
  const t = await getTranslations('site')
  const alternate = locale === 'fr' ? 'en' : 'fr'

  return (
    <header className="site-header">
      <div className="site-wrap site-header-inner">
        <Link href={`/${locale}`} className="site-wordmark" aria-label={t('brandHome')}>
          <span className="site-mark" aria-hidden="true">
            <Check size={21} strokeWidth={3} />
          </span>
          Plateforme<span className="site-wordmark-accent">Vote</span>
        </Link>
        <nav aria-label={t('navigation')} className="site-nav">
          <Link href={`/${locale}`} aria-current={page === 'home' ? 'page' : undefined}>
            {t('home')}
          </Link>
          <Link href={`/${locale}/design`} aria-current={page === 'design' ? 'page' : undefined}>
            {t('design')}
          </Link>
        </nav>
        <Link
          href={page === 'design' ? `/${alternate}/design` : `/${alternate}`}
          className="site-language"
          hrefLang={alternate}
          lang={alternate}
        >
          <Globe2 size={17} aria-hidden="true" />
          {t('language')}
        </Link>
      </div>
    </header>
  )
}

export async function SiteFooter({ locale }: { locale: Locale }) {
  const t = await getTranslations('site')

  return (
    <footer className="site-footer">
      <div className="site-wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-5">
        <p className="text-sm">
          <strong>PlateformeVote</strong> <span className="text-ink-muted">· {t('footer')}</span>
        </p>
        <Link
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4"
          href={`/${locale}/design`}
        >
          {t('design')} <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </footer>
  )
}

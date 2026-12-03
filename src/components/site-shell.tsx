import Image from 'next/image'
import Link from 'next/link'
import type { Route } from 'next'
import { getTranslations } from 'next-intl/server'
import type { Locale } from '@/types'
import { onboardingEnabled } from '@/lib/onboarding/config'
import { onboardingCopy } from '@/lib/onboarding/copy'

export async function SiteHeader({
  locale,
  page,
  localizedPath,
}: {
  locale: Locale
  page: 'home' | 'design' | 'missing'
  localizedPath?: string
}) {
  const t = await getTranslations('site')
  const alternate = locale === 'fr' ? 'en' : 'fr'

  return (
    <header className="site-header">
      <div className="site-wrap site-header-inner">
        <Link href={`/${locale}`} className="site-wordmark" aria-label={t('brandHome')}>
          <Image
            src="/icons/pv-192.png"
            alt=""
            width={38}
            height={38}
            className="site-mark"
            unoptimized
          />
          Plateforme<span className="site-wordmark-accent">Vote</span>
        </Link>
        <nav aria-label={t('navigation')} className="site-nav">
          <Link href={`/${locale}#organiser`}>{t('organize')}</Link>
          <Link href={`/${locale}#participer`}>{t('participate')}</Link>
          <Link href={`/${locale}#aide`}>{t('help')}</Link>
        </nav>
        <Link
          href={
            (localizedPath
              ? `/${alternate}/${localizedPath}`
              : page === 'design'
                ? `/${alternate}/design`
                : `/${alternate}`) as Route
          }
          className="site-language"
          hrefLang={alternate}
          lang={alternate}
        >
          {t('language')}
        </Link>
      </div>
    </header>
  )
}

export async function SiteFooter({ locale }: { locale: Locale }) {
  const t = await getTranslations('site')
  const access = onboardingCopy(locale)

  return (
    <footer className="site-footer">
      <div className="site-wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-5">
        <p className="text-sm">
          <strong>PlateformeVote</strong>
        </p>
        {onboardingEnabled() && (
          <Link className="portal-text-link" href={`/${locale}/backoffice`}>
            {access.organizationSpace}
          </Link>
        )}
        <Link
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4"
          href={`/${locale}#aide`}
        >
          {t('help')}
        </Link>
      </div>
    </footer>
  )
}

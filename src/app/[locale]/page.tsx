import { ArrowDown, ArrowRight, Fingerprint, Smartphone, UsersRound } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import { ConfigWarning } from '@/components/config-warning'
import { SandboxBanner } from '@/components/sandbox-banner'
import { SiteFooter, SiteHeader } from '@/components/site-shell'
import { resolveLocale } from '@/lib/i18n/format'
import { readPublicSupabaseEnv } from '@/lib/supabase/env'

const principles = [
  { key: 'organizations', icon: UsersRound },
  { key: 'access', icon: Fingerprint },
  { key: 'installation', icon: Smartphone },
] as const

export default async function HomePage() {
  const t = await getTranslations('portal')
  const locale = resolveLocale(await getLocale())

  return (
    <>
      <SiteHeader locale={locale} page="home" />
      <main id="content" tabIndex={-1}>
        <section className="site-wrap portal-hero">
          <div className="portal-copy">
            <SandboxBanner />
            <h1>
              {t('headline')} <em>{t('headlineAccent')}</em>
            </h1>
            <p className="portal-intro">{t('intro')}</p>
            <div className="portal-actions">
              <a href="#demonstration" className="portal-primary">
                {t('explore')} <ArrowDown size={17} aria-hidden="true" />
              </a>
              <Link href={`/${locale}/design`} className="portal-secondary">
                {t('components')} <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
            <p className="portal-note">{t('notice')}</p>
          </div>
          <div className="portal-visual" aria-hidden="true">
            <Image
              src="/images/participation.webp"
              alt=""
              fill
              priority
              sizes="(max-width: 767px) calc(100vw - 2rem), (max-width: 1280px) 44vw, 535px"
              className="object-cover"
            />
          </div>
        </section>
        {!readPublicSupabaseEnv().configured && (
          <div className="site-wrap pb-8">
            <ConfigWarning />
          </div>
        )}
        <section id="demonstration" className="portal-section">
          <div className="site-wrap">
            <h2 className="portal-section-title">{t('principlesTitle')}</h2>
            <ul className="portal-grid">
              {principles.map(({ key, icon: Icon }) => (
                <li key={key}>
                  <div className="portal-icon">
                    <Icon size={23} aria-hidden="true" />
                  </div>
                  <h3>{t(`principles.${key}.title`)}</h3>
                  <p>{t(`principles.${key}.body`)}</p>
                  {key === 'installation' && (
                    <details className="portal-install">
                      <summary>{t('installHelp.title')}</summary>
                      <p>{t('installHelp.chromium')}</p>
                      <p>{t('installHelp.safari')}</p>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}

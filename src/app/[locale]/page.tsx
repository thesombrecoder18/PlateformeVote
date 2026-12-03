import Image from 'next/image'
import { getLocale, getTranslations } from 'next-intl/server'
import { ConfigWarning } from '@/components/config-warning'
import { SandboxBanner } from '@/components/sandbox-banner'
import { SiteFooter, SiteHeader } from '@/components/site-shell'
import { resolveLocale } from '@/lib/i18n/format'
import { readPublicSupabaseEnv } from '@/lib/supabase/env'
import { onboardingEnabled } from '@/lib/onboarding/config'
import { onboardingCopy } from '@/lib/onboarding/copy'

const steps = ['request', 'prepare', 'participate'] as const
const questions = ['invitation', 'request', 'results', 'security', 'installation'] as const

export default async function HomePage() {
  const t = await getTranslations('portal')
  const locale = resolveLocale(await getLocale())
  const onboarding = onboardingEnabled()
  const access = onboardingCopy(locale)

  return (
    <>
      <SiteHeader locale={locale} page="home" />
      <main id="content" tabIndex={-1}>
        <section className="site-wrap portal-hero">
          <div className="portal-copy">
            <h1>{t('headline')}</h1>
            <p className="portal-intro">{t('intro')}</p>
            <div className="portal-actions">
              <a href={onboarding ? `/${locale}/demander-un-espace` : '#organiser'} className="portal-primary">
                {onboarding ? access.request : t('organizerAction')}
              </a>
              <a href={onboarding ? `/${locale}/invitation` : '#participer'} className="portal-secondary">
                {onboarding ? access.invite : t('voterAction')}
              </a>
            </div>
            {!onboarding && <SandboxBanner />}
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
        {process.env.NODE_ENV === 'development' && !readPublicSupabaseEnv().configured && (
          <div className="site-wrap pb-8">
            <ConfigWarning />
          </div>
        )}

        <section id="organiser" className="portal-section" aria-labelledby="organiser-title">
          <div className="site-wrap">
            <h2 id="organiser-title" className="portal-section-title">
              {t('organizerTitle')}
            </h2>
            <ol className="portal-steps">
              {steps.map((step) => (
                <li key={step}>
                  <h3>{t(`steps.${step}.title`)}</h3>
                  <p>{t(`steps.${step}.body`)}</p>
                </li>
              ))}
            </ol>
            {onboarding && <a href={`/${locale}/demander-un-espace`} className="portal-text-link">{access.request}</a>}
          </div>
        </section>

        <section
          id="participer"
          className="site-wrap portal-voter"
          aria-labelledby="participer-title"
        >
          <div>
            <h2 id="participer-title" className="portal-section-title">
              {t('voterTitle')}
            </h2>
            <p className="portal-intro">{t('voterIntro')}</p>
          </div>
          <div className="portal-voter-help">
            <h3>{t('voterHelpTitle')}</h3>
            <p>{t('voterHelp')}</p>
            <a className="portal-text-link" href="#aide">
              {t('voterSupportLink')}
            </a>
          </div>
        </section>

        <section id="aide" className="portal-section" aria-labelledby="aide-title">
          <div className="site-wrap portal-help">
            <h2 id="aide-title" className="portal-section-title">
              {t('helpTitle')}
            </h2>
            <div className="portal-faq">
              {questions.map((question) => (
                <details key={question}>
                  <summary>{t(`faq.${question}.title`)}</summary>
                  <p>{onboarding && question === 'request' ? access.requestFaq : onboarding && question === 'security' ? access.availabilityFaq : t(`faq.${question}.body`)}</p>
                  {question === 'installation' && <p>{t('faq.installation.safari')}</p>}
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter locale={locale} />
    </>
  )
}

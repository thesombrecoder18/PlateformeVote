import type { Metadata, Route } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { RecoveryPanel } from '@/components/backoffice/forms'
import { finishBackofficeRecovery, requestBackofficeRecovery } from '@/lib/backoffice/actions'
import { backofficeEnabled } from '@/lib/backoffice/config'
import { readRecoverySession } from '@/lib/backoffice/password-recovery'
import { resolveLocale } from '@/lib/i18n/format'

export const metadata: Metadata = { robots: { index: false, follow: false } }

export default async function RecoveryPage({ params }: {
  params: Promise<{ locale: string }>
}) {
  if (!backofficeEnabled()) notFound()
  const locale = resolveLocale((await params).locale)
  const t = await getTranslations({ locale, namespace: 'backoffice' })
  const recovery = await readRecoverySession()

  return (
    <main id="content" tabIndex={-1} className="bo-main bo-main-login">
      <section className="bo-login" aria-labelledby="recovery-heading">
        <RecoveryPanel
          active={Boolean(recovery)}
          requestTitle={t('forgotPassword')}
          resetTitle={t('resetPassword')}
          invalidLink={t('recoveryInvalidLink')}
          reset={{ action: finishBackofficeRecovery.bind(null, locale), labels: {
            password: t('newPassword'), confirmation: t('confirmPassword'), hint: t('passwordHint'),
            submit: t('resetPassword'), pending: t('saving'), invalid: t('passwordInvalid'),
            rejected: t('resetRejected'), unavailable: t('retryBody'),
          } }}
          request={{ action: requestBackofficeRecovery.bind(null, locale), labels: {
              email: t('email'), submit: t('sendRecoveryLink'), pending: t('saving'),
              sent: t('recoverySent'), invalid: t('recoveryInvalidEmail'), unavailable: t('retryBody'),
          } }}
        />
        <Link className="bo-text" href={`/${locale}/backoffice/connexion` as Route}>{t('backToLogin')}</Link>
      </section>
    </main>
  )
}

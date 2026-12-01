import type { ReactNode } from 'react'
import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { RegisterWorker } from '@/components/register-worker'
import { SkipLink } from '@/components/ui/skip-link'
import { routing } from '@/lib/i18n/routing'
import '@/styles/globals.css'
import '@/styles/portal.css'

export const viewport: Viewport = { themeColor: '#153a2b' }

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('portal')
  return {
    title: { default: 'PlateformeVote', template: '%s | PlateformeVote' },
    description: t('intro'),
    manifest: '/manifest.webmanifest',
    icons: { icon: '/icons/pv-192.png', apple: '/icons/pv-192.png' },
    appleWebApp: { capable: true, title: 'PlateformeVote' },
  }
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!routing.locales.some((supported) => supported === locale)) notFound()
  const t = await getTranslations('common')
  return (
    <html lang={locale}>
      <body className="bg-surface-base text-brand-night antialiased">
        <SkipLink href="#content">{t('skipToContent')}</SkipLink>
        {children}
        <RegisterWorker />
      </body>
    </html>
  )
}

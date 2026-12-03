'use client'

import { useLocale } from 'next-intl'
import { administrationCopy } from '@/lib/onboarding/administration-copy'
import { resolveLocale } from '@/lib/i18n/format'
import '@/styles/administration.css'

export default function AdministrationError({ reset }: { reset: () => void }) {
  const labels = administrationCopy(resolveLocale(useLocale()))
  return (
    <main id="content" tabIndex={-1} className="admin-standalone">
      <h1>{labels.error}</h1>
      <button onClick={reset} className="admin-button admin-primary">
        {labels.retry}
      </button>
    </main>
  )
}

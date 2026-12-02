'use client'

import { useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'

export default function BackofficeError({ reset }: { reset: () => void }) {
  const french = useParams().locale !== 'en'
  return (
    <main id="content" tabIndex={-1} className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="mb-3 text-3xl font-semibold">
        {french ? 'Backoffice indisponible' : 'Back office unavailable'}
      </h1>
      <p className="mb-5" role="alert">
        {french
          ? 'Impossible de charger les données pour le moment.'
          : 'The data could not be loaded right now.'}
      </p>
      <Button onClick={reset}>{french ? 'Réessayer' : 'Try again'}</Button>
    </main>
  )
}

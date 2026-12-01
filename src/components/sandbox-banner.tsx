import { getTranslations } from 'next-intl/server'
import { cn } from '@/lib/cn'

export async function SandboxBanner({ className }: { className?: string }) {
  const t = await getTranslations('portal')

  return (
    <p className={cn('portal-status', className)}>
      <span aria-hidden="true" />
      {t('status')}
    </p>
  )
}

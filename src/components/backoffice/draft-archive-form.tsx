'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'

export function DraftArchiveForm({
  action,
  label,
  confirm,
  conflict,
  unavailable,
}: {
  action: () => Promise<'conflict' | 'unavailable' | null>
  label: string
  confirm: string
  conflict: string
  unavailable: string
}) {
  const [issue, submit, pending] = useActionState(action, null)
  return (
    <form action={submit} className="bo-archive-action">
      <Button
        variant="secondary"
        type="submit"
        disabled={pending}
        onClick={(event) => {
          if (!window.confirm(confirm)) event.preventDefault()
        }}
      >
        {label}
      </Button>
      {issue && <p role="alert">{issue === 'conflict' ? conflict : unavailable}</p>}
    </form>
  )
}

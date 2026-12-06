'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'

export function TeamRoleForm({
  action,
  label,
  confirmation,
  conflict,
  unavailable,
}: {
  action: () => Promise<'conflict' | 'unavailable' | null>
  label: string
  confirmation: string
  conflict: string
  unavailable: string
}) {
  const [issue, submit, pending] = useActionState(action, null)
  return (
    <form action={submit}>
      <Button
        type="submit"
        variant="secondary"
        disabled={pending}
        onClick={(event) => {
          if (!window.confirm(confirmation)) event.preventDefault()
        }}
      >
        {label}
      </Button>
      {issue && <p role="alert">{issue === 'conflict' ? conflict : unavailable}</p>}
    </form>
  )
}

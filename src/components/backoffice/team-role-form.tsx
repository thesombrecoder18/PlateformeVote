'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { TeamInviteResult } from '@/lib/onboarding/actions'

export function TeamInviteForm({
  action,
  labels,
}: {
  action: (previous: TeamInviteResult | null, form: FormData) => Promise<TeamInviteResult>
  labels: Record<TeamInviteResult | 'email' | 'submit', string>
}) {
  const [email, setEmail] = useState('')
  const [result, submit, pending] = useActionState(action, null)
  return (
    <form action={submit} className="bo-contest-form">
      <fieldset disabled={pending}>
        <label>
          {labels.email}
          <input
            type="email"
            name="email"
            autoComplete="off"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <Button type="submit">{labels.submit}</Button>
      </fieldset>
      {result && <p role={result === 'sent' ? 'status' : 'alert'}>{labels[result]}</p>}
    </form>
  )
}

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

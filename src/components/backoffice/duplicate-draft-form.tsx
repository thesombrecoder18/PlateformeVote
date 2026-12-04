'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'

type Issue = 'invalid' | 'unavailable' | 'conflict'

export function DuplicateDraftForm({
  action,
  title,
  labels,
}: {
  action: (previous: Issue | null, form: FormData) => Promise<Issue | null>
  title: string
  labels: Record<'heading' | 'intro' | 'title' | 'submit' | 'pending' | Issue, string>
}) {
  const [issue, submit, pending] = useActionState(action, null)
  const [name, setName] = useState(title)
  return (
    <details className="bo-contest">
      <summary>{labels.heading}</summary>
      <p>{labels.intro}</p>
      <form action={submit} className="bo-contest-form">
        <fieldset disabled={pending}>
          <label>
            {labels.title}
            <input
              name="title"
              required
              maxLength={160}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <Button variant="secondary" type="submit">
            {pending ? labels.pending : labels.submit}
          </Button>
        </fieldset>
        {issue && <p role="alert">{labels[issue]}</p>}
      </form>
    </details>
  )
}

'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'

type TemplateIssue = 'conflict' | 'unavailable'

export function BallotTemplateForm({
  action,
  options,
  heading,
  descriptions,
  pendingText,
}: {
  action: (state: TemplateIssue | null, form: FormData) => Promise<TemplateIssue | null>
  options: { key: 'office' | 'board' | 'yes_no'; label: string; description: string }[]
  heading: string
  descriptions: Record<TemplateIssue, string>
  pendingText: string
}) {
  const [issue, submit, pending] = useActionState(action, null)

  return (
    <form action={submit} className="bo-templates">
      <fieldset disabled={pending}>
        <legend>{heading}</legend>
        <ul>
          {options.map(({ key, label, description }) => (
            <li key={key}>
              <Button
                variant="secondary"
                type="submit"
                name="template"
                value={key}
                aria-describedby={`template-${key}`}
              >
                {label}
              </Button>
              <p id={`template-${key}`}>{description}</p>
            </li>
          ))}
        </ul>
      </fieldset>
      {pending && <p role="status">{pendingText}</p>}
      {issue && <p role="alert">{descriptions[issue]}</p>}
    </form>
  )
}

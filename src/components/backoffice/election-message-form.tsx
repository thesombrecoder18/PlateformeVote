'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { OrganizationLogo } from './organization-logo'
import { accentText } from '@/lib/backoffice/organization-identity'
import {
  renderElectionMessage,
  type ElectionMessage,
  type ElectionMessageIssue,
} from '@/lib/backoffice/election-messages'

type Result = ElectionMessageIssue | 'saved' | null
export type MessageLabels = Record<
  | 'subject'
  | 'body'
  | 'preview'
  | 'save'
  | 'saving'
  | 'restore'
  | 'variables'
  | Exclude<Result, null>,
  string
>

export function ElectionMessageForm({
  action,
  values,
  defaults,
  context,
  labels,
  callToAction,
  accent,
  supportEmail,
  logo,
}: {
  action: (previous: Result, form: FormData) => Promise<Exclude<Result, null>>
  values: ElectionMessage
  defaults: ElectionMessage
  context: { election: string; organization: string }
  labels: MessageLabels
  callToAction: string
  accent: string
  supportEmail: string | null
  logo?: string
}) {
  const [result, submit, pending] = useActionState(action, null)
  const [draft, setDraft] = useState(values)
  const [preview, setPreview] = useState(false)

  return (
    <form action={submit} className="bo-contest-form">
      <fieldset disabled={pending}>
        <label>
          {labels.subject}
          <input
            name="subject"
            required
            maxLength={160}
            value={draft.subject}
            onChange={(event) => setDraft({ ...draft, subject: event.target.value })}
          />
        </label>
        <label>
          {labels.body}
          <textarea
            name="body"
            required
            rows={6}
            maxLength={4000}
            value={draft.body}
            onChange={(event) => setDraft({ ...draft, body: event.target.value })}
          />
        </label>
        <p>
          {labels.variables} <code>{'{{election}}'}</code>, <code>{'{{organization}}'}</code>.
        </p>
        <div className="bo-message-actions">
          <Button type="submit">{pending ? labels.saving : labels.save}</Button>
          <Button variant="secondary" aria-expanded={preview} onClick={() => setPreview(!preview)}>
            {labels.preview}
          </Button>
          <button type="button" className="bo-text" onClick={() => setDraft(defaults)}>
            {labels.restore}
          </button>
        </div>
      </fieldset>
      {result && <p role={result === 'saved' ? 'status' : 'alert'}>{labels[result]}</p>}
      {preview && (
        <article className="bo-message-preview" aria-label={labels.preview}>
          <OrganizationLogo source={logo} />
          <strong>{context.organization}</strong>
          <h4>{renderElectionMessage(draft.subject, context)}</h4>
          <p>{renderElectionMessage(draft.body, context)}</p>
          <span
            className="bo-message-cta"
            style={{ background: accent, color: accentText(accent) }}
          >
            {callToAction}
          </span>
          {supportEmail && <p>{supportEmail}</p>}
        </article>
      )}
    </form>
  )
}

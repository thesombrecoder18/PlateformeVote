'use client'

import { useActionState, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { OrganizationLogo } from './organization-logo'
import { accentText } from '@/lib/backoffice/organization-identity'
import type { TestMailResult } from '@/lib/backoffice/actions'
import {
  buildElectionMessagePreview,
  renderElectionMessage,
  type ElectionMessage,
  type ElectionMessageIssue,
} from '@/lib/backoffice/election-messages'

type Result = ElectionMessageIssue | 'saved' | null
export type MessageLabels = Record<
  | 'subject'
  | 'body'
  | 'preview'
  | 'download'
  | 'previewNotice'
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
  testDelivery,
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
  testDelivery?: {
    action: (previous: TestMailResult | null, form: FormData) => Promise<TestMailResult>
    label: string
    delivered: string
    unavailable: string
  }
}) {
  const [draft, setDraft] = useState(values)
  const [savedDraft, setSavedDraft] = useState(values)
  const [result, submit, pending] = useActionState(async (previous: Result, form: FormData) => {
    const next = await action(previous, form)
    if (next === 'saved') setSavedDraft(draft)
    return next
  }, null)
  const [preview, setPreview] = useState(false)
  const [testResult, sendTest, testPending] = useActionState(
    testDelivery?.action ?? (async (): Promise<TestMailResult> => 'unavailable'),
    null,
  )
  const dirty = draft.subject !== savedDraft.subject || draft.body !== savedDraft.body

  useEffect(() => {
    if (!dirty) return
    const confirmLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', confirmLeave)
    return () => window.removeEventListener('beforeunload', confirmLeave)
  }, [dirty])

  function downloadPreview() {
    const source = buildElectionMessagePreview(draft, context, labels.previewNotice)
    const url = URL.createObjectURL(new Blob([source], { type: 'message/rfc822' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'plateformevote-apercu.eml'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <form action={submit} className="bo-contest-form">
      <fieldset disabled={pending || testPending}>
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
          {testDelivery && (
            <Button type="submit" variant="secondary" formAction={sendTest}>
              {testDelivery.label}
            </Button>
          )}
          <Button variant="secondary" aria-expanded={preview} onClick={() => setPreview(!preview)}>
            {labels.preview}
          </Button>
          <button type="button" className="bo-text" onClick={() => setDraft(defaults)}>
            {labels.restore}
          </button>
        </div>
      </fieldset>
      {result && <p role={result === 'saved' ? 'status' : 'alert'}>{labels[result]}</p>}
      {testResult && testDelivery && (
        <p role={testResult === 'delivered' ? 'status' : 'alert'}>
          {testResult === 'invalid' ? labels.invalid : testDelivery[testResult]}
        </p>
      )}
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
          <Button variant="secondary" onClick={downloadPreview}>
            {labels.download}
          </Button>
        </article>
      )}
    </form>
  )
}

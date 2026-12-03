'use client'

import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useId, useRef, useState } from 'react'
import type { OnboardingState } from '@/lib/onboarding/actions'
import type { administrationCopy } from '@/lib/onboarding/administration-copy'
import type { onboardingCopy } from '@/lib/onboarding/copy'

export type Decision = {
  value: string
  label: string
  reason?: boolean
  initialReason?: string
  danger?: boolean
}

export function AdministrationDecision({
  action,
  options,
  labels,
  copy,
  account,
}: {
  action: (state: OnboardingState, form: FormData) => Promise<OnboardingState>
  options: Decision[]
  labels: ReturnType<typeof administrationCopy>
  copy: ReturnType<typeof onboardingCopy>
  account?: { id: string; email: string }
}) {
  const [decision, setDecision] = useState<Decision>()
  const [result, dispatch, pending] = useActionState(action, {})
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const router = useRouter()
  useEffect(() => {
    if (result.notice !== 'saved' && result.notice !== 'mailFailed') return
    dialog.current?.close()
    router.refresh()
  }, [result, router])

  return (
    <>
      <div className="admin-actions">
        {options.map((item) => (
          <button
            key={item.value}
            type="button"
            className={item.danger ? 'admin-button admin-danger' : 'admin-button'}
            onClick={() => {
              setDecision(item)
              dialog.current?.showModal()
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <dialog ref={dialog} className="admin-dialog" aria-labelledby={title}>
        <form action={dispatch} className="onboarding-form">
          <h2 id={title}>{decision?.label}</h2>
          <input type="hidden" name="decision" value={decision?.value ?? ''} />
          {account && (
            <>
              <p>{account.email}</p>
              <input type="hidden" name="user" value={account.id} />
            </>
          )}
          {decision?.reason && (
            <label>
              {copy.reason}
              <textarea
                key={decision.value}
                name="reason"
                rows={4}
                maxLength={2000}
                defaultValue={decision.initialReason}
                required
              />
              <small>{labels.decisionHint}</small>
            </label>
          )}
          {result.notice && !['saved', 'mailFailed'].includes(result.notice) && (
            <p role="alert">{copy.notice[result.notice]}</p>
          )}
          <div className="admin-actions">
            <button type="button" className="admin-button" onClick={() => dialog.current?.close()}>
              {labels.cancel}
            </button>
            <button
              disabled={pending}
              className={
                decision?.danger ? 'admin-button admin-danger' : 'admin-button admin-primary'
              }
            >
              {pending ? copy.pending : labels.confirm}
            </button>
          </div>
        </form>
      </dialog>
      {(result.notice === 'saved' || result.notice === 'mailFailed') && (
        <p
          className={`admin-feedback ${result.notice === 'mailFailed' ? 'admin-feedback-warning' : ''}`}
          role="status"
        >
          {result.notice === 'mailFailed'
            ? decision?.value === 'needs_information'
              ? labels.informationMailFailed
              : labels.decisionMailFailed
            : copy.notice[result.notice]}
        </p>
      )}
    </>
  )
}

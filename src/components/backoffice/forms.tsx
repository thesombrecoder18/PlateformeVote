'use client'

import { useActionState, useEffect, useState } from 'react'
import type { Route } from 'next'
import Link, { useLinkStatus } from 'next/link'
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { Button, buttonClassName } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import type { DraftState, LoginState } from '@/lib/backoffice/form-state'
import type { DraftError } from '@/lib/backoffice/validation'
import type { changeBackofficePassword } from '@/lib/backoffice/actions'
import { recoveryTokenPattern } from '@/lib/backoffice/recovery-token'
import { useLinkFragment } from '@/components/onboarding/forms'

type FormAction<T> = (previous: T, form: FormData) => Promise<T>

export function PasswordChangeForm({
  action,
  labels,
}: {
  action: typeof changeBackofficePassword
  labels: Record<
    'current' | 'password' | 'confirmation' | 'hint' | 'submit' | 'pending' |
    'saved' | 'invalid' | 'rejected' | 'unavailable',
    string
  >
}) {
  const [result, submit, pending] = useActionState(action, null)
  return (
    <form action={submit} className="bo-form">
      {result && (
        <p role={result === 'saved' ? 'status' : 'alert'} className={result === 'saved' ? 'bo-success' : 'bo-error'}>
          {labels[result]}
        </p>
      )}
      <Field id="current-password" name="currentPassword" label={labels.current}
        type="password" autoComplete="current-password" required maxLength={256} />
      <Field id="new-password" name="password" label={labels.password} hint={labels.hint}
        type="password" autoComplete="new-password" required minLength={12} maxLength={72} />
      <Field id="confirm-password" name="passwordConfirmation" label={labels.confirmation}
        type="password" autoComplete="new-password" required minLength={12} maxLength={72} />
      <Button type="submit" disabled={pending}>{pending ? labels.pending : labels.submit}</Button>
    </form>
  )
}

export function RecoveryRequestForm({
  action, labels,
}: {
  action: FormAction<'sent' | 'invalid' | 'unavailable' | null>
  labels: Record<'email' | 'submit' | 'pending' | 'sent' | 'invalid' | 'unavailable', string>
}) {
  const [result, submit, pending] = useActionState(action, null)
  return (
    <form action={submit} className="bo-form">
      {result && <p role={result === 'sent' ? 'status' : 'alert'}>{labels[result]}</p>}
      <Field id="recovery-email" name="email" label={labels.email}
        type="email" autoComplete="username" maxLength={254} required />
      <Button type="submit" disabled={pending}>{pending ? labels.pending : labels.submit}</Button>
    </form>
  )
}

export function RecoveryPasswordForm({
  action, labels, token,
}: {
  action: FormAction<'invalid' | 'rejected' | 'unavailable' | null>
  labels: Record<'password' | 'confirmation' | 'hint' | 'submit' | 'pending' | 'invalid' | 'rejected' | 'unavailable', string>
  token?: string
}) {
  const [result, submit, pending] = useActionState(action, null)
  return (
    <form action={submit} className="bo-form">
      {token && <input type="hidden" name="recoveryToken" value={token} />}
      {result && <p role="alert" className="bo-error">{labels[result]}</p>}
      <Field id="recovery-password" name="password" label={labels.password} hint={labels.hint}
        type="password" autoComplete="new-password" required minLength={12} maxLength={72} />
      <Field id="recovery-confirmation" name="passwordConfirmation" label={labels.confirmation}
        type="password" autoComplete="new-password" required minLength={12} maxLength={72} />
      <Button type="submit" disabled={pending}>{pending ? labels.pending : labels.submit}</Button>
    </form>
  )
}

export function RecoveryPanel({
  active, request, reset, requestTitle, resetTitle, invalidLink,
}: {
  active: boolean
  request: Parameters<typeof RecoveryRequestForm>[0]
  reset: Parameters<typeof RecoveryPasswordForm>[0]
  requestTitle: string
  resetTitle: string
  invalidLink: string
}) {
  const fragment = useLinkFragment()
  const token = fragment && recoveryTokenPattern.test(fragment) ? fragment : undefined
  const resetMode = active || Boolean(token)
  return (
    <>
      <h1 id="recovery-heading">{resetMode ? resetTitle : requestTitle}</h1>
      {resetMode ? (
        <RecoveryPasswordForm {...reset} token={token} />
      ) : (
        <>
          {fragment && <p role="alert" className="bo-error">{invalidLink}</p>}
          <RecoveryRequestForm {...request} />
        </>
      )}
    </>
  )
}

export function LinkProgress({ message }: { message: string }) {
  const { pending } = useLinkStatus()
  return (
    <span role="status" className="sr-only">
      {pending ? message : ''}
    </span>
  )
}

export function LoginForm({
  action,
  labels,
  workspace,
}: {
  action: FormAction<LoginState>
  workspace?: string
  labels: Record<
    | 'email'
    | 'password'
    | 'showPassword'
    | 'hidePassword'
    | 'submit'
    | 'pending'
    | 'credentials'
    | 'unavailable',
    string
  >
}) {
  const [state, submit, pending] = useActionState(action, {})
  const [visible, setVisible] = useState(false)
  return (
    <form action={submit} className="bo-form bo-login-form">
      {workspace && <input type="hidden" name="workspace" value={workspace} />}
      {state.error && (
        <p role="alert" className="bo-error">
          {labels[state.error]}
        </p>
      )}
      <Field
        id="email"
        name="email"
        type="email"
        autoComplete="username"
        required
        maxLength={254}
        label={
          <span className="inline-flex items-center gap-2">
            {labels.email}
            <Mail size={16} className="text-brand-teal" aria-hidden="true" />
          </span>
        }
      />
      <div className="bo-login-password">
        <Field
          id="password"
          name="password"
          type={visible ? 'text' : 'password'}
          autoComplete="current-password"
          required
          maxLength={256}
          label={
            <span className="inline-flex items-center gap-2">
              {labels.password}
              <LockKeyhole size={16} className="text-brand-teal" aria-hidden="true" />
            </span>
          }
          className="pe-14"
        />
        <button
          type="button"
          aria-controls="password"
          aria-label={visible ? labels.hidePassword : labels.showPassword}
          className="bo-login-toggle"
          onClick={() => setVisible((previous) => !previous)}
        >
          {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
        </button>
      </div>
      <div className="bo-actions">
        <Button type="submit" disabled={pending}>
          {pending ? labels.pending : labels.submit}
        </Button>
      </div>
    </form>
  )
}

export function DraftForm({
  action,
  initial,
  labels,
  back,
}: {
  action: FormAction<DraftState>
  initial: DraftState
  labels: Record<
    | DraftError
    | NonNullable<DraftState['issue']>
    | 'title'
    | 'starts'
    | 'ends'
    | 'submit'
    | 'pending'
    | 'cancel'
    | 'unsaved'
    | 'reload',
    string
  >
  back: Route
}) {
  const [state, submit, pending] = useActionState(action, initial)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!dirty || pending) return
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', leave)
    return () => window.removeEventListener('beforeunload', leave)
  }, [dirty, pending])

  function message(error?: DraftError) {
    return error ? labels[error] : undefined
  }

  return (
    <form action={submit} className="bo-form" onChange={() => setDirty(true)}>
      {state.issue && (
        <p className="bo-error" role="alert">
          {labels[state.issue]}{' '}
          {state.issue === 'conflict' && (
            <button type="button" className="bo-text" onClick={() => window.location.reload()}>
              {labels.reload}
            </button>
          )}
        </p>
      )}
      <Field
        id="draft-title"
        name="title"
        label={labels.title}
        required
        maxLength={160}
        defaultValue={state.values.title}
        error={message(state.errors?.title)}
      />
      <div className="bo-dates">
        <Field
          id="draft-starts"
          name="starts"
          type="date"
          label={labels.starts}
          defaultValue={state.values.starts}
          error={message(state.errors?.starts)}
        />
        <Field
          id="draft-ends"
          name="ends"
          type="date"
          label={labels.ends}
          defaultValue={state.values.ends}
          error={message(state.errors?.ends)}
        />
      </div>
      <div className="bo-actions">
        <Button type="submit" disabled={pending}>
          {pending ? labels.pending : labels.submit}
        </Button>
        <Link
          href={back}
          className={buttonClassName({ variant: 'secondary' })}
          onClick={(event) => {
            if (dirty && !window.confirm(labels.unsaved)) event.preventDefault()
          }}
        >
          {labels.cancel}
        </Link>
      </div>
    </form>
  )
}

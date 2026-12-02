'use client'

import { useActionState, useEffect, useState } from 'react'
import type { Route } from 'next'
import Link, { useLinkStatus } from 'next/link'
import { Button, buttonClassName } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import type { DraftState, LoginState } from '@/lib/backoffice/form-state'
import type { DraftError } from '@/lib/backoffice/validation'

type FormAction<T> = (previous: T, form: FormData) => Promise<T>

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
}: {
  action: FormAction<LoginState>
  labels: Record<
    'email' | 'password' | 'submit' | 'pending' | 'credentials' | 'unavailable',
    string
  >
}) {
  const [state, submit, pending] = useActionState(action, {})
  return (
    <form action={submit} className="bo-form">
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
        label={labels.email}
      />
      <Field
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        maxLength={256}
        label={labels.password}
      />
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
            <Link className="underline" href={back}>
              {labels.reload}
            </Link>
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

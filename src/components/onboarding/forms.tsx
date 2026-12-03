'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useState, type ReactNode } from 'react'
import type { OnboardingState } from '@/lib/onboarding/actions'
import type { onboardingCopy } from '@/lib/onboarding/copy'

type Copy = ReturnType<typeof onboardingCopy>
type Action = (state: OnboardingState, form: FormData) => Promise<OnboardingState>

export function OnboardingForm({
  action,
  copy,
  submit,
  children,
  refresh,
}: {
  action: Action
  copy: Copy
  submit?: string
  children?: ReactNode
  refresh?: boolean
}) {
  const [state, dispatch, pending] = useActionState(action, {})
  const router = useRouter()
  useEffect(() => {
    if (refresh && (state.notice === 'saved' || state.notice === 'mailFailed')) router.refresh()
  }, [refresh, router, state])
  const success = state.notice === 'confirmed' || state.notice === 'sent'
  return (
    <form action={dispatch} className="onboarding-form">
      {children}
      {submit && (
        <button type="submit" className="portal-primary" disabled={pending || success}>
          {pending ? copy.pending : submit}
        </button>
      )}
      {state.notice && <p role="status">{copy.notice[state.notice]}</p>}
    </form>
  )
}

export function LinkCode({ label }: { label?: string }) {
  const [code, setCode] = useState('')
  useEffect(() => {
    const fragment = window.location.hash.slice(1)
    if (!fragment) return
    setCode(fragment)
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname + window.location.search,
    )
  }, [])
  return label ? (
    <label>
      {label}
      <input
        name="code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        autoCapitalize="off"
        spellCheck={false}
        autoComplete="off"
        required
        maxLength={48}
      />
    </label>
  ) : (
    <input type="hidden" name="code" value={code} />
  )
}

export function MfaForm({
  copy,
  enroll,
  verify,
  factor,
  destination,
}: {
  copy: Copy
  enroll: Action
  verify: Action
  factor?: string
  destination: string
}) {
  const [state, dispatch, pending] = useActionState(enroll, {})
  const factorId = factor || state.factor?.id
  if (!factorId)
    return (
      <form action={dispatch} className="onboarding-form">
        <button type="submit" className="portal-primary" disabled={pending}>
          {pending ? copy.pending : copy.mfaStart}
        </button>
        {state.notice && <p role="status">{copy.notice[state.notice]}</p>}
      </form>
    )
  return (
    <OnboardingForm action={verify} copy={copy} submit={copy.mfaVerify}>
      {state.factor && (
        <>
          <p>{copy.mfaHelp}</p>
          <Image src={state.factor.qr} alt={copy.mfaQr} width={192} height={192} unoptimized />
          <code className="break-all">{state.factor.secret}</code>
        </>
      )}
      <input type="hidden" name="factor" value={factorId} />
      <input type="hidden" name="destination" value={destination} />
      <label>
        {copy.mfaCode}
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          required
        />
      </label>
    </OnboardingForm>
  )
}

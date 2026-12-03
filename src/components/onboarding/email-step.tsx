'use client'

import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  KeyRound,
  Link2Off,
  MailCheck,
  ShieldCheck,
} from 'lucide-react'
import { useActionState, type ReactNode } from 'react'
import type { Locale } from '@/types'
import type { OnboardingState } from '@/lib/onboarding/actions'
import { emailStepCopy } from '@/lib/onboarding/email-step-copy'
import { onboardingCopy } from '@/lib/onboarding/copy'
import { useLinkFragment } from './forms'

type Screen = 'confirm' | 'supplement' | 'activation' | 'setPassword'
const icons = {
  confirm: MailCheck,
  supplement: FileText,
  activation: ShieldCheck,
  setPassword: KeyRound,
}

export function EmailStep({
  locale,
  screen,
  action,
  children,
}: {
  locale: Locale
  screen: Screen
  action: (state: OnboardingState, form: FormData) => Promise<OnboardingState>
  children?: ReactNode
}) {
  const copy = onboardingCopy(locale)
  const labels = emailStepCopy(locale)
  const content = labels[screen]
  const [state, dispatch, pending] = useActionState(action, {})
  const fragment = useLinkFragment(screen !== 'setPassword')
  const missing = screen !== 'setPassword' && fragment === ''
  const ready = screen === 'setPassword' || Boolean(fragment)
  const confirmed = state.notice === 'confirmed' && 'success' in content
  const invalidLink =
    state.notice === 'invalid' && (screen === 'confirm' || screen === 'activation')
  const Icon = confirmed ? CheckCircle2 : missing || invalidLink ? Link2Off : icons[screen]
  const title = confirmed
    ? content.success
    : missing
      ? labels.missing
      : invalidLink
        ? labels.unusable
        : content.title

  return (
    <div className="email-step">
      <header className="email-step-header">
        <Link href={`/${locale}`} className="email-step-brand">
          <Image src="/icons/pv-192.png" width={36} height={36} alt="" unoptimized />
          <span>PlateformeVote</span>
        </Link>
      </header>
      <main id="content" tabIndex={-1} className="email-step-main">
        <div className="email-step-card">
          <div className="email-step-icon" data-issue={missing || invalidLink}>
            <Icon size={25} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <h1>{title}</h1>
          {confirmed ? (
            <p role="status">{content.next}</p>
          ) : missing || invalidLink ? (
            <p role="status">{labels.useEmail}</p>
          ) : (
            <p>{content.description}</p>
          )}
          {!confirmed && !missing && !invalidLink && (
            <form action={dispatch} className="onboarding-form email-step-form">
              {screen !== 'setPassword' && (
                <input type="hidden" name="code" value={fragment ?? ''} />
              )}
              {children}
              <button className="portal-primary" type="submit" disabled={!ready || pending}>
                {pending ? copy.pending : copy[screen]}
              </button>
              {state.notice && (
                <p className="email-step-feedback" role="status">
                  {copy.notice[state.notice]}
                </p>
              )}
            </form>
          )}
          <Link className="email-step-back" href={`/${locale}`}>
            <ArrowLeft size={16} aria-hidden="true" />
            {labels.home}
          </Link>
        </div>
      </main>
    </div>
  )
}

import 'server-only'
import type { Locale } from '@/types'
import { renderOnboardingEmail } from './email-template.mjs'

type Message =
  | 'verify'
  | 'invitation'
  | 'workspace_approved'
  | 'team_invitation'
  | 'activate'
  | 'needs_information'
  | 'rejected'
  | 'password_recovery'

export async function sendOnboardingMail(
  locale: Locale,
  to: string,
  message: Message,
  path: string | null,
  value: string,
  explanation?: string,
  recoveryCode?: string,
) {
  const apiKey = process.env.BREVO_API_KEY
  const sender = process.env.BREVO_SENDER_EMAIL
  const base = process.env.WORKSPACE_PUBLIC_URL
  if (!apiKey || !sender || !base) {
    console.warn('Onboarding email configuration incomplete', {
      message,
      apiKey: Boolean(apiKey),
      sender: Boolean(sender),
      publicUrl: Boolean(base),
    })
    return false
  }
  try {
    const content = renderOnboardingEmail({
      locale,
      message,
      base,
      path,
      value,
      explanation,
      recoveryCode,
    })
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { email: sender, name: 'PlateformeVote' },
        to: [{ email: to }],
        ...content,
        ...(message === 'password_recovery' ? { headers: { 'X-Mailin-Track-Clicks': 'false' } } : {}),
        removeTrackingPixel: true,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok)
      console.warn('Brevo rejected onboarding email', { message, status: response.status })
    return response.ok
  } catch {
    console.warn('Onboarding email could not be prepared or sent', { message })
    return false
  }
}

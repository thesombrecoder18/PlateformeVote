import 'server-only'
import type { Locale } from '@/types'

type Message = 'verify' | 'invitation' | 'activate' | 'needs_information' | 'rejected'

const subjects = {
  fr: {
    verify: 'Confirmez votre demande d’espace',
    invitation: 'Votre invitation PlateformeVote',
    activate: 'Activez votre accès PlateformeVote',
    needs_information: 'Votre demande nécessite des compléments',
    rejected: 'Décision concernant votre demande d’espace',
  },
  en: {
    verify: 'Confirm your workspace request',
    invitation: 'Your PlateformeVote invitation',
    activate: 'Activate your PlateformeVote access',
    needs_information: 'Your workspace request needs more information',
    rejected: 'Decision on your workspace request',
  },
}

export async function sendOnboardingMail(
  locale: Locale,
  to: string,
  message: Message,
  path: string | null,
  value: string,
  explanation?: string,
) {
  const apiKey = process.env.BREVO_API_KEY
  const sender = process.env.BREVO_SENDER_EMAIL
  const base = process.env.WORKSPACE_PUBLIC_URL
  if (!apiKey || !sender || !base) return false
  const url = new URL(base)
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    return false
  }
  const link = path ? new URL(`/${locale}/${path}`, url) : null
  if (link) link.hash = value
  const subject = subjects[locale][message]
  const textContent = [
    subject,
    link?.href,
    link && message === 'invitation' ? value : null,
    link ? null : value,
    explanation,
  ]
    .filter(Boolean)
    .join('\n\n')
  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { email: sender, name: 'PlateformeVote' },
        to: [{ email: to }],
        subject,
        textContent,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    return response.ok
  } catch {
    return false
  }
}

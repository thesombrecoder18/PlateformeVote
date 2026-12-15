import 'server-only'
import { isBackofficeSandboxEnabled } from './config'
import { renderElectionMessage, type ElectionMessage } from './election-messages'

export function electionTestMailbox() {
  if (!isBackofficeSandboxEnabled() || !process.env.BACKOFFICE_TEST_MAIL_URL) return null
  try {
    const url = new URL(process.env.BACKOFFICE_TEST_MAIL_URL)
    if (
      url.protocol !== 'http:' ||
      !['127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.username ||
      url.password
    )
      return null
    return url.origin
  } catch {
    return null
  }
}

export async function deliverElectionTestMail(
  origin: string,
  message: ElectionMessage,
  context: { election: string; organization: string },
) {
  const subject = renderElectionMessage(message.subject, context).replace(/[\r\n]+/g, ' ')
  const response = await fetch(new URL('/api/v1/send', origin), {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      From: { Name: 'PlateformeVote', Email: 'simulation@plateformevote.invalid' },
      To: [{ Email: 'recette@plateformevote.invalid' }],
      Subject: `[RECETTE] ${subject}`,
      Text: renderElectionMessage(message.body, context),
    }),
  })
  return response.ok
}

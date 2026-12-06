export const electionMessageKinds = ['invitation', 'reminder', 'results'] as const
export type ElectionMessageKind = (typeof electionMessageKinds)[number]
export type ElectionMessageIssue = 'invalid' | 'conflict' | 'unavailable'
export type ElectionMessage = { subject: string; body: string }

export function renderElectionMessage(
  template: string,
  context: { election: string; organization: string },
) {
  return template.replace(
    /\{\{\s*(election|organization)\s*\}\}/g,
    (_, key: keyof typeof context) => context[key],
  )
}

export function validateElectionMessage(subject: string, body: string): ElectionMessage | null {
  const cleanSubject = subject.trim()
  const cleanBody = body.trim()
  if (!cleanSubject || cleanSubject.length > 160 || /[\r\n]/.test(subject)) return null
  if (!cleanBody || cleanBody.length > 4000) return null
  return { subject: cleanSubject, body: cleanBody }
}

const utf8 = new TextEncoder()

function base64(bytes: Uint8Array) {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
}

function encodeSubject(subject: string) {
  const words: string[] = []
  let chunk = ''
  for (const character of subject.replace(/[\r\n]+/g, ' ')) {
    if (utf8.encode(chunk + character).length > 42) {
      words.push(`=?UTF-8?B?${base64(utf8.encode(chunk))}?=`)
      chunk = ''
    }
    chunk += character
  }
  if (chunk) words.push(`=?UTF-8?B?${base64(utf8.encode(chunk))}?=`)
  return words.join('\r\n ')
}

export function buildElectionMessagePreview(
  message: ElectionMessage,
  context: { election: string; organization: string },
  previewNotice: string,
) {
  const subject = encodeSubject(renderElectionMessage(message.subject, context))
  const body = [previewNotice, renderElectionMessage(message.body, context)]
    .join('\r\n\r\n')
    .replace(/\r?\n|\r/g, '\r\n')
  const encoded =
    base64(utf8.encode(body))
      .match(/.{1,76}/g)
      ?.join('\r\n') ?? ''
  return [
    'From: PlateformeVote Preview <preview@plateformevote.invalid>',
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    encoded,
    '',
  ].join('\r\n')
}

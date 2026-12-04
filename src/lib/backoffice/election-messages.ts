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

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const slugPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

export const isElectionId = (value: string) => uuid.test(value)
export const isOrganizationSlug = (value: string) => slugPattern.test(value)
export function workspaceSlug(value: unknown) {
  return typeof value === 'string' &&
    isOrganizationSlug(value) &&
    !['connexion', 'espaces'].includes(value)
    ? value
    : undefined
}
export type DraftValues = { title: string; starts: string; ends: string }
export type DraftField = keyof DraftValues
export type DraftError = 'requiredTitle' | 'invalidDate' | 'invalidOrder'

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function validateDraft({ title, starts, ends }: DraftValues) {
  const errors: Partial<Record<DraftField, DraftError>> = {}
  const trimmed = title.trim()
  if (!trimmed || Array.from(trimmed).length > 160) errors.title = 'requiredTitle'
  if (starts && !validDate(starts)) errors.starts = 'invalidDate'
  if (ends && !validDate(ends)) errors.ends = 'invalidDate'
  if (starts && ends && !errors.starts && !errors.ends && starts > ends)
    errors.ends = 'invalidOrder'
  return { errors, data: { title: trimmed, starts_on: starts || null, ends_on: ends || null } }
}

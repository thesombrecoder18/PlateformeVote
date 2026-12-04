import { contrastRatio } from '@/lib/design/contrast'

export const identityColumns = 'display_name, accent_color, support_email, updated_at, logo_png' as const
export const electionIdentityColumns =
  'brand_name, brand_accent_color, brand_support_email' as const
export const defaultAccent = '#15392b'
export type IdentityIssue = 'invalid' | 'conflict' | 'unavailable'
export type Presentation = { name: string; color: string; supportEmail: string | null }
export type IdentityValues = {
  display_name: string | null
  accent_color: string | null
  support_email: string | null
}

export function safeAccent(value: string | null | undefined) {
  return value && /^#[0-9a-f]{6}$/.test(value) ? value : defaultAccent
}

export function accentText(color: string) {
  return contrastRatio('#ffffff', color) >= 4.5 ? '#ffffff' : '#000000'
}

export function resolvePresentation(
  values: IdentityValues | null | undefined,
  fallback: Presentation,
): Presentation {
  return {
    name: values?.display_name ?? fallback.name,
    color: values?.accent_color ? safeAccent(values.accent_color) : fallback.color,
    supportEmail: values?.support_email ?? fallback.supportEmail,
  }
}

export function readOrganizationIdentity(form: FormData) {
  const name = form.get('displayName')
  const color = form.get('accent')
  const email = form.get('supportEmail')
  if (typeof name !== 'string' || typeof color !== 'string' || typeof email !== 'string')
    return null
  const displayName = name.trim()
  const accent = color.trim().toLowerCase()
  const supportEmail = email.trim()
  if (displayName.length > 120 || (accent && !/^#[0-9a-f]{6}$/.test(accent))) return null
  if (
    supportEmail &&
    (supportEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail))
  )
    return null
  return {
    display_name: displayName || null,
    accent_color: accent || null,
    support_email: supportEmail || null,
  }
}

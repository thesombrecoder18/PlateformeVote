import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { readSupabaseServiceRoleKey } from '@/lib/supabase/admin'

export const recoveryCookie = 'pv-password-recovery'
export { recoveryTokenPattern } from './recovery-token'

export function recoveryPath(locale: 'fr' | 'en') {
  return `/${locale}/backoffice/connexion/recuperation`
}

export function recoveryOrigin() {
  const configured = process.env.WORKSPACE_PUBLIC_URL
  try {
    const url = new URL(configured ?? '')
    if (url.username || url.password) return null
    if (url.protocol === 'https:' || (
      url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    )) return url.origin
  } catch {
    return null
  }
  return null
}

export function recoveryMarker(sessionId: string, tokenProof: string, expires: number) {
  const key = readSupabaseServiceRoleKey()
  if (!key) return ''
  const payload = `${sessionId}.${tokenProof}.${expires}`
  return `${payload}.${createHmac('sha256', key).update(payload).digest('hex')}`
}

export async function readRecoverySession(tokenProof?: string) {
  const marker = (await cookies()).get(recoveryCookie)?.value
  if (!marker || !/^[a-z0-9.-]+$/i.test(marker)) return null
  const [sessionId, proof, expiry, signature] = marker.split('.')
  const expires = Number(expiry)
  if (!signature || !Number.isSafeInteger(expires) || expires <= Date.now() ||
    (tokenProof && proof !== tokenProof)) return null
  const expected = recoveryMarker(sessionId, proof, expires)
  if (marker.length !== expected.length ||
    !timingSafeEqual(Buffer.from(marker), Buffer.from(expected))) return null
  const client = await createServerSupabaseClient({ httpOnly: true })
  const { data, error } = await client.auth.getClaims()
  return !error && data?.claims.session_id === sessionId ? client : null
}

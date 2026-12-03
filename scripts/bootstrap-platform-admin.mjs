import { randomBytes, createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { renderOnboardingEmail } from '../src/lib/onboarding/email-template.mjs'

const [emailArg, flag] = process.argv.slice(2)
const email = emailArg?.trim().toLowerCase()
const {
  NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  WORKSPACE_PUBLIC_URL,
  BREVO_API_KEY,
  BREVO_SENDER_EMAIL,
} = process.env

async function main() {
  if (
    !email ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    flag !== '--send' ||
    !NEXT_PUBLIC_SUPABASE_URL ||
    !SUPABASE_SERVICE_ROLE_KEY ||
    !WORKSPACE_PUBLIC_URL ||
    !BREVO_API_KEY ||
    !BREVO_SENDER_EMAIL
  ) {
    throw new Error(
      'Usage : node --env-file=.env.test scripts/bootstrap-platform-admin.mjs adresse@exemple.com --send',
    )
  }
  const supabase = new URL(NEXT_PUBLIC_SUPABASE_URL)
  const portal = new URL(WORKSPACE_PUBLIC_URL)
  const local = (url) => ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (
    local(supabase) !== local(portal) ||
    (!local(portal) && (portal.protocol !== 'https:' || supabase.protocol !== 'https:'))
  ) {
    throw new Error(
      'Utilisez une configuration Supabase et une URL de portail du même environnement.',
    )
  }

  const client = createClient(supabase.origin, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const code = randomBytes(24).toString('hex')
  const hash = createHash('sha256').update(code).digest('hex')
  const { data, error } = await client.rpc('bootstrap_platform_admin', {
    p_email: email,
    p_hash: hash,
  })
  if (error || !data) {
    throw new Error(
      'Initialisation refusée. Vérifiez la migration et l’absence d’administrateur déjà initialisé.',
    )
  }
  const result = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { email: BREVO_SENDER_EMAIL, name: 'PlateformeVote' },
      to: [{ email }],
      ...renderOnboardingEmail({
        locale: 'fr',
        message: 'administrator',
        base: portal.origin,
        path: 'invitation',
        value: code,
      }),
      removeTrackingPixel: true,
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null)
  await client
    .from('workspace_invitations')
    .update({ delivery: result?.ok ? 'accepted' : 'failed' })
    .eq('code_hash', hash)
  if (!result?.ok)
    throw new Error(
      'Invitation enregistrée. Brevo n’a pas accepté l’envoi. Relancez l’initialisation après correction.',
    )
  console.log('Brevo a accepté l’invitation du premier super administrateur.')
}

main().catch((error) => {
  console.error(error instanceof TypeError ? 'Configuration ou connexion invalide.' : error.message)
  process.exitCode = 1
})

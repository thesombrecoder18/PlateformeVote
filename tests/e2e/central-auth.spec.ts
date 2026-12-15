import { createHash, randomBytes } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { TOTP } from 'otpauth'

test.use({ trace: 'off' })
test.describe.configure({ retries: 0 })

test('the invited first administrator must complete real Supabase MFA', async ({ page }) => {
  test.skip(process.env.CENTRAL_AUTH_E2E !== 'true', 'Requires a disposable Supabase instance')
  const endpoint = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
  if (
    endpoint.protocol !== 'http:' ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname) ||
    endpoint.username ||
    endpoint.password ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  )
    throw new Error('Central Auth test requires a local Supabase instance')

  const admin = createClient(endpoint.origin, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const address = 'central-' + randomBytes(6).toString('hex') + '@example.com'
  const code = randomBytes(24).toString('hex')
  const password = randomBytes(24).toString('hex')
  const invite = await admin.rpc('bootstrap_platform_admin', {
    p_email: address,
    p_hash: createHash('sha256').update(code).digest('hex'),
  })
  expect(invite.data === true && !invite.error, 'Bootstrap on a fresh test database').toBe(true)
  const link = await admin.auth.admin.generateLink({ type: 'invite', email: address })
  const hashedToken = link.data.properties?.hashed_token
  expect(Boolean(hashedToken) && !link.error, 'Supabase Auth generates an invitation').toBe(true)
  // Inject the generated link to test Auth independently of the mail transport.
  await page.goto(`/fr/activation#${code}.invite.${hashedToken}`)
  await page.getByRole('button', { name: 'Activer mon accès' }).click()
  await expect(page).toHaveURL(/mot-de-passe$/)
  await page.getByLabel('Mot de passe', { exact: true }).fill(password)
  await page.getByLabel('Confirmer le mot de passe').fill(password)
  await page.getByRole('button', { name: 'Définir mon mot de passe' }).click()
  await expect(page).toHaveURL(/securite\?destination=administration$/)
  await expect(page.getByRole('heading', { name: 'Demandes d’espace' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Configurer une application d’authentification' }).click()
  const secret = await page.locator('main code').innerText()
  const totp = new TOTP({ secret, algorithm: 'SHA1', digits: 6, period: 30 })
  await page.getByLabel('Code à 6 chiffres').fill(totp.generate())
  await page.getByRole('button', { name: 'Vérifier le code' }).click()
  await expect(page).toHaveURL(/administration$/)
  await expect(page.getByRole('heading', { name: 'Demandes d’espace' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Demandes d’espace' })).toBeVisible()
})

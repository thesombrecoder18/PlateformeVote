import { expect, test } from '@playwright/test'

const password = process.env.BACKOFFICE_DEMO_PASSWORD
const ready = process.env.BACKOFFICE_E2E === 'true' && Boolean(password)

test('sandbox managers create and persist a draft within their own organization', async ({
  page,
}) => {
  test.skip(!ready, 'Requires seeded loopback Supabase sandbox')
  await page.goto('/fr/backoffice')
  await page.getByLabel('Adresse e-mail').fill('gestion-a@example.com')
  await page.getByLabel('Mot de passe', { exact: true }).fill(password ?? '')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/backoffice\/demo-a$/)

  await page.getByRole('link', { name: 'Créer un scrutin' }).click()
  const title = 'Scrutin fictif ' + Date.now()
  await page.getByLabel('Titre du scrutin').fill(title)
  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  await expect(page.getByRole('status')).toContainText('Brouillon enregistré')
  const direct = new URL(page.url()).pathname
  await page.getByRole('link', { name: 'Retour aux scrutins' }).first().click()
  await page.getByRole('link', { name: title }).click()
  await page.getByLabel('Titre du scrutin').fill(title + ' modifié')
  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title + ' modifié')
  await page.reload()
  await expect(page.getByLabel('Titre du scrutin')).toHaveValue(title + ' modifié')

  await expect(page.getByRole('link', { name: 'Changer d’espace' })).toHaveCount(0)
  await page.locator('summary').filter({ hasText: 'Compte' }).click()
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page).toHaveURL(/connexion$/)
  await page.getByLabel('Adresse e-mail').fill('gestion-b@example.com')
  await page.getByLabel('Mot de passe', { exact: true }).fill(password ?? '')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/backoffice\/demo-b$/)
  await expect(page.getByRole('link', { name: title + ' modifié' })).toHaveCount(0)
  expect((await page.goto(direct))?.status()).toBe(404)
  expect((await page.goto(direct.replace('/demo-a/', '/demo-b/')))?.status()).toBe(404)
})

test('the public configuration does not show sandbox credentials', async ({ page }) => {
  test.skip(
    process.env.BACKOFFICE_E2E === 'true' || process.env.WORKSPACE_ONBOARDING_ENABLED === 'true',
    'This check applies with both backoffice modes disabled',
  )
  await page.goto('/fr/backoffice/connexion')
  await expect(page.getByRole('heading', { name: 'Backoffice de démonstration' })).toBeVisible()
  await expect(page.getByLabel('Mot de passe', { exact: true })).toHaveCount(0)
})

import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const enabled = process.env.WORKSPACE_ONBOARDING_ENABLED === 'true'

test('password recovery opens in the app and removes the token from the address bar', async ({ page }) => {
  test.skip(!enabled, 'Requires the workspace onboarding feature flag')
  await page.goto('/fr/backoffice/connexion')
  await page.getByRole('link', { name: 'Mot de passe oublié' }).click()
  await expect(page.getByLabel('Adresse e-mail')).toBeVisible()

  const pageUrl = '/fr/backoffice/connexion/recuperation'
  await page.goto(pageUrl + '#' + 'a'.repeat(56))
  await expect(page.getByRole('heading', { name: 'Réinitialiser le mot de passe' })).toBeVisible()
  await expect(page).toHaveURL(new URL(pageUrl, page.url()).href)
  await expect(page.getByLabel('Confirmer le nouveau mot de passe', { exact: true })).toBeVisible()
})

for (const locale of ['fr', 'en'] as const) {
  test(`workspace entry points in ${locale}`, async ({ page }) => {
    test.skip(!enabled, 'Requires the workspace onboarding feature flag')
    const fr = locale === 'fr'
    const workspace = fr ? 'Demander un espace' : 'Request a workspace'
    const code = fr ? 'Code d’invitation' : 'Invitation code'
    await page.setViewportSize({ width: 390, height: 850 })
    await page.goto(`/${locale}`)
    await page.getByRole('link', { name: workspace, exact: true }).first().click()
    await expect(page).toHaveURL(/demander-un-espace$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(workspace)
    await expect(
      page.getByRole('textbox', { name: fr ? 'Organisation' : 'Organization' }),
    ).toBeVisible()
    await page
      .getByText(fr ? 'Déposer une demande détaillée' : 'Submit a detailed request', {
        exact: true,
      })
      .click()
    await expect(page.locator('input[type=file]')).toBeVisible()
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(axe.violations).toEqual([])
    const exampleCode = '0'.repeat(48)
    await page.goto(`/${locale}/invitation#${exampleCode}`)
    await expect(page.getByRole('textbox', { name: code, exact: true })).toHaveValue(exampleCode)
    await expect(page).toHaveURL(/invitation$/)
    await page.goto(`/${locale}/administration`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Administration')
    await expect(
      page.getByRole('heading', { name: fr ? 'Demandes d’espace' : 'Workspace requests' }),
    ).toHaveCount(0)
  })
}

test('workspace onboarding is gated while production setup is pending', async ({ page }) => {
  test.skip(enabled, 'The feature is enabled for this run')
  for (const path of ['demander-un-espace', 'invitation', 'administration']) {
    expect((await page.goto(`/fr/${path}`))?.status()).toBe(404)
  }
})

test('an organization reauthentication link keeps the intended workspace', async ({ page }) => {
  test.skip(!enabled, 'Requires the workspace onboarding feature flag')
  await page.goto('/fr/backoffice/espace-fictif')
  await expect(page).toHaveURL(/backoffice\/connexion\?espace=espace-fictif$/)
  await expect(page.locator('input[name="workspace"]')).toHaveValue('espace-fictif')
  await page.goto('/fr/securite?destination=organisation&espace=espace-fictif')
  await expect(page).toHaveURL(/backoffice\/connexion\?espace=espace-fictif$/)
  await expect(page.getByText('Espace organisation', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'English', exact: true }).click()
  await expect(page).toHaveURL(/en\/backoffice\/connexion\?espace=espace-fictif$/)
  await expect(page.locator('input[name="workspace"]')).toHaveValue('espace-fictif')
  await expect(page.getByRole('link', { name: 'Français', exact: true })).toBeVisible()
})

test('an organizer can toggle password visibility with the keyboard', async ({ page }) => {
  test.skip(!enabled, 'Requires the workspace onboarding feature flag')
  await page.setViewportSize({ width: 390, height: 850 })
  await page.goto('/fr/backoffice/connexion')
  const password = page.getByLabel('Mot de passe', { exact: true })
  await password.fill('mot-de-passe-fictif')
  await expect(password).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Afficher le mot de passe' }).press('Enter')
  await expect(password).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Masquer le mot de passe' }).press('Enter')
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toHaveValue('mot-de-passe-fictif')
  await expect(page).toHaveURL(/backoffice\/connexion$/)
})

test('email confirmation distinguishes the page title, the action and an incomplete link', async ({
  page,
}) => {
  test.skip(!enabled, 'Requires the workspace onboarding feature flag')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/fr/confirmer-demande')
  await expect(page.getByRole('heading', { name: 'Lien incomplet' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirmer ma demande' })).toHaveCount(0)
  await page.goto('/fr/confirmer-demande#malforme')
  await expect(page.getByRole('heading', { name: 'Vérifiez votre adresse e-mail' })).toBeVisible()
  await expect(page).toHaveURL(/confirmer-demande$/)
  const action = page.getByRole('button', { name: 'Confirmer ma demande' })
  await expect(action).toBeEnabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: 'test-results/confirmation-mobile.png' })
  await action.click()
  await expect(page.getByRole('heading', { name: 'Lien non utilisable' })).toBeVisible()
  await page.goto('/en/activation#preview')
  await expect(page.getByRole('heading', { name: 'Your invitation email address' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Activate my access' })).toBeEnabled()
})

test('the administration sign-in has a dedicated responsive layout', async ({ page }) => {
  test.skip(!enabled, 'Requires the workspace onboarding feature flag')
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/fr/administration')
    await expect(page.getByRole('heading', { level: 1, name: 'Administration' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Organiser', exact: true })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Voir le site public' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: `test-results/administration-connexion-${width}.png` })
    }
  }
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(axe.violations).toEqual([])
  await page.getByRole('link', { name: 'English' }).click()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})

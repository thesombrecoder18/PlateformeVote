import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const enabled = process.env.WORKSPACE_ONBOARDING_ENABLED === 'true'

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

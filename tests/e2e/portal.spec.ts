import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { once } from 'node:events'
import { createServer, request as sendRequest } from 'node:http'

for (const locale of ['fr', 'en'] as const) {
  test(`public portal and catalogue in ${locale}`, async ({ page }) => {
    const french = locale === 'fr'
    await page.goto(`/${locale}`)
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      french ? 'La participation' : 'Participation takes',
    )
    await expect.poll(() => page.locator('.portal-visual img').evaluate((image) =>
      (image as HTMLImageElement).naturalWidth,
    )).toBeGreaterThan(0)

    await page.keyboard.press('Tab')
    const skipLink = page.getByRole('link', {
      name: french ? 'Aller au contenu' : 'Skip to content',
    })
    await expect(skipLink).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('main')).toBeFocused()

    const install = page
      .locator('summary')
      .filter({ hasText: french ? 'Comment installer' : 'How to install' })
    await install.click()
    await expect(install.locator('..')).toHaveAttribute('open', '')

    await page
      .getByRole('link', { name: french ? 'Voir les composants' : 'View components' })
      .click()
    await expect(page).toHaveURL(new RegExp(`/${locale}/design$`))
    const trigger = page.getByRole('button', {
      name: french ? 'Ouvrir le dialogue' : 'Open dialog',
    })
    await trigger.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(trigger).toBeFocused()

    await page.getByRole('link', { name: french ? 'English' : 'Français' }).click()
    await expect(page).toHaveURL(new RegExp(`/${french ? 'en' : 'fr'}/design$`))
  })
}

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`public routes fit viewport at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    for (const path of ['/fr', '/en', '/fr/design', '/en/design']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
    }
  })
}

test('PWA manifest and offline fallback cache only public fallback documents', async ({
  page,
  request,
  baseURL,
}) => {
  const response = await request.get('/manifest.webmanifest')
  expect(response.ok()).toBe(true)
  const manifest = await response.json()
  expect(manifest).toMatchObject({ display: 'standalone', start_url: '/', scope: '/' })
  const launch = await request.get(manifest.start_url, {
    headers: { 'Accept-Language': 'en' },
  })
  expect(new URL(launch.url()).pathname).toBe('/en')
  for (const icon of manifest.icons) {
    const image = await request.get(icon.src)
    expect(image.ok()).toBe(true)
    expect(image.headers()['content-type']).toContain('image/png')
    const png = await image.body()
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes)
  }

  // Interrupt the origin itself. Browser offline emulation can leave a worker's
  // network requests online in Chromium.
  let originUnavailable = false
  const origin = new URL(baseURL ?? 'http://localhost:3100')
  const bridge = createServer((req, res) => {
    if (originUnavailable) {
      req.socket.destroy()
      return
    }
    const upstream = sendRequest(
      {
        hostname: origin.hostname,
        port: origin.port,
        path: req.url,
        method: req.method,
        headers: req.headers,
      },
      (result) => {
        res.writeHead(result.statusCode ?? 502, result.headers)
        result.pipe(res)
      },
    )
    upstream.on('error', () => res.destroy())
    req.pipe(upstream)
  })
  bridge.listen(0, '127.0.0.1')
  await once(bridge, 'listening')
  const address = bridge.address()
  if (!address || typeof address === 'string') throw new Error('Expected a TCP port')
  const base = `http://127.0.0.1:${address.port}`

  try {
    await page.goto(`${base}/fr`)
    await expect(page.locator('head link[rel="manifest"]')).toHaveAttribute(
      'href',
      '/manifest.webmanifest',
    )
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
      .toBe(true)
    const cachedPaths = await page.evaluate(async () => {
      const keys = await caches.keys()
      const requests = await Promise.all(keys.map(async (key) => (await caches.open(key)).keys()))
      return requests
        .flat()
        .map(({ url }) => new URL(url).pathname)
        .sort()
    })
    expect(cachedPaths).toEqual(['/offline-en.html', '/offline-fr.html'])

    originUnavailable = true
    await page.goto(`${base}/fr`)
    await expect(page.getByRole('heading', { name: 'Vous êtes hors connexion' })).toBeVisible()
    await page.goto(`${base}/en/design`)
    await expect(page.getByRole('heading', { name: 'You’re offline' })).toBeVisible()
    originUnavailable = false
    await page.getByRole('link', { name: 'Back to home' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Participation takes')
  } finally {
    bridge.close()
    bridge.closeAllConnections()
  }
})

test('public portal and component catalogue pass automated accessibility checks', async ({
  page,
}) => {
  for (const path of ['/fr', '/en', '/fr/design', '/en/design']) {
    await page.goto(path)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(results.violations, path).toEqual([])
  }
})

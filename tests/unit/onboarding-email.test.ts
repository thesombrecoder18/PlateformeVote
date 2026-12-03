import { describe, expect, it } from 'vitest'
import { renderOnboardingEmail } from '../../src/lib/onboarding/email-template.mjs'

const base = 'https://example.com'

describe('onboarding emails', () => {
  it('includes the same invitation link and manual code in both formats', () => {
    const value = 'a'.repeat(48)
    const email = renderOnboardingEmail({
      locale: 'en',
      message: 'administrator',
      base,
      path: 'invitation',
      value,
    })
    const link = `${base}/en/invitation#${value}`
    expect(email.htmlContent).toContain(`href="${link}"`)
    expect(email.htmlContent).toContain(`<html lang="en">`)
    expect(email.textContent).toContain(link)
    expect(email.textContent).toContain(`Invitation code — ${value}`)
  })

  it('escapes reasons provided by reviewers and preserves them in plain text', () => {
    const value = '<img src="fake">\nMotif'
    const email = renderOnboardingEmail({
      locale: 'fr',
      message: 'rejected',
      base,
      path: null,
      value,
    })
    expect(email.htmlContent).toContain('&lt;img src=&quot;fake&quot;&gt;<br>Motif')
    expect(email.htmlContent).not.toContain('href=')
    expect(email.textContent).toContain(value)
  })

  it('rejects non-HTTPS production origins', () => {
    expect(() =>
      renderOnboardingEmail({
        locale: 'fr',
        message: 'verify',
        base: 'http://example.com',
        path: 'confirmer-demande',
        value: 'sample',
      }),
    ).toThrow('Invalid onboarding email origin')
  })
})

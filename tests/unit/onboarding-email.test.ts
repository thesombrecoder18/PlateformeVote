import { describe, expect, it } from 'vitest'
import { renderOnboardingEmail } from '../../src/lib/onboarding/email-template.mjs'

const base = 'https://example.com'

describe('onboarding emails', () => {
  it('links password recovery to the app and keeps the token in the fragment', () => {
    const token = 'a'.repeat(56)
    const { htmlContent, textContent } = renderOnboardingEmail({
      locale: 'fr', message: 'password_recovery', base,
      path: 'backoffice/connexion/recuperation', value: token,
    })
    const link = `${base}/fr/backoffice/connexion/recuperation#${token}`
    expect(htmlContent).toContain(`href="${link}"`)
    expect(textContent).toContain(link)
    expect(textContent).not.toContain('supabase.co')
  })
  it('combines approval and activation while showing only the workspace recovery code', () => {
    const recoveryCode = 'b'.repeat(48)
    const value = recoveryCode + '.invite.' + 'c'.repeat(32)
    const email = renderOnboardingEmail({
      locale: 'fr',
      message: 'workspace_approved',
      base,
      path: 'activation',
      value,
      explanation: 'Association & Cie',
      recoveryCode,
    })
    expect(email.subject).toBe('Votre espace PlateformeVote est prêt')
    expect(email.htmlContent).toContain(`href="${base}/fr/activation#${value}"`)
    expect(email.htmlContent).toContain(`href="${base}/fr/invitation"`)
    expect(email.htmlContent).toContain('Association &amp; Cie')
    expect(email.textContent).toContain(`Code d’invitation — ${recoveryCode}\n`)
  })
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

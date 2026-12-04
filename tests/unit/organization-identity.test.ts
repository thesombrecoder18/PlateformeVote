import { expect, it } from 'vitest'
import {
  accentText,
  readOrganizationIdentity,
  safeAccent,
} from '@/lib/backoffice/organization-identity'
import { contrastRatio } from '@/lib/design/contrast'

it('normalizes colors and chooses readable text for light or dark accents', () => {
  for (const color of ['#fbf5e8', '#15392b', '#767676']) {
    expect(contrastRatio(accentText(color), color)).toBeGreaterThanOrEqual(4.5)
  }
  expect(safeAccent('red')).toBe('#15392b')
  const form = new FormData()
  form.set('displayName', ' Association fictive ')
  form.set('accent', '#FBF5E8')
  form.set('supportEmail', 'aide@example.com')
  expect(readOrganizationIdentity(form)).toEqual({
    display_name: 'Association fictive',
    accent_color: '#fbf5e8',
    support_email: 'aide@example.com',
  })
})

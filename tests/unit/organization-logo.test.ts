import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { normalizeOrganizationLogo } from '@/lib/backoffice/organization-logo'

const logo = readFileSync('public/icons/pv-192.png')

it('keeps the raster payload of the application’s PNG icon', () => {
  const normalized = normalizeOrganizationLogo(logo)
  expect(normalized?.readUInt32BE(16)).toBe(192)
  expect(normalized?.readUInt32BE(20)).toBe(192)
})

it('rejects corrupt chunks and trailing content', () => {
  const corrupt = Buffer.from(logo)
  corrupt[29] ^= 1
  expect(normalizeOrganizationLogo(corrupt)).toBeNull()
  expect(
    normalizeOrganizationLogo(Buffer.concat([logo, Buffer.from('trailing content')])),
  ).toBeNull()
})

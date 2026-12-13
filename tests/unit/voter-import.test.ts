import { expect, it } from 'vitest'
import { parseVoterImport } from '@/lib/backoffice/voter-import'

it('accepts a one-column CSV and removes case-insensitive duplicates', () => {
  expect(parseVoterImport('\uFEFF"email"\r\n"Member@example.com"\r\nmember@example.com')).toEqual({
    emails: ['member@example.com'],
    duplicates: 1,
  })
})

it('normalizes spaces inside quoted cells and reads carriage-return line endings', () => {
  expect(parseVoterImport('" Email "\r" Member@example.com "\rmember@example.com')).toEqual({
    emails: ['member@example.com'],
    duplicates: 1,
  })
})

it('reports the original line numbers and refuses a partial import', () => {
  expect(
    parseVoterImport('email\nvalid@example.com\n\ninvalid,value\nuser..name@example.com'),
  ).toEqual({
    error: 'invalid',
    invalid: [4, 5],
  })
})

it('caps the number of submitted rows even if they contain duplicates', () => {
  expect(parseVoterImport('same@example.com\n'.repeat(251))).toEqual({ error: 'limit' })
})

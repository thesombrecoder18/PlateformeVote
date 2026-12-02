import { describe, expect, it } from 'vitest'
import { validateDraft } from '@/lib/backoffice/validation'

describe('draft validation', () => {
  it('accepts a trimmed title without dates', () => {
    expect(validateDraft({ title: '  Assembly  ', starts: '', ends: '' })).toEqual({
      errors: {},
      data: { title: 'Assembly', starts_on: null, ends_on: null },
    })
  })
  it('rejects absent titles and impossible calendar days', () => {
    expect(validateDraft({ title: ' ', starts: '2027-02-29', ends: '2027-11-31' }).errors).toEqual({
      title: 'requiredTitle',
      starts: 'invalidDate',
      ends: 'invalidDate',
    })
  })
  it('checks date order and accepts a one-day period', () => {
    expect(
      validateDraft({ title: 'Assembly', starts: '2028-02-29', ends: '2028-02-28' }).errors,
    ).toEqual({ ends: 'invalidOrder' })
    expect(
      validateDraft({ title: 'Assembly', starts: '2028-02-29', ends: '2028-02-29' }).errors,
    ).toEqual({})
  })
})

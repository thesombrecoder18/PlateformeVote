import { describe, expect, it } from 'vitest'
import { reviewContest, togglePreviewChoice } from '@/lib/backoffice/ballot-review'

describe('draft ballot review', () => {
  it('reports the constraints independently when too few candidates are recorded', () => {
    expect(
      reviewContest({
        id: 'office',
        title: 'Treasurer',
        description: '',
        kind: 'office',
        seats: 2,
        max_selections: 2,
        election_choices: [{ id: 'candidate', title: 'Candidate', description: '' }],
      }),
    ).toEqual(['missingChoices', 'selectionsExceedChoices', 'seatsExceedChoices'])
  })

  it('allows replacing a single answer and enforces the limit on multiple selections', () => {
    expect(togglePreviewChoice(['first'], 'second', 1)).toEqual(['second'])
    expect(togglePreviewChoice(['first', 'second'], 'third', 2)).toEqual(['first', 'second'])
    expect(togglePreviewChoice(['first', 'second'], 'first', 2)).toEqual(['second'])
  })
})

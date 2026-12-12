import { expect, it } from 'vitest'
import {
  minimumForQuorum,
  quorumFromVerifiedTally,
  readElectionRules,
} from '@/lib/backoffice/election-rules'

it('rounds the minimum number of participants up', () => {
  expect(minimumForQuorum(7, 60)).toBe(5)
  expect(minimumForQuorum(20, 60)).toBe(12)
})

it('keeps quorum indeterminate when the verified whole-blank count is unavailable', () => {
  const tally = { eligible: 4, submitted: 3, wholeBlank: null }
  const rules = {
    quorum_percent: 75,
    allow_blank_ballot: true,
    blank_counts_toward_quorum: false,
  }
  expect(quorumFromVerifiedTally(tally, rules)).toEqual({ status: 'indeterminate', minimum: 3 })
  expect(quorumFromVerifiedTally({ ...tally, wholeBlank: 1 }, rules)).toEqual({
    status: 'not_met',
    minimum: 3,
    participants: 2,
  })
  expect(quorumFromVerifiedTally({ ...tally, wholeBlank: 0 }, rules)).toEqual({
    status: 'met',
    minimum: 3,
    participants: 3,
  })
  expect(quorumFromVerifiedTally(tally, { ...rules, blank_counts_toward_quorum: true })).toEqual({
    status: 'met',
    minimum: 3,
    participants: 3,
  })
  expect(quorumFromVerifiedTally({ ...tally, wholeBlank: 4 }, rules)).toEqual({
    status: 'invalid_tally',
  })
  expect(quorumFromVerifiedTally(tally, { ...rules, quorum_percent: null })).toEqual({
    status: 'not_required',
  })
})

it('keeps optional quorum separate from blank ballots and rejects undocumented custom rules', () => {
  const form = new FormData()
  form.set('quorum', '')
  form.set('tie', 'documented')
  form.set('blank', 'on')
  form.set('blankCounts', 'on')
  expect(readElectionRules(form)).toBeNull()
  form.set('instructions', 'Consulter le règlement intérieur.')
  expect(readElectionRules(form)).toMatchObject({
    quorum_percent: null,
    allow_blank_ballot: true,
    blank_counts_toward_quorum: false,
    tie_policy: 'documented',
  })
  form.set('quorum', '101')
  expect(readElectionRules(form)).toBeNull()
})

import { expect, it } from 'vitest'
import { minimumForQuorum, readElectionRules } from '@/lib/backoffice/election-rules'

it('rounds the minimum number of participants up', () => {
  expect(minimumForQuorum(7, 60)).toBe(5)
  expect(minimumForQuorum(20, 60)).toBe(12)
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

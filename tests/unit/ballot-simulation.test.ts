import { expect, it } from 'vitest'
import type { PreviewContest } from '@/lib/backoffice/ballot-review'
import {
  contestSimulation,
  emptySimulation,
  recordSimulatedBallot,
  simulationQuorum,
  simulationCsv,
} from '@/lib/backoffice/ballot-simulation'

it('marks exports as fictional and quotes titles safely for spreadsheets', () => {
  const csv = simulationCsv(
    [
      {
        ...contest,
        title: 'Budget, "2030"',
        election_choices: [{ id: 'yes', title: '=1+1', description: '' }],
      },
    ],
    { submitted: 1, blank: 0, totals: { yes: 1 } },
    10,
    rules,
  )
  expect(csv).toContain('"simulation_only"')
  expect(csv).toContain('"choice_total","Budget, ""2030""","\'=1+1",1,""')
  expect(csv).toContain('"quorum_status","","","","not_met"')
})

const contest: PreviewContest = {
  id: 'question',
  title: 'Question',
  description: '',
  kind: 'question',
  seats: null,
  max_selections: 1,
  election_choices: [
    { id: 'yes', title: 'Yes', description: '' },
    { id: 'no', title: 'No', description: '' },
  ],
}
const rules = {
  quorum_percent: 50,
  allow_blank_ballot: true,
  blank_counts_toward_quorum: false,
  tie_policy: 'runoff',
} as const

it('rejects missing, unknown and excessive choices without mutating the tally', () => {
  for (const choices of [[], ['other'], ['yes', 'no']]) {
    expect(
      recordSimulatedBallot(emptySimulation, [contest], { question: choices }, 2, rules),
    ).toBeNull()
  }
  expect(emptySimulation.totals).toEqual({})
})

it('counts a permitted blank separately and honors the quorum setting', () => {
  const blank = recordSimulatedBallot(emptySimulation, [contest], null, 2, rules)!
  expect(blank).toEqual({ submitted: 1, blank: 1, totals: {} })
  expect(simulationQuorum(blank, 2, rules)).toEqual({ participants: 0, minimum: 1, met: false })
  expect(simulationQuorum(blank, 2, { ...rules, blank_counts_toward_quorum: true })?.met).toBe(true)
  expect(
    recordSimulatedBallot(emptySimulation, [contest], null, 2, {
      ...rules,
      allow_blank_ballot: false,
    }),
  ).toBeNull()
})

it('flags a tie at the cutoff and caps the number of participants', () => {
  const first = recordSimulatedBallot(emptySimulation, [contest], { question: ['yes'] }, 2, rules)!
  const second = recordSimulatedBallot(first, [contest], { question: ['no'] }, 2, rules)!
  expect(contestSimulation(contest, second.totals).tied).toBe(true)
  expect(recordSimulatedBallot(second, [contest], { question: ['no'] }, 2, rules)).toBeNull()
  expect(contestSimulation(contest, {}).tied).toBe(false)
})

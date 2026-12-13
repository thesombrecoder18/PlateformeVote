import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { reportBeleniosSandboxTally } from '@/lib/backoffice/belenios-sandbox-tally'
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

it('applies the 75 percent quorum and detects both ties in the synthetic protocol fixture', () => {
  const office: PreviewContest = {
    ...contest,
    id: 'office',
    kind: 'office',
    seats: 1,
    election_choices: [
      { id: 'a', title: 'A', description: '' },
      { id: 'b', title: 'B', description: '' },
    ],
  }
  const contests = [contest, office]
  const eligible = 4
  const fixtureRules = { ...rules, quorum_percent: 75 }
  const first = recordSimulatedBallot(
    emptySimulation,
    contests,
    { question: ['no'], office: ['b'] },
    eligible,
    fixtureRules,
  )!
  const second = recordSimulatedBallot(
    first,
    contests,
    { question: ['yes'], office: ['a'] },
    eligible,
    fixtureRules,
  )!
  const simulatedTally = recordSimulatedBallot(second, contests, null, eligible, fixtureRules)!
  const receiptPath = process.env.BELENIOS_SYNTHETIC_RESULT
  const receipt: unknown = receiptPath
    ? JSON.parse(readFileSync(receiptPath, 'utf8'))
    : {
        eligible: 4,
        submitted: 3,
        questions: [
          [1, 1],
          [1, 1, 1],
        ],
      }
  const questions = [
    { contest, minSelections: 0, hasBlankOption: false },
    { contest: office, minSelections: 1, hasBlankOption: true },
  ]
  const report = reportBeleniosSandboxTally(receipt, eligible, questions, fixtureRules)
  expect(report).toMatchObject({
    eligible: 4,
    submitted: 3,
    quorum: { status: 'indeterminate', minimum: 3 },
    questions: contests.map((item, index) => ({
      id: item.id,
      blank: index,
      ...contestSimulation(item, simulatedTally.totals),
    })),
  })
  expect(
    reportBeleniosSandboxTally(receipt, eligible, questions, {
      ...fixtureRules,
      blank_counts_toward_quorum: true,
    })?.quorum,
  ).toEqual({ status: 'met', minimum: 3, participants: 3 })
  expect(
    reportBeleniosSandboxTally(
      {
        eligible: 4,
        submitted: 3,
        questions: [
          [1, 1],
          [1, 3, 0],
        ],
      },
      eligible,
      questions,
      fixtureRules,
    ),
  ).toBeNull()

  const tally = simulatedTally
  expect(tally).toEqual({ submitted: 3, blank: 1, totals: { no: 1, b: 1, yes: 1, a: 1 } })
  expect(simulationQuorum(tally, eligible, fixtureRules)).toEqual({
    minimum: 3,
    participants: 2,
    met: false,
  })
  expect(
    simulationQuorum(tally, eligible, { ...fixtureRules, blank_counts_toward_quorum: true }),
  ).toEqual({ minimum: 3, participants: 3, met: true })
  expect(contestSimulation(contest, tally.totals).tied).toBe(true)
  expect(contestSimulation(office, tally.totals).tied).toBe(true)
})

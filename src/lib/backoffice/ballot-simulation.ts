import { assessQuorum } from './election-rules'
import type { PreviewContest } from './ballot-review'

export type SimulatedBallot = Record<string, string[]>
export type SimulationRules = {
  quorum_percent: number | null
  allow_blank_ballot: boolean
  blank_counts_toward_quorum: boolean
  tie_policy: 'runoff' | 'shared' | 'documented' | null
}
export type Simulation = { submitted: number; blank: number; totals: Record<string, number> }
export const emptySimulation: Simulation = { submitted: 0, blank: 0, totals: {} }

export function recordSimulatedBallot(
  previous: Simulation,
  contests: PreviewContest[],
  ballot: SimulatedBallot | null,
  eligible: number,
  rules: SimulationRules,
): Simulation | null {
  if (
    !Number.isInteger(eligible) ||
    eligible < 1 ||
    eligible > 1000 ||
    previous.submitted >= eligible
  )
    return null
  if (!ballot) {
    return rules.allow_blank_ballot
      ? { ...previous, submitted: previous.submitted + 1, blank: previous.blank + 1 }
      : null
  }
  if (!contests.length) return null
  const totals = { ...previous.totals }
  for (const contest of contests) {
    const choices = ballot[contest.id] ?? []
    const allowed = new Set(contest.election_choices.map(({ id }) => id))
    if (
      !choices.length ||
      choices.length > contest.max_selections ||
      new Set(choices).size !== choices.length ||
      choices.some((id) => !allowed.has(id))
    )
      return null
    for (const choice of choices) totals[choice] = (totals[choice] ?? 0) + 1
  }
  return { ...previous, submitted: previous.submitted + 1, totals }
}

export function simulationQuorum(state: Simulation, eligible: number, rules: SimulationRules) {
  const result = assessQuorum(
    { eligible, submitted: state.submitted, wholeBlank: state.blank },
    rules,
  )
  if (result.status !== 'met' && result.status !== 'not_met') return null
  return {
    minimum: result.minimum,
    participants: result.participants,
    met: result.status === 'met',
  }
}

export function contestSimulation(contest: PreviewContest, totals: Simulation['totals']) {
  const choices = contest.election_choices
    .map(({ id, title }) => ({ id, title, votes: totals[id] ?? 0 }))
    .sort((left, right) => right.votes - left.votes)
  const seats = contest.seats ?? 1
  const cutoff = choices[seats - 1]?.votes ?? 0
  const tied = cutoff > 0 && choices[seats]?.votes === cutoff
  return { choices, tied }
}

function csvCell(value: string | number) {
  if (typeof value === 'number') return String(value)
  const safe = /^(?:[\t\r\n]|[\s\uFEFF]*[=+\-@＝＋－＠])/u.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function simulationCsv(
  contests: PreviewContest[],
  state: Simulation,
  eligible: number,
  rules: SimulationRules,
) {
  const quorum = simulationQuorum(state, eligible, rules)
  const rows: (string | number)[][] = [
    ['record_type', 'contest', 'choice', 'votes', 'value'],
    ['scope', '', '', '', 'simulation_only'],
    ['fictional_electorate', '', '', '', eligible],
    ['simulated_ballots', '', '', '', state.submitted],
    ['blank_ballots', '', '', '', state.blank],
    ['quorum_status', '', '', '', quorum ? (quorum.met ? 'met' : 'not_met') : 'not_configured'],
  ]
  if (quorum) {
    rows.push(['quorum_minimum', '', '', '', quorum.minimum])
    rows.push(['quorum_participants', '', '', '', quorum.participants])
  }
  for (const contest of contests) {
    const result = contestSimulation(contest, state.totals)
    for (const choice of result.choices)
      rows.push(['choice_total', contest.title, choice.title, choice.votes, ''])
    if (result.tied)
      rows.push(['tie_at_cutoff', contest.title, '', '', rules.tie_policy ?? 'not_configured'])
  }
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

import { minimumForQuorum } from './election-rules'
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
  if (rules.quorum_percent === null) return null
  const minimum = minimumForQuorum(eligible, rules.quorum_percent)
  const participants = state.submitted - (rules.blank_counts_toward_quorum ? 0 : state.blank)
  return { minimum, participants, met: participants >= minimum }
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

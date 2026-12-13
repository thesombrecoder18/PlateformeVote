import type { PreviewContest } from './ballot-review'
import { contestSimulation, type SimulationRules } from './ballot-simulation'
import { assessQuorum } from './election-rules'

type SandboxQuestion = {
  contest: PreviewContest
  minSelections: number
  hasBlankOption: boolean
}

// Consume aggregate output from the sandbox verifier only. This does not verify an archive.
export function reportBeleniosSandboxTally(
  input: unknown,
  eligible: number,
  questions: SandboxQuestion[],
  rules: SimulationRules,
) {
  if (!input || typeof input !== 'object' || !questions.length) return null
  const {
    submitted,
    questions: rows,
    eligible: reportedEligible,
  } = input as Record<string, unknown>
  if (
    reportedEligible !== eligible ||
    !Number.isSafeInteger(eligible) ||
    eligible < 1 ||
    typeof submitted !== 'number' ||
    !Number.isSafeInteger(submitted) ||
    submitted < 0 ||
    submitted > eligible ||
    !Array.isArray(rows) ||
    rows.length !== questions.length
  ) {
    return null
  }

  const results = []
  for (const [index, { contest, minSelections, hasBlankOption }] of questions.entries()) {
    const row: unknown = rows[index]
    const blankOffset = Number(hasBlankOption)
    if (
      !Array.isArray(row) ||
      row.length !== contest.election_choices.length + blankOffset ||
      !row.every((count) => Number.isSafeInteger(count) && count >= 0 && count <= submitted)
    ) {
      return null
    }
    const blank = hasBlankOption ? row[0] : 0
    const nonBlank = submitted - blank
    const counts = row.slice(blankOffset)
    const selections = counts.reduce((sum, count) => sum + count, 0)
    if (
      counts.some((count) => count > nonBlank) ||
      selections < nonBlank * minSelections ||
      selections > nonBlank * contest.max_selections
    ) {
      return null
    }
    const totals = Object.fromEntries(contest.election_choices.map(({ id }, i) => [id, counts[i]]))
    results.push({ id: contest.id, blank, ...contestSimulation(contest, totals) })
  }

  const quorum = assessQuorum({ eligible, submitted, wholeBlank: null }, rules)
  if (quorum.status === 'invalid_tally') return null
  return { eligible, submitted, quorum, questions: results }
}

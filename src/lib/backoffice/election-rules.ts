export const electionRulesColumns =
  'quorum_percent, allow_blank_ballot, blank_counts_toward_quorum, tie_policy, tie_instructions' as const

export type RuleError = 'invalid' | 'conflict' | 'unavailable'

export function readElectionRules(form: FormData) {
  const threshold = form.get('quorum')
  const quorum = threshold === '' ? null : Number(threshold)
  if (
    typeof threshold !== 'string' ||
    (threshold !== '' && !/^(?:[1-9][0-9]?|100)$/.test(threshold))
  )
    return null
  const tie = form.get('tie')
  if (tie !== 'runoff' && tie !== 'shared' && tie !== 'documented') return null
  const procedure = form.get('instructions')
  const instructions = typeof procedure === 'string' ? procedure.trim() : ''
  if (tie === 'documented' && (!instructions || instructions.length > 2000)) return null
  const blank = form.get('blank') === 'on'
  return {
    quorum_percent: quorum,
    allow_blank_ballot: blank,
    blank_counts_toward_quorum: blank && quorum !== null && form.get('blankCounts') === 'on',
    tie_policy: tie,
    tie_instructions: tie === 'documented' ? instructions : null,
  } as const
}

export function minimumForQuorum(eligible: number, percent: number) {
  return Math.ceil((eligible * percent) / 100)
}

export function quorumFromVerifiedTally(
  tally: { eligible: number; submitted: number; wholeBlank: number | null },
  rules: {
    quorum_percent: number | null
    allow_blank_ballot: boolean
    blank_counts_toward_quorum: boolean
  },
) {
  const { eligible, submitted, wholeBlank } = tally
  const { quorum_percent: percent, allow_blank_ballot, blank_counts_toward_quorum } = rules
  if (percent === null) return { status: 'not_required' } as const
  if (
    !Number.isSafeInteger(eligible) ||
    eligible < 1 ||
    !Number.isSafeInteger(submitted) ||
    submitted < 0 ||
    submitted > eligible ||
    !Number.isInteger(percent) ||
    percent < 1 ||
    percent > 100 ||
    (wholeBlank !== null &&
      (!Number.isSafeInteger(wholeBlank) ||
        wholeBlank < 0 ||
        wholeBlank > submitted ||
        (!allow_blank_ballot && wholeBlank !== 0)))
  ) {
    return { status: 'invalid_tally' } as const
  }

  const minimum = minimumForQuorum(eligible, percent)
  const excludesBlank = allow_blank_ballot && !blank_counts_toward_quorum
  if (excludesBlank && wholeBlank === null) {
    return { status: 'indeterminate', minimum } as const
  }

  const participants = submitted - (excludesBlank ? (wholeBlank ?? 0) : 0)
  return { status: participants >= minimum ? 'met' : 'not_met', minimum, participants } as const
}

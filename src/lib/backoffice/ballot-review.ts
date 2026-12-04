export type PreviewContest = {
  id: string
  title: string
  description: string
  kind: 'office' | 'question'
  seats: number | null
  max_selections: number
  election_choices: { id: string; title: string; description: string }[]
}

type ContestIssue = 'missingChoices' | 'selectionsExceedChoices' | 'seatsExceedChoices'

export function reviewContest(contest: PreviewContest): ContestIssue[] {
  const count = contest.election_choices.length
  const issues: ContestIssue[] = []
  if (count < 2) issues.push('missingChoices')
  if (count > 0 && contest.max_selections > count) issues.push('selectionsExceedChoices')
  if (contest.seats !== null && contest.seats > count) issues.push('seatsExceedChoices')
  return issues
}

export function togglePreviewChoice(selected: string[], id: string, limit: number) {
  if (selected.includes(id)) return selected.filter((choice) => choice !== id)
  if (limit === 1) return [id]
  return selected.length < limit ? [...selected, id] : selected
}

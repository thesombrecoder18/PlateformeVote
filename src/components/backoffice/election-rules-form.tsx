'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { minimumForQuorum, type RuleError } from '@/lib/backoffice/election-rules'
import type { Database } from '@/types/database'

type RuleValues = Pick<
  Database['public']['Tables']['elections']['Row'],
  | 'quorum_percent'
  | 'allow_blank_ballot'
  | 'blank_counts_toward_quorum'
  | 'tie_policy'
  | 'tie_instructions'
>

export type RuleLabels = Record<
  | 'quorum'
  | 'quorumHelp'
  | 'quorumEstimate'
  | 'blank'
  | 'blankCounts'
  | 'tie'
  | 'choose'
  | 'runoff'
  | 'shared'
  | 'documented'
  | 'instructions'
  | 'submit'
  | 'saving'
  | RuleError,
  string
>

export function ElectionRulesForm({
  values,
  eligible,
  action,
  labels,
}: {
  values: RuleValues
  eligible: number | null
  action: (error: RuleError | null, form: FormData) => Promise<RuleError | null>
  labels: RuleLabels
}) {
  const [error, submit, pending] = useActionState(action, null)
  const [quorum, setQuorum] = useState(String(values.quorum_percent ?? ''))
  const [blank, setBlank] = useState(values.allow_blank_ballot)
  const [blankCounts, setBlankCounts] = useState(values.blank_counts_toward_quorum)
  const [tie, setTie] = useState<string>(values.tie_policy ?? '')
  const [instructions, setInstructions] = useState(values.tie_instructions ?? '')
  const threshold = Number(quorum)
  const estimate =
    eligible && Number.isInteger(threshold) && threshold >= 1 && threshold <= 100
      ? minimumForQuorum(eligible, threshold)
      : null

  return (
    <form action={submit} className="bo-contest-form">
      {error && <p role="alert">{labels[error]}</p>}
      <fieldset disabled={pending}>
        <label>
          {labels.quorum}
          <input
            name="quorum"
            type="number"
            min={1}
            max={100}
            value={quorum}
            aria-describedby="quorum-help"
            onChange={(event) => setQuorum(event.target.value)}
          />
        </label>
        <p id="quorum-help">{labels.quorumHelp}</p>
        {estimate !== null && eligible !== null && (
          <p role="status">
            {labels.quorumEstimate
              .replace('{minimum}', String(estimate))
              .replace('{eligible}', String(eligible))}
          </p>
        )}
        <label className="bo-check">
          <input
            name="blank"
            type="checkbox"
            checked={blank}
            onChange={(event) => setBlank(event.target.checked)}
          />
          {labels.blank}
        </label>
        {blank && threshold > 0 && (
          <label className="bo-check">
            <input
              name="blankCounts"
              type="checkbox"
              checked={blankCounts}
              onChange={(event) => setBlankCounts(event.target.checked)}
            />
            {labels.blankCounts}
          </label>
        )}
        <label>
          {labels.tie}
          <select name="tie" value={tie} required onChange={(event) => setTie(event.target.value)}>
            <option value="">{labels.choose}</option>
            <option value="runoff">{labels.runoff}</option>
            <option value="shared">{labels.shared}</option>
            <option value="documented">{labels.documented}</option>
          </select>
        </label>
        {tie === 'documented' && (
          <label>
            {labels.instructions}
            <textarea
              name="instructions"
              value={instructions}
              maxLength={2000}
              required
              rows={3}
              onChange={(event) => setInstructions(event.target.value)}
            />
          </label>
        )}
        <Button type="submit">{pending ? labels.saving : labels.submit}</Button>
      </fieldset>
    </form>
  )
}

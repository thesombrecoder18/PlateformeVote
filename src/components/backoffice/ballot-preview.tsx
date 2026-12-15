'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { togglePreviewChoice, type PreviewContest } from '@/lib/backoffice/ballot-review'
import {
  contestSimulation,
  emptySimulation,
  recordSimulatedBallot,
  simulationCsv,
  simulationQuorum,
  type SimulationRules,
} from '@/lib/backoffice/ballot-simulation'

export type SimulationLabels = Record<
  | 'heading'
  | 'intro'
  | 'eligible'
  | 'record'
  | 'recordBlank'
  | 'reset'
  | 'invalid'
  | 'submitted'
  | 'blank'
  | 'quorumMet'
  | 'quorumNotMet'
  | 'noQuorum'
  | 'download'
  | 'votes'
  | 'tie'
  | 'runoff'
  | 'shared'
  | 'documented'
  | 'unspecified',
  string
>

export function BallotPreview({
  contests,
  headings,
  reset,
  rules,
  simulationLabels,
}: {
  contests: PreviewContest[]
  headings: Record<string, string>
  reset: string
  rules?: SimulationRules | null
  simulationLabels: SimulationLabels
}) {
  const [selection, setSelection] = useState<Record<string, string[]>>({})
  const [eligible, setEligible] = useState('10')
  const [simulation, setSimulation] = useState(emptySimulation)
  const [simulationError, setSimulationError] = useState(false)
  const size = Number(eligible)
  const validCount = Number.isInteger(size) && size >= 1 && size <= 1000
  const quorum = rules && validCount ? simulationQuorum(simulation, size, rules) : null

  function record(blank: boolean) {
    if (!rules) return
    const next = recordSimulatedBallot(simulation, contests, blank ? null : selection, size, rules)
    setSimulationError(!next)
    if (next) {
      setSimulation(next)
      setSelection({})
    }
  }

  function downloadSimulation() {
    if (!rules || simulation.submitted === 0) return
    const url = URL.createObjectURL(
      new Blob([simulationCsv(contests, simulation, size, rules)], {
        type: 'text/csv;charset=utf-8',
      }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'plateformevote-simulation.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <>
      {contests.map((contest) => {
        const selected = selection[contest.id] ?? []
        return (
          <fieldset className="bo-preview-contest" key={contest.id}>
            <legend>{contest.title}</legend>
            {contest.description && <p>{contest.description}</p>}
            <p>{headings[contest.id]}</p>
            {contest.election_choices.map((choice) => (
              <label className="bo-preview-choice" key={choice.id}>
                <input
                  type={contest.max_selections === 1 ? 'radio' : 'checkbox'}
                  name={`preview-${contest.id}`}
                  checked={selected.includes(choice.id)}
                  disabled={
                    contest.max_selections > 1 &&
                    selected.length >= contest.max_selections &&
                    !selected.includes(choice.id)
                  }
                  onChange={() =>
                    setSelection((previous) => ({
                      ...previous,
                      [contest.id]: togglePreviewChoice(
                        previous[contest.id] ?? [],
                        choice.id,
                        contest.max_selections,
                      ),
                    }))
                  }
                />
                <span>
                  <strong>{choice.title}</strong>
                  {choice.description && <small>{choice.description}</small>}
                </span>
              </label>
            ))}
          </fieldset>
        )
      })}
      <button
        className="bo-text"
        type="button"
        onClick={() => {
          setSelection({})
          setSimulationError(false)
        }}
      >
        {reset}
      </button>
      {rules && (
        <section className="bo-simulation" aria-labelledby="simulation-heading">
          <h3 id="simulation-heading">{simulationLabels.heading}</h3>
          <p>{simulationLabels.intro}</p>
          <label>
            {simulationLabels.eligible}
            <input
              type="number"
              value={eligible}
              min={1}
              max={1000}
              disabled={simulation.submitted > 0}
              onChange={(event) => {
                setEligible(event.target.value)
                setSimulationError(false)
              }}
            />
          </label>
          <div className="bo-message-actions">
            <Button
              onClick={() => record(false)}
              disabled={!validCount || simulation.submitted >= size}
            >
              {simulationLabels.record}
            </Button>
            {rules.allow_blank_ballot && (
              <Button
                variant="secondary"
                onClick={() => record(true)}
                disabled={!validCount || simulation.submitted >= size}
              >
                {simulationLabels.recordBlank}
              </Button>
            )}
            <button
              className="bo-text"
              type="button"
              onClick={() => {
                setSimulation(emptySimulation)
                setSelection({})
                setSimulationError(false)
              }}
            >
              {simulationLabels.reset}
            </button>
          </div>
          {simulationError && <p role="alert">{simulationLabels.invalid}</p>}
          {simulation.submitted > 0 && (
            <>
              <Button variant="secondary" onClick={downloadSimulation}>
                {simulationLabels.download}
              </Button>
              <p role="status">
                {simulationLabels.submitted.replace('{count}', String(simulation.submitted))}{' '}
                {simulationLabels.blank.replace('{count}', String(simulation.blank))}
              </p>
              <p>
                {quorum
                  ? simulationLabels[quorum.met ? 'quorumMet' : 'quorumNotMet']
                      .replace('{participants}', String(quorum.participants))
                      .replace('{minimum}', String(quorum.minimum))
                  : simulationLabels.noQuorum}
              </p>
              {contests.map((contest) => {
                const result = contestSimulation(contest, simulation.totals)
                return (
                  <section key={contest.id} aria-label={contest.title}>
                    <h4>{contest.title}</h4>
                    <ul>
                      {result.choices.map(({ id, title, votes }) => (
                        <li key={id}>
                          {title} · {simulationLabels.votes.replace('{count}', String(votes))}
                        </li>
                      ))}
                    </ul>
                    {result.tied && (
                      <p>
                        {simulationLabels.tie} {simulationLabels[rules.tie_policy ?? 'unspecified']}
                      </p>
                    )}
                  </section>
                )
              })}
            </>
          )}
        </section>
      )}
    </>
  )
}

'use client'

import { useState } from 'react'
import { togglePreviewChoice, type PreviewContest } from '@/lib/backoffice/ballot-review'

export function BallotPreview({
  contests,
  headings,
  reset,
}: {
  contests: PreviewContest[]
  headings: Record<string, string>
  reset: string
}) {
  const [selection, setSelection] = useState<Record<string, string[]>>({})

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
      <button className="bo-text" type="button" onClick={() => setSelection({})}>
        {reset}
      </button>
    </>
  )
}

'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Contest, ContestError } from '@/lib/backoffice/contest'

export type ContestLabels = Record<
  | 'kind'
  | 'office'
  | 'question'
  | 'title'
  | 'description'
  | 'position'
  | 'seats'
  | 'selections'
  | 'save'
  | 'add'
  | 'remove'
  | 'removeConfirmation'
  | 'saving'
  | ContestError,
  string
>

export function ContestForm({
  contest,
  position,
  action,
  labels,
}: {
  contest?: Contest
  position: number
  action: (previous: ContestError | null, form: FormData) => Promise<ContestError | null>
  labels: ContestLabels
}) {
  const [error, submit, pending] = useActionState(action, null)
  const [kind, setKind] = useState(contest?.kind ?? 'office')
  const [title, setTitle] = useState(contest?.title ?? '')
  const [description, setDescription] = useState(contest?.description ?? '')
  const [order, setOrder] = useState(String(contest?.position ?? position))
  const [seats, setSeats] = useState(String(contest?.seats ?? 1))
  const [selections, setSelections] = useState(String(contest?.max_selections ?? 1))

  return (
    <form action={submit} className="bo-contest-form">
      {error && <p role="alert">{labels[error]}</p>}
      <fieldset disabled={pending}>
        <label>
          {labels.kind}
          <select
            name="kind"
            value={kind}
            onChange={(event) => setKind(event.target.value === 'office' ? 'office' : 'question')}
          >
            <option value="office">{labels.office}</option>
            <option value="question">{labels.question}</option>
          </select>
        </label>
        <label>
          {labels.title}
          <input
            name="title"
            required
            maxLength={160}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label>
          {labels.description}
          <textarea
            name="description"
            maxLength={2000}
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <div className="bo-contest-numbers">
          <label>
            {labels.position}
            <input
              name="position"
              type="number"
              required
              min={1}
              max={100}
              value={order}
              onChange={(event) => setOrder(event.target.value)}
            />
          </label>
          {kind === 'office' && (
            <label>
              {labels.seats}
              <input
                name="seats"
                type="number"
                required
                min={1}
                max={100}
                value={seats}
                onChange={(event) => setSeats(event.target.value)}
              />
            </label>
          )}
          <label>
            {labels.selections}
            <input
              name="max_selections"
              type="number"
              required
              min={1}
              max={100}
              value={selections}
              onChange={(event) => setSelections(event.target.value)}
            />
          </label>
        </div>
        <Button type="submit">
          {pending ? labels.saving : contest ? labels.save : labels.add}
        </Button>
        {contest && (
          <button
            className="bo-text"
            type="submit"
            name="operation"
            value="remove"
            formNoValidate
            onClick={(event) => {
              if (!window.confirm(labels.removeConfirmation)) event.preventDefault()
            }}
          >
            {labels.remove}
          </button>
        )}
      </fieldset>
    </form>
  )
}

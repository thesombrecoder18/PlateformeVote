'use client'

import { useActionState, useState } from 'react'
import type { ChoiceError } from '@/lib/backoffice/actions'
import type { Database } from '@/types/database'
import { Button } from '@/components/ui/button'

export type Choice = Database['public']['Tables']['election_choices']['Row']
export type ChoiceLabels = Record<
  | 'title'
  | 'description'
  | 'position'
  | 'add'
  | 'save'
  | 'saving'
  | 'remove'
  | 'confirm'
  | ChoiceError,
  string
>

export function ChoiceForm({
  choice,
  position,
  action,
  labels,
}: {
  choice?: Choice
  position: number
  action: (previous: ChoiceError | null, data: FormData) => Promise<ChoiceError | null>
  labels: ChoiceLabels
}) {
  const [error, submit, pending] = useActionState(action, null)
  const [title, setTitle] = useState(choice?.title ?? '')
  const [description, setDescription] = useState(choice?.description ?? '')
  const [order, setOrder] = useState(String(position))

  return (
    <form action={submit} className="bo-contest-form">
      {error && <p role="alert">{labels[error]}</p>}
      <fieldset disabled={pending}>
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
        <Button type="submit">{pending ? labels.saving : choice ? labels.save : labels.add}</Button>
        {choice && (
          <button
            className="bo-text"
            type="submit"
            name="operation"
            value="remove"
            formNoValidate
            onClick={(event) => {
              if (!window.confirm(labels.confirm)) event.preventDefault()
            }}
          >
            {labels.remove}
          </button>
        )}
      </fieldset>
    </form>
  )
}

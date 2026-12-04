'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { VoterImportResult } from '@/lib/backoffice/actions'
import { parseVoterImport } from '@/lib/backoffice/voter-import'

type ImportLabels = Record<
  | 'addresses'
  | 'file'
  | 'help'
  | 'preview'
  | 'submit'
  | 'saving'
  | 'empty'
  | 'invalid'
  | 'limit'
  | 'unavailable'
  | 'validCount'
  | 'duplicateCount'
  | 'invalidLines'
  | 'added'
  | 'skipped',
  string
>

export function VoterImportForm({
  action,
  labels,
}: {
  action: (previous: VoterImportResult | null, form: FormData) => Promise<VoterImportResult>
  labels: ImportLabels
}) {
  const [result, submit, pending] = useActionState(action, null)
  const [addresses, setAddresses] = useState('')
  const [reviewed, setReviewed] = useState(false)
  const [fileIssue, setFileIssue] = useState<'limit' | 'invalid' | null>(null)
  const preview = reviewed ? parseVoterImport(addresses) : null

  return (
    <form action={submit} className="bo-contest-form">
      <fieldset disabled={pending}>
        <label>
          {labels.addresses}
          <textarea
            name="addresses"
            rows={6}
            maxLength={66000}
            value={addresses}
            aria-describedby="voter-import-help"
            spellCheck={false}
            onChange={(event) => {
              setAddresses(event.target.value)
              setReviewed(false)
            }}
          />
        </label>
        <p id="voter-import-help">{labels.help}</p>
        <label>
          {labels.file}
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (event) => {
              const input = event.currentTarget
              const file = input.files?.[0]
              input.value = ''
              if (!file) return
              setReviewed(false)
              if (file.size > 66000) {
                setFileIssue('limit')
                return
              }
              try {
                setAddresses(await file.text())
                setFileIssue(null)
              } catch {
                setFileIssue('invalid')
              }
            }}
          />
        </label>
        {fileIssue && <p role="alert">{labels[fileIssue]}</p>}
        <Button type="button" onClick={() => setReviewed(true)}>
          {labels.preview}
        </Button>
        {preview && (
          <div role="status">
            {preview.error ? (
              <>
                {labels[preview.error]}{' '}
                {preview.invalid &&
                  labels.invalidLines.replace('{lines}', preview.invalid.join(', '))}
              </>
            ) : (
              <>
                <p>{labels.validCount.replace('{count}', String(preview.emails.length))}</p>
                {preview.duplicates > 0 && (
                  <p>{labels.duplicateCount.replace('{count}', String(preview.duplicates))}</p>
                )}
              </>
            )}
          </div>
        )}
        {preview?.emails && (
          <Button type="submit">{pending ? labels.saving : labels.submit}</Button>
        )}
      </fieldset>
      {result &&
        ('error' in result ? (
          <p role="alert">{labels[result.error]}</p>
        ) : (
          <p role="status">
            {labels.added.replace('{count}', String(result.added))}{' '}
            {labels.skipped.replace('{count}', String(result.skipped))}
          </p>
        ))}
    </form>
  )
}

export function VoterEligibilityForm({
  action,
  label,
  conflict,
  unavailable,
}: {
  action: () => Promise<'conflict' | 'unavailable' | null>
  label: string
  conflict: string
  unavailable: string
}) {
  const [issue, submit, pending] = useActionState(action, null)
  return (
    <form action={submit}>
      <button className="bo-text" disabled={pending} type="submit">
        {label}
      </button>
      {issue && <p role="alert">{issue === 'conflict' ? conflict : unavailable}</p>}
    </form>
  )
}

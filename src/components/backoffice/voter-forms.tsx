'use client'

import { useActionState, useState } from 'react'
import Link from 'next/link'
import type { Route } from 'next'
import { Button } from '@/components/ui/button'
import type {
  VoterAddressResult,
  VoterImportResult,
  VoterSearchResult,
} from '@/lib/backoffice/actions'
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
  | 'fileLimit'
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
  const [readingFile, setReadingFile] = useState(false)
  const [fileIssue, setFileIssue] = useState<'fileLimit' | 'invalid' | null>(null)
  const preview = reviewed && !fileIssue && !readingFile ? parseVoterImport(addresses) : null

  return (
    <form action={submit} className="bo-contest-form">
      <fieldset disabled={pending || readingFile}>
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
              setFileIssue(null)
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
                setFileIssue('fileLimit')
                return
              }
              setReadingFile(true)
              try {
                setAddresses(await file.text())
                setFileIssue(null)
              } catch {
                setFileIssue('invalid')
              } finally {
                setReadingFile(false)
              }
            }}
          />
        </label>
        {fileIssue && <p role="alert">{labels[fileIssue]}</p>}
        <Button type="button" disabled={fileIssue !== null} onClick={() => setReviewed(true)}>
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

export function VoterSearchForm({
  action,
  path,
  labels,
}: {
  action: (previous: VoterSearchResult | null, form: FormData) => Promise<VoterSearchResult>
  path: Route
  labels: Record<
    'query' | 'submit' | 'pending' | 'none' | 'eligible' | 'ineligible' | 'invalid' | 'unavailable',
    string
  >
}) {
  const [result, submit, pending] = useActionState(action, null)
  const [query, setQuery] = useState('')
  return (
    <form action={submit} className="bo-contest-form">
      <fieldset disabled={pending}>
        <label>
          {labels.query}
          <input
            type="search"
            name="query"
            minLength={2}
            maxLength={254}
            required
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <Button variant="secondary" type="submit">
          {pending ? labels.pending : labels.submit}
        </Button>
      </fieldset>
      {result &&
        ('error' in result ? (
          <p role="alert">{labels[result.error]}</p>
        ) : result.rows.length === 0 ? (
          <p role="status">{labels.none}</p>
        ) : (
          <ul className="bo-rows">
            {result.rows.map((row) => (
              <li key={row.id}>
                <Link href={`${path}?liste=${row.page}#voter-${row.id}` as Route}>{row.email}</Link>
                <span>{labels[row.eligible ? 'eligible' : 'ineligible']}</span>
              </li>
            ))}
          </ul>
        ))}
    </form>
  )
}

export function VoterAddressForm({
  action,
  email,
  labels,
}: {
  action: (previous: VoterAddressResult | null, form: FormData) => Promise<VoterAddressResult>
  email: string
  labels: Record<'heading' | 'email' | 'submit' | 'pending' | VoterAddressResult, string>
}) {
  const [value, setValue] = useState(email)
  const [result, submit, pending] = useActionState(action, null)
  return (
    <details>
      <summary>{labels.heading}</summary>
      <form action={submit} className="bo-contest-form">
        <fieldset disabled={pending}>
          <label>
            {labels.email}
            <input
              type="email"
              name="email"
              maxLength={254}
              required
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
          <Button variant="secondary" type="submit">
            {pending ? labels.pending : labels.submit}
          </Button>
        </fieldset>
        {result && <p role={result === 'saved' ? 'status' : 'alert'}>{labels[result]}</p>}
      </form>
    </details>
  )
}

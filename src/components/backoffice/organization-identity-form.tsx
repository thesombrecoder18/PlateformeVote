'use client'

import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { OrganizationLogo } from './organization-logo'
import { accentText, safeAccent, type IdentityIssue } from '@/lib/backoffice/organization-identity'

type Result = IdentityIssue | 'saved' | null
export type IdentityLabels = Record<
  'name' | 'accent' | 'supportEmail' | 'save' | 'saving' | Exclude<Result, null>,
  string
>

export function OrganizationIdentityForm({
  action,
  values,
  officialName,
  labels,
  inheritedAccent,
  inheritedSupport,
  logo,
}: {
  action: (previous: Result, form: FormData) => Promise<Exclude<Result, null>>
  values: { display_name: string | null; accent_color: string | null; support_email: string | null }
  officialName: string
  labels: IdentityLabels
  inheritedAccent?: string
  inheritedSupport?: string | null
  logo?: { source?: string; label: string; help: string; remove: string }
}) {
  const [result, submit, pending] = useActionState(action, null)
  const [name, setName] = useState(values.display_name ?? '')
  const [color, setColor] = useState(values.accent_color ?? '')
  const [email, setEmail] = useState(values.support_email ?? '')
  const previewColor = safeAccent(color.trim().toLowerCase() || inheritedAccent)

  return (
    <form className="bo-contest-form" action={submit}>
      <fieldset disabled={pending}>
        <label>
          {labels.name}
          <input
            name="displayName"
            maxLength={120}
            value={name}
            placeholder={officialName}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          {labels.accent}
          <input
            name="accent"
            maxLength={7}
            pattern="#[0-9a-fA-F]{6}"
            value={color}
            placeholder={inheritedAccent ?? '#15392b'}
            onChange={(event) => setColor(event.target.value)}
          />
        </label>
        <label>
          {labels.supportEmail}
          <input
            name="supportEmail"
            type="email"
            maxLength={254}
            placeholder={inheritedSupport ?? undefined}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        {logo && (
          <>
            <label>
              {logo.label}
              <input
                type="file"
                name="logo"
                accept="image/png"
                aria-describedby="organization-logo-help"
              />
            </label>
            <p id="organization-logo-help">{logo.help}</p>
            {logo.source && (
              <label className="bo-check">
                <input type="checkbox" name="removeLogo" />
                {logo.remove}
              </label>
            )}
          </>
        )}
        <OrganizationLogo source={logo?.source} />
        <p
          className="bo-message-cta"
          style={{ background: previewColor, color: accentText(previewColor) }}
        >
          {name.trim() || officialName}
        </p>
        <Button type="submit">{pending ? labels.saving : labels.save}</Button>
      </fieldset>
      {result && <p role={result === 'saved' ? 'status' : 'alert'}>{labels[result]}</p>}
    </form>
  )
}

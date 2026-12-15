import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ElectionMessageForm } from '@/components/backoffice/election-message-form'
import messages from '@/lib/i18n/messages/fr.json'

it('only warns about leaving while the message has unsaved edits', async () => {
  const copy = messages.electionMessages
  render(
    <ElectionMessageForm
      action={async () => 'saved'}
      values={copy.invitation}
      defaults={copy.invitation}
      context={{ election: 'Scrutin fictif', organization: 'Organisation fictive' }}
      labels={{ ...copy, saving: messages.backoffice.saving, conflict: messages.backoffice.conflict }}
      callToAction={copy.invitation.action}
      accent="#225840"
      supportEmail={null}
    />,
  )
  const canLeave = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  const subject = screen.getByLabelText(copy.subject)

  expect(canLeave()).toBe(true)
  fireEvent.change(subject, { target: { value: 'Invitation personnalisée' } })
  expect(canLeave()).toBe(false)

  fireEvent.click(screen.getByRole('button', { name: copy.save }))
  await screen.findByText(copy.saved)
  expect(canLeave()).toBe(true)
  expect(subject).toHaveValue('Invitation personnalisée')
})

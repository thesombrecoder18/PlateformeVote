import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { VoterImportForm } from '@/components/backoffice/voter-forms'
import messages from '@/lib/i18n/messages/fr.json'

it('requires a new review after rejecting a file instead of importing the previous input', () => {
  const action = vi.fn(async () => ({ added: 1, skipped: 0 }))
  render(
    <VoterImportForm
      action={action}
      labels={{ ...messages.voters, saving: messages.backoffice.saving }}
    />,
  )
  const addresses = screen.getByRole('textbox', { name: 'Adresses e-mail' })
  const preview = screen.getByRole('button', { name: 'Vérifier la liste' })
  fireEvent.change(addresses, { target: { value: 'ancien@example.com' } })
  fireEvent.click(preview)
  expect(screen.getByRole('button', { name: 'Ajouter à la liste' })).toBeEnabled()

  const oversized = new File(['a'.repeat(66_001)], 'liste.csv', { type: 'text/csv' })
  fireEvent.change(screen.getByLabelText('Ouvrir un CSV'), { target: { files: [oversized] } })
  expect(screen.getByRole('alert')).toHaveTextContent('taille maximale de 66 Ko')
  expect(preview).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Ajouter à la liste' })).not.toBeInTheDocument()
  expect(action).not.toHaveBeenCalled()

  fireEvent.change(addresses, { target: { value: 'nouveau@example.com' } })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(preview).toBeEnabled()
  expect(screen.queryByRole('button', { name: 'Ajouter à la liste' })).not.toBeInTheDocument()
  fireEvent.click(preview)
  expect(screen.getByRole('button', { name: 'Ajouter à la liste' })).toBeEnabled()
})

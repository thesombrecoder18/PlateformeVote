import { expect, it } from 'vitest'
import { renderElectionMessage, validateElectionMessage } from '@/lib/backoffice/election-messages'

it('substitutes only recognized variables and treats replacements as literal text', () => {
  expect(
    renderElectionMessage('{{ organization }} / {{election}} / {{unknown}}', {
      organization: 'Association $&',
      election: 'Élection fictive',
    }),
  ).toBe('Association $& / Élection fictive / {{unknown}}')
})

it('rejects line breaks in the subject while allowing paragraphs in the body', () => {
  expect(validateElectionMessage('Objet\r\nSuite', 'Bonjour')).toBeNull()
  expect(validateElectionMessage(' Objet ', 'Bonjour\n\nMerci')).toEqual({
    subject: 'Objet',
    body: 'Bonjour\n\nMerci',
  })
})

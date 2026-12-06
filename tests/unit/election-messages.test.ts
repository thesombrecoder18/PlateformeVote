import { expect, it } from 'vitest'
import {
  buildElectionMessagePreview,
  renderElectionMessage,
  validateElectionMessage,
} from '@/lib/backoffice/election-messages'

it('exports a text message without recipients or injectable MIME headers', () => {
  const source = buildElectionMessagePreview(
    { subject: '{{election}}\r\nBcc: other@example.com', body: 'Bonjour {{organization}}\nMerci' },
    { election: 'Épreuve 🗳️'.repeat(10), organization: 'Équipe fictive' },
    'Aperçu uniquement',
  )
  const [headers, body] = source.split('\r\n\r\n')
  expect(headers).not.toMatch(/^(To|Bcc|Cc):/m)
  expect(headers.split('\r\n').every((line) => line.length < 79)).toBe(true)
  expect(Buffer.from(body, 'base64').toString('utf8')).toBe(
    'Aperçu uniquement\r\n\r\nBonjour Équipe fictive\r\nMerci',
  )
})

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

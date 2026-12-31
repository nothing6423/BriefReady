import { expect, test } from 'vitest'
import { analyse } from './engine'
import { changeRequest, readReply, scopeChanges } from './extras'

test('reads lettered and typed replies', () => {
  const qs = [{ id: 'x', text: '?', options: ['One', 'Two'] }, { id: 'y', text: '?', options: undefined }]
  expect(readReply('1b\n2) 15 March', qs).map(r => r.answer)).toEqual(['Two', '15 March'])
})
test('spots a new feature', () => {
  const a = analyse('Need a website with a contact form.')
  expect(scopeChanges(a, {}, 'Please also add online payment.').changes.some(c => c.kind === 'New')).toBe(true)
})
test('change request states the price', () => {
  expect(changeRequest([{ kind: 'New', now: 'Online payment', before: '' }], 1000)).toContain('₹1,000')
})

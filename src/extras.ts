// Helpers for after the first review. No network calls.
import { analyse, Analysis, Item } from './engine'
import { Answers, isSettled, openQuestions } from './brief'

export const gmailLink = (t: string, subject = 'Questions about your website') => `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(t)}`

export const confirmText = (brief: string) => `Hi! Please check this project brief before I start.\n\n${brief}\n\nReply "Yes, go ahead" to confirm, or tell me what to change.`

export function changeRequest(changes: Change[], cost: number) {
  const lines = changes.map(c => `- ${c.kind}: ${c.now.replace(' (unclear)', '')}${c.kind === 'New' ? '' : ` (earlier: ${c.before})`}`)
  const price = cost > 0 ? `The extra cost would be ₹${cost.toLocaleString('en-IN')}.` : 'I will confirm any extra cost before doing this work.'
  return `Hi! Your latest message changes what we had discussed:\n\n${lines.join('\n')}\n\n${price} The timeline may also change.\n\nShall I go ahead? Please reply "Yes, go ahead" or tell me what to change.`
}

export type Question = ReturnType<typeof openQuestions>[number]

/** Reads "1a, 2c" or "1) 15 March". Numbers follow the order of the questions sent. */
export function readReply(reply: string, qs: Question[]) {
  const found = new Map<string, { q: Question; answer: string }>()
  const set = (n: string, value: string) => {
    const q = qs[Number(n) - 1]
    if (!q) return
    const v = value.trim()
    const k = v.length === 1 && q.options ? v.toLowerCase().charCodeAt(0) - 97 : -1
    const answer = k >= 0 ? q.options![k] : v.length > 1 ? v.slice(0, 300) : ''
    if (answer) found.set(q.id, { q, answer })
  }
  for (const line of reply.split('\n')) {
    const l = line.trim()
    if (/^(?:\d\s*[).:-]?\s*[a-z](?:\s*[,;]\s*|\s+|$))+$/i.test(l))
      for (const m of l.matchAll(/(\d)\s*[).:-]?\s*([a-z])/gi)) set(m[1], m[2])
    else {
      const m = l.match(/^(\d)\s*[).:-]\s*(.+)$/)
      if (m) set(m[1], m[2])
    }
  }
  return [...found.values()]
}

const declined = (s = '') => /^(?:no\b|not (?:now|needed|required)|later\b|leave (?:it )?out|skip)/i.test(s)

export interface Change { kind: 'New' | 'Changed' | 'Contradicts'; now: string; before: string; unit?: 'page' | 'feature' }

/** What a later message adds to, changes in, or contradicts in the current review. */
export function scopeChanges(current: Analysis, answers: Answers, message: string) {
  const next = analyse(message)
  const changes: Change[] = []
  for (const i of next.items) {
    if (i.status === 'missing') continue
    const old = current.items.find(o => (i.id.startsWith('need-') ? o.label === i.label : o.id === i.id))
    const answer = old && answers[old.id]
    const now = `${i.excluded ? 'Not wanted: ' : ''}${i.label}${i.status === 'unclear' ? ' (unclear)' : ''}`
    const unit = i.excluded ? undefined : i.category === 'feature' && !i.id.startsWith('vague') ? 'feature' : i.id.startsWith('page-') && i.id !== 'page-count' ? 'page' : undefined
    if (!old || (old.status === 'missing' && !answer)) changes.push({ kind: 'New', now, before: 'Not in the brief', unit })
    else if (!!i.excluded !== (!!old.excluded || declined(answer)))
      changes.push({ kind: 'Contradicts', now, before: answer || `${old.excluded ? 'Not wanted: ' : ''}${old.label}` })
    else if (answer ? old.label !== i.label && !answer.includes(i.label) : old.label !== i.label)
      changes.push({ kind: 'Changed', now, before: answer || old.label })
  }
  return { changes, unread: next.leftovers.map(l => next.text.slice(l.span.start, l.span.end)) }
}

export const checklist = (brief: string) => brief.split('\n').filter(l => l.startsWith('[ ] ')).map(l => l.slice(4))

export const issueLink = (repo: string, check: string) =>
  `https://github.com/${repo}/issues/new?title=${encodeURIComponent(check.slice(0, 80))}&body=${encodeURIComponent(`Done when: ${check}`)}`

/** Counts only confirmed or answered pages and features. */
export function scopeSize(a: Analysis, answers: Answers) {
  const agreed = (i: Item) => isSettled(i, answers) && !i.excluded && !declined(answers[i.id])
  const value = (i: Item) => answers[i.id] || i.label
  const count = a.items.find(i => i.id === 'page-count' && agreed(i))
  let pages = count ? Number(value(count).match(/\d+/)?.[0] ?? 0) : a.items.filter(i => i.id.startsWith('page-') && i.id !== 'page-count' && agreed(i)).length
  const list = answers.pages
  if (!pages && list) pages = /one page/i.test(list) ? 1 : list.split(/,| and /).filter(s => s.trim()).length
  return { pages, features: a.items.filter(i => i.category === 'feature' && i.id !== 'features' && !i.id.startsWith('vague') && agreed(i)).length }
}

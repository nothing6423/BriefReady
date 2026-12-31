// Turns a review into the editable documents. Only confirmed or client-answered details are stated.
import { Analysis, Category, Item, quoteOf } from './engine'

export type Answers = Record<string, string>
export type Tags = Record<string, 'requirement' | 'ask' | 'ignore'>

const TBC = 'To be confirmed'
export const MAX_QUESTIONS = 5

const SECTIONS: [string, Category[]][] = [
  ['Project', ['project']],
  ['Pages', ['pages']],
  ['Features', ['feature']],
  ['Design', ['design']],
  ['Content and responsibilities', ['content']],
  ['Deadline', ['deadline']],
  ['Budget', ['budget']],
  ['Domain and hosting', ['hosting']],
  ['Definition of done', ['done']],
  ['Other questions', ['custom']],
]

export const isSettled = (i: Item, answers: Answers) => i.status === 'confirmed' || !!answers[i.id]?.trim()

const leftoverText = (a: Analysis, id: string) => {
  const l = a.leftovers.find(x => x.id === id)!
  return a.text.slice(l.span.start, l.span.end)
}

/** A client answer that says "no" or "later" removes the thing from this version. */
const declined = (answer: string) => /^(?:no\b|not (?:now|needed|required)|later\b|leave (?:it )?out|skip)/i.test(answer.trim())

export function doneWhen(a: Analysis, answers: Answers, tags: Tags): string[] {
  const checks: string[] = []
  for (const i of a.items) {
    if (!i.check || !isSettled(i, answers) || i.excluded || (answers[i.id] && declined(answers[i.id]))) continue
    checks.push(i.check.replace(/___/g, `[${TBC}]`))
  }
  for (const [id, tag] of Object.entries(tags))
    if (tag === 'requirement' && a.leftovers.some(l => l.id === id)) checks.push(`"${leftoverText(a, id)}" is delivered and approved by [${TBC}].`)
  return checks
}

export function buildBrief(a: Analysis, answers: Answers, tags: Tags): string {
  const out = ['PROJECT BRIEF (draft)', '']
  const excluded: string[] = []
  for (const [title, cats] of SECTIONS) {
    const lines: string[] = []
    let open = 0
    for (const i of a.items.filter(x => cats.includes(x.category))) {
      const answer = answers[i.id]?.trim()
      if (answer) {
        const label = i.status === 'missing' ? i.label : i.label.replace(/^"|"$/g, '')
        lines.push(`- ${label}: ${answer} (client's answer)`)
      } else if (i.status === 'confirmed') {
        if (i.excluded) excluded.push(`- ${i.label} (request says: "${quoteOf(a, i)[0]}")`)
        else lines.push(`- ${i.label}`)
      } else open++
    }
    if (open) lines.push(`- ${TBC} (${open} open ${open === 1 ? 'point' : 'points'})`)
    if (lines.length) out.push(title.toUpperCase(), ...lines, '')
  }
  const extra = Object.entries(tags).filter(([id, t]) => t === 'requirement' && a.leftovers.some(l => l.id === id))
  if (extra.length) out.push('OTHER REQUIREMENTS (added by you)', ...extra.map(([id]) => `- ${leftoverText(a, id)}`), '')
  if (excluded.length) out.push('NOT INCLUDED', ...excluded, '')
  const checks = doneWhen(a, answers, tags)
  out.push('DONE WHEN (draft checks to agree with the client)', ...(checks.length ? checks.map(c => `[ ] ${c}`) : [`[ ] ${TBC}`]))
  return out.join('\n')
}

export function openQuestions(a: Analysis, answers: Answers, tags: Tags): { id: string; text: string; options?: string[] }[] {
  const qs = a.items
    .filter(i => i.question && !isSettled(i, answers))
    .map(i => ({ id: i.id, text: i.question!, options: i.options, priority: i.priority }))
  for (const [id, tag] of Object.entries(tags))
    if (tag === 'ask' && a.leftovers.some(l => l.id === id)) qs.push({ id, text: `You wrote "${leftoverText(a, id)}". Can you explain what you need here?`, options: undefined, priority: 1.5 })
  return qs.sort((x, y) => x.priority - y.priority)
}

export function buildMessage(a: Analysis, answers: Answers, tags: Tags): string {
  const qs = openQuestions(a, answers, tags).slice(0, MAX_QUESTIONS)
  if (!qs.length) return 'Thank you. I have no open questions right now. Please review the brief and confirm it.'
  const body = qs.map((q, n) => {
    const opts = q.options?.length ? '\n' + [...q.options, 'Something else / not sure'].map((o, k) => `   ${String.fromCharCode(97 + k)}) ${o}`).join('\n') : ''
    return `${n + 1}. ${q.text}${opts}`
  })
  return ['Hi! Before I start, could you help me with these questions? A letter or one line is enough.', '', ...body, '', 'Thank you!'].join('\n')
}

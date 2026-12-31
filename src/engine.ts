// Deterministic rule engine. Nothing here calls a network or an AI model.
// Core promise: a point is "confirmed" only when the client's own words state it clearly.
import * as chrono from 'chrono-node'
import { Change, normalise } from './normalise'
import { FEATURES, HEDGE, PAGE_NAMES, STOPWORDS, VAGUE } from './lexicon'

export type Status = 'confirmed' | 'unclear' | 'missing'
export type Category = 'project' | 'pages' | 'feature' | 'design' | 'deadline' | 'budget' | 'content' | 'done' | 'hosting' | 'custom'

export interface Span { start: number; end: number }

export interface Item {
  id: string
  category: Category
  label: string
  status: Status
  /** Positions in the original request. Empty for missing items. */
  spans: Span[]
  reason: string
  excluded?: boolean
  question?: string
  options?: string[]
  priority: number
  check?: string
}

export interface Leftover { id: string; span: Span; words: string[] }
export interface Analysis { text: string; items: Item[]; leftovers: Leftover[]; changes: Change[] }

interface Segment extends Span { text: string; question: boolean; sentence: string }

const CLAUSE_BREAK = /\b(?:but|however|although|though|whereas)\b|,(?=\s*(?:and\s+)?(?:maybe|perhaps|possibly|no\b|not\b|without\b|also\b|plus\b|just\b|only\b|we\b|i\b|it\b|you\b|they\b|if\b|optionally\b))|\b(?=and (?:maybe|perhaps|possibly|also|we |i |you ))/gi

/** Split into clauses while keeping exact character positions. */
export function segment(text: string): Segment[] {
  const out: Segment[] = []
  // A full stop ends a sentence only when followed by space or the end, so "2.5" and "shop.com" survive.
  const sentence = /(?:(?![.!?](?:\s|$)|[\n;•])[\s\S])+[.!?]*/g
  let m: RegExpExecArray | null
  while ((m = sentence.exec(text))) {
    const raw = m[0]
    const question = /\?\s*$/.test(raw) && !/^\s*(?:hi[,! ]+|hello[,! ]+|hey[,! ]+)?(?:can|could|would|will) (?:you|u)\b|\bplease\b/i.test(raw)
    let from = 0
    const cuts: number[] = []
    for (const c of raw.matchAll(CLAUSE_BREAK)) cuts.push(c.index!)
    cuts.push(raw.length)
    for (const cut of cuts) {
      const piece = raw.slice(from, cut)
      const lead = piece.length - piece.replace(/^[\s,\-*]+/, '').length
      const body = piece.slice(lead).replace(/[\s,]+$/, '')
      if (body) out.push({ text: body, start: m.index + from + lead, end: m.index + from + lead + body.length, question, sentence: raw })
      from = cut
    }
  }
  return out
}

const NEGATOR = /\b(?:no(?! later| problem| worries| rush| doubt)|not(?! only| just)|without|don'?t (?:need|want|require|include|add)|do not (?:need|want|require|include|add)|doesn'?t need|does not need|exclude|excluding|skip|remove|avoid)\b/gi
const AFTER_NEGATION = /^(?:\s*(?:,|and|or)\s*(?:a |the )?[\w-]+(?: form| gallery| page)?)*\s+(?:(?:is|are)\s+)?(?:not (?:needed|required|require|necessary|wanted)|isn'?t (?:needed|required)|aren'?t (?:needed|required)|can be skipped|no need)\b/i
/** Any sign of refusal that the two patterns above did not resolve. */
const ANY_NEGATION = /\b(?:no|not|never|neither|nor|none|dont|don't|doesn't|won't|can't|cannot|isn't|aren't|stop|cancel\w*|drop(?:ped)?|remov\w+|without|avoid|exclude\w*|skip|nahi|nahin|mat)\b/i
const HARMLESS = /\b(?:don'?t (?:want (?:to )?)?(?:forget|miss)(?: (?:out )?on)?|not (?:only|just)|no (?:later than|problem|worries|rush|doubt))\b/gi
/** Conditions, deferrals and questions without a question mark. */
const DOUBT = /\b(?:if|unless|later|for now|we will think|will see|what about|how about|why don'?t|how much|is it possible|by phone)\b/i
/** The sentence is describing some other or earlier website. */
const ELSEWHERE = /\b(?:competitors?|their (?:web ?)?site|(?:old|current|existing|previous) (?:web ?)?site|currently|earlier|hate|dislike)\b/i
const ADJECTIVE = new RegExp(`\\b(?:${VAGUE.filter(v => v.topic === 'design').map(v => v.pattern).join('|')})\\b`, 'i')

/** Is the term at [from, to) inside a clause negated? "unclear" whenever the scope is not certain. */
function negation(clause: string, from: number, to: number): 'yes' | 'no' | 'unclear' {
  if (AFTER_NEGATION.test(clause.slice(to))) return 'yes'
  const clean = clause.replace(HARMLESS, m => ' '.repeat(m.length))
  let last: RegExpMatchArray | undefined
  for (const n of clean.slice(0, from).matchAll(NEGATOR)) last = n
  if (!last) return ANY_NEGATION.test(clean) ? 'unclear' : 'no'
  const between = clean.slice(last.index! + last[0].length, from).trim()
  const words = between ? between.split(/\s+/) : []
  // "not a fancy site" rejects the adjective, not the site.
  if (ADJECTIVE.test(between)) return 'no'
  if (/,|\band\b/i.test(between)) return 'unclear'
  if (words.length <= 3 || (/\b(?:or|nor)$/i.test(between) && words.length <= 6)) return 'yes'
  return 'unclear'
}

interface Hit { span: Span; seg: Segment; match: string; status: Status; excluded: boolean; reason: string }

/** `factual` is for statements such as "we don't have a logo", where the negation is the information. */
function find(segs: Segment[], source: string, factual = false): Hit[] {
  const re = new RegExp(`(?<![\\w-])(?:${source})(?![\\w-])`, 'gi')
  const hits: Hit[] = []
  for (const seg of segs) {
    for (const m of seg.text.matchAll(re)) {
      const from = m.index!
      const to = from + m[0].length
      const neg = factual ? 'no' : negation(seg.text, from, to)
      let status: Status = 'confirmed'
      let reason = 'Stated directly in the request.'
      if (HEDGE.test(seg.text)) { status = 'unclear'; reason = 'Tentative wording, so it is not agreed yet.' }
      else if (seg.question) { status = 'unclear'; reason = 'Asked as a question, not stated as a requirement.' }
      else if (!factual && ELSEWHERE.test(seg.sentence)) { status = 'unclear'; reason = 'Mentioned while describing another or earlier website.' }
      else if (!factual && DOUBT.test(seg.text)) { status = 'unclear'; reason = 'Conditional, deferred or asked, so it is not agreed yet.' }
      else if (neg === 'unclear') { status = 'unclear'; reason = 'A "no/not" nearby may or may not apply to this.' }
      else if (neg === 'yes') reason = 'The request says this is not wanted.'
      hits.push({ span: { start: seg.start + from, end: seg.start + to }, seg, match: m[0], status, excluded: neg === 'yes', reason })
    }
  }
  return hits
}

/** Merge every mention of one thing; disagreement between mentions is a conflict. */
function merge(hits: Hit[]): Pick<Item, 'status' | 'excluded' | 'reason' | 'spans'> {
  const spans = hits.map(h => h.span)
  if (hits.some(h => h.excluded) && hits.some(h => !h.excluded))
    return { status: 'unclear', excluded: false, reason: 'Conflict: one part asks for it and another rules it out.', spans }
  const best = hits.find(h => h.status === 'confirmed') ?? hits[0]
  return { status: best.status, excluded: best.excluded, reason: best.reason, spans }
}

const NUMBER_WORDS: Record<string, number> = { one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }
const listJoin = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`)

export function analyse(input: string): Analysis {
  // Line-ending and quote clean-up keeps the text the user sees and the positions in step.
  const original = input.replace(/\r\n/g, '\n')
  const { norm, changes, back } = normalise(original.replace(/[‘’]/g, "'").replace(/[“”]/g, '"'))
  const read = readEnglish(norm)
  for (const item of read.items) {
    item.spans = item.spans.map(sp => back(sp.start, sp.end))
    const touched = item.spans.map(sp => changes.filter(c => c.start < sp.end && sp.start < c.end))
    if (item.status === 'confirmed' && touched.length && touched.every(t => t.length)) {
      const c = touched[0][0]
      item.status = 'unclear'
      item.reason = c.kind === 'spelling' ? `Read "${c.was}" as "${c.now}". Please check.` : `Read from Hinglish ("${c.was}"). Please check.`
      item.question ??= `Just to check, you mean: ${item.excluded ? 'no ' : ''}${item.label.toLowerCase()}?`
      item.options ??= ['Yes', 'No']
    }
  }
  for (const l of read.leftovers) l.span = back(l.span.start, l.span.end)
  read.items.sort((a, b) => a.priority - b.priority)
  return { ...read, text: original, changes }
}

function readEnglish(input: string): Pick<Analysis, 'items' | 'leftovers'> {
  // Same-length replacements keep positions aligned. "Rs." must not end a sentence.
  const text = input.replace(/\brs\./gi, m => `${m.slice(0, 2)} `).replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  const segs = segment(text)
  const items: Item[] = []
  const used: Span[] = []
  const add = (item: Item) => { items.push(item); used.push(...item.spans) }
  const missing = (id: string, category: Category, label: string, question: string, priority: number, options?: string[]) =>
    add({ id, category, label, status: 'missing', spans: [], reason: 'Not stated in the request.', question, priority, options })

  // Project type and purpose
  const site = find(segs, 'websites?|web ?sites?|landing ?pages?|web ?pages?|portfolio(?: site)?|online (?:store|shop)|site')
  if (site.length) {
    const m = merge(site)
    if (m.excluded) Object.assign(m, { excluded: false, status: 'unclear', reason: 'The wording around this is negative. Confirm what is wanted.' })
    add({ id: 'project', category: 'project', label: 'A website', ...m, priority: 2, question: m.status === 'confirmed' ? undefined : 'Can you confirm that you want a website built?', check: 'The website is live at ___ and opens on phone and desktop.' })
  } else missing('project', 'project', 'Type of project', 'What exactly should be built: a website, a landing page or something else?', 1, ['A full website', 'A single landing page', 'An online store'])

  const purpose = find(segs, "for (?:my|our|a|an) (?:[\\w'&-]+ ){0,3}?(?:bakery|shop|store|business|company|restaurant|caf[eé]|club|school|college|clinic|salon|gym|studio|agency|ngo|startup|hotel|firm|brand|event|portfolio|academy|institute|boutique|service)")
  if (purpose.length) add({ id: 'purpose', category: 'project', label: `Purpose: ${purpose[0].match}`, ...merge(purpose), priority: 3 })
  else missing('purpose', 'project', 'Business and audience', 'What is the website for, and who will visit it?', 3)

  const app = find(segs, '(?:mobile |android |ios )app(?:lication)?s?|app(?!ointment)')
  if (app.length) add({ id: 'app', category: 'project', label: 'Mobile app mentioned', ...merge(app), status: 'unclear', reason: 'BriefReady is designed for websites. Check whether an app is really expected.', priority: 1, question: 'You mentioned an app. Do you need a phone app as well as a website?', options: ['Website only', 'Website and phone app'] })

  // Pages: count, named pages, or nothing
  const num = '(?:\\d{1,3}|one|single|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)'
  const counts = find(segs, `(?:${num}\\s*(?:to|-|or)\\s*)?${num}[- ]pages?(?:r)?`)
  if (counts.length) {
    const values = new Set(counts.flatMap(h => (h.match.toLowerCase().match(new RegExp(num, 'g')) ?? []).map(w => NUMBER_WORDS[w] ?? Number(w))))
    const limit = counts.some(h => /\b(?:no more than|at ?least|max(?:imum)?|min(?:imum)?|up ?to|around|about|approx\w*|more than|less than|now)\b/i.test(h.seg.text))
    const m = merge(counts)
    if (values.size > 1) add({ id: 'page-count', category: 'pages', label: 'Number of pages', ...m, excluded: false, status: 'unclear', reason: `A range or conflict: the request gives ${listJoin([...values].map(String))} pages.`, priority: 0, question: `How many pages do you need? Your message mentions ${listJoin([...values].map(String))}.`, options: [...values].map(v => `${v} pages`) })
    else {
      const status: Status = limit ? 'unclear' : m.status
      add({ id: 'page-count', category: 'pages', label: `${[...values][0]} page(s)`, ...m, status, reason: limit ? 'A limit, estimate or current count, not a final number.' : m.reason, priority: 2, question: status === 'confirmed' ? undefined : 'Exactly how many pages do you want?' })
    }
  }
  const names = PAGE_NAMES.join('|')
  const named: { name: string; hit: Hit }[] = []
  for (const h of find(segs, `(?:${names})(?=(?:\\s*(?:,|and|&|\\/)\\s*(?:(?:${names})))*\\s+pages?)|(?<=pages?\\s*(?::|-|for|like|such as|including)\\s*(?:(?:${names})\\s*(?:,|and|&|\\/)\\s*)*)(?:${names})`)) {
    const raw = h.match.toLowerCase().replace(' us', '')
    named.push({ name: raw[0].toUpperCase() + raw.slice(1), hit: h })
  }
  for (const name of [...new Set(named.map(n => n.name))])
    add({ id: `page-${name.toLowerCase()}`, category: 'pages', label: `${name} page`, ...merge(named.filter(n => n.name === name).map(n => n.hit)), priority: 2, question: `Should there be a ${name} page?`, check: `The ${name} page is published with content approved by ___.` })
  if (!counts.length && !named.length) missing('pages', 'pages', 'List of pages', 'Which pages do you need?', 2, ['One page only', 'Home, About, Contact', 'Home, About, Services or Products, Contact'])

  // Features
  let features = 0
  for (const f of FEATURES) {
    const hits = find(segs, f.pattern)
    if (!hits.length) continue
    features++
    const m = merge(hits)
    add({ id: f.id, category: 'feature', label: f.label, ...m, priority: m.reason.startsWith('Conflict') ? 0 : 2, question: m.status === 'unclear' ? `Do you want this included in the first version: ${f.label.toLowerCase()}?` : undefined, options: m.status === 'unclear' ? ['Yes, include it', 'No, leave it out', 'Later, after launch'] : undefined, check: f.check })
  }

  // Needs that no list covers, in the client's own words: "members can track workouts".
  const custom = find(segs, "(?:members|users|customers|visitors|students|patients|parents|clients|people|staff|buyers|guests) (?:can|should be able to|must be able to|will be able to|need to be able to) (?:(?!\\b(?:and|but)\\b)[^,.;!?\\n]){3,80}|(?:(?:a|an) (?:[a-z]+ ){0,2}|[a-z]+ )?(?:tracker|calculator|portal|quiz|leaderboard)(?![a-z])")
  for (const [n, h] of custom.entries()) {
    if (used.some(u => u.start < h.span.end && h.span.start < u.end)) continue
    features++
    const words = h.match.replace(/^(?:a|an) /i, '')
    const label = words[0].toUpperCase() + words.slice(1)
    add({ id: `need-${n}`, category: 'feature', label, ...merge([h]), priority: 2, question: h.status === 'unclear' ? `Do you want this included: ${words}?` : undefined, check: `It is shown working: "${words}". Approved by ___.` })
  }
  if (!features) missing('features', 'feature', 'What visitors should be able to do', 'What should visitors be able to do on the website?', 2, ['Read information and contact you', 'Book or order something', 'Buy and pay online'])

  // Vague words
  let designVague = false
  let urgent: Item | undefined
  for (const v of VAGUE) {
    const hits = find(segs, v.pattern).filter(h => !h.excluded)
    if (!hits.length) continue
    const word = hits[0].match.toLowerCase()
    const item: Item = {
      id: `vague-${v.id}`, category: v.topic === 'features' ? 'feature' : v.topic, label: `"${word}"`, status: 'unclear', spans: hits.map(h => h.span),
      reason: v.topic === 'deadline' ? 'Shows urgency but gives no date.' : 'Can mean different things to different people.',
      question: v.topic === 'deadline' ? `You said "${word}". By which date do you need it?` : v.topic === 'pages' ? `You said "${word}". How many is that?` : `When you say "${word}", what do you have in mind?`,
      options: v.options, priority: v.topic === 'deadline' ? 1 : 3,
    }
    if (v.topic === 'design') designVague = true
    if (v.topic === 'deadline') urgent = item
    add(item)
  }

  // Concrete design direction
  const colour = '(?:red|blue|green|yellow|black|white|pink|purple|orange|brown|grey|gray|gold|golden|silver|maroon|navy|teal|beige|cream)'
  const colours = find(segs, `${colour}(?:\\s*(?:,|and|&|\\/)\\s*${colour})*(?:\\s+(?:colou?rs?|theme|scheme|shades?))|(?:colou?rs?|theme)\\s*(?:should be|is|are|:|in|of)?\\s*${colour}(?:\\s*(?:,|and|&)\\s*${colour})*`)
  if (colours.length) add({ id: 'colours', category: 'design', label: `Colours: ${colours.map(c => c.match.replace(/^(?:colou?rs?|theme)\s*(?:should be|is|are|:|in|of)?\s*|\s+(?:colou?rs?|theme|scheme|shades?)$/gi, '')).join('; ')}`, ...merge(colours), priority: 3 })
  const reference = find(segs, '(?:(?:similar to|same as|just like|inspired by)\\s+|like (?=(?:www\\.|https?:|[\\w-]+\\.(?:com|in|org|net))))(?:https?:\\/\\/)?[\\w.-]+(?:\\.[a-z]{2,})?(?:\\/\\S*)?')
  if (reference.length) add({ id: 'reference', category: 'design', label: `Design reference: ${reference[0].match}`, ...merge(reference), priority: 3 })
  if (!designVague && !colours.length && !reference.length) missing('design', 'design', 'Design direction', 'Do you have colours, a logo or a website you like that we should follow?', 4)

  // Deadline
  let dates = 0
  const found: { value: string; span: Span; ok: boolean; why: string }[] = []
  for (const seg of segs) {
    const taken: Span[] = []
    for (const m of seg.text.matchAll(/\b\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\b/g)) {
      const span = { start: seg.start + m.index!, end: seg.start + m.index! + m[0].length }
      taken.push(span)
      // "24/7", version numbers and house numbers are not dates.
      const dateLike = !/^24[/x]7$/.test(m[0]) && (/\d+\D\d+\D\d+/.test(m[0]) || /\b(?:by|before|deadline|due|launch|live|deliver|date|on)\b/i.test(seg.text))
      if (!dateLike) continue
      found.push({ value: m[0], span, ok: false, why: 'Numeric date: it could be day/month or month/day.' })
    }
    for (const r of chrono.en.GB.parse(seg.text)) {
      const span = { start: seg.start + r.index, end: seg.start + r.index + r.text.length }
      if (taken.some(t => t.start < span.end && span.start < t.end)) continue
      if (!/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|week|month|days?\b|year|fortnight|\d(?:st|nd|rd|th)\b/i.test(r.text)) continue
      if (/^(?:now|today|the (?:morning|evening|night)|morning|evening|night|noon|\d{1,2}\s*(?:am|pm)|\d{1,2}(?::\d\d)?\s*(?:-|to)\s*\d{1,2}(?::\d\d)?(?:\s*(?:am|pm))?)$/i.test(r.text)) continue
      // Only a written month and day counts; "next week" is computed from today, not stated by the client.
      const exact = r.start.isCertain('day') && r.start.isCertain('month') && /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/i.test(r.text) && /\d|first|second|third|th\b/i.test(r.text)
      const cue = /\b(?:by|before|deadline|due|launch|go(?:es)? live|live|deliver|finish|complete|ready)\b/i.test(seg.text) && !/\b(?:wedding|event|anniversary|opening|opened|started|since|after)\b/i.test(seg.text)
      const hedged = HEDGE.test(seg.text) || seg.question || DOUBT.test(seg.text) || ANY_NEGATION.test(seg.text.replace(HARMLESS, '')) || /\b(?:around|about|approximately|roughly|or so|end of|mid)\b/i.test(seg.text)
      found.push({ value: r.text.toLowerCase(), span, ok: exact && cue && !hedged, why: !exact ? 'Relative or partial date: confirm the calendar date.' : !cue ? 'A date is mentioned, but not clearly as the deadline.' : 'The wording makes this date approximate or tentative.' })
    }
  }
  if (found.length) {
    dates = found.length
    const values = [...new Set(found.map(f => text.slice(f.span.start, f.span.end).replace(/^(?:by|on|before)\s+/i, '')))]
    const conflict = values.length > 1
    const ok = !conflict && found.some(f => f.ok)
    add({ id: 'deadline', category: 'deadline', label: `Deadline: ${values.join(' / ')}`, status: ok ? 'confirmed' : 'unclear', spans: found.map(f => f.span), reason: conflict ? 'Conflict: more than one date is mentioned.' : ok ? 'A calendar date is stated.' : found[0].why, priority: conflict ? 0 : 1, question: ok ? undefined : `What is the final date for delivery? Your message says ${listJoin(values.map(v => `"${v}"`))}.` })
    if (urgent && ok) items.splice(items.indexOf(urgent), 1)
  }
  if (!dates && !urgent) missing('deadline', 'deadline', 'Deadline', 'By which date do you need the website?', 1)

  // Budget
  const amt = '\\d[\\d,]*(?:\\.\\d+)?'
  const unit = '(?:k|lakhs?|lacs?|thousand|crores?|rupees|dollars|inr|rs)(?![a-z])'
  const cur = '(?:₹|rs|inr|\\$|usd|£|€)\\s*'
  const to = '\\s*(?:to|-)\\s*'
  const money = `(?:${cur}${amt}(?:\\s?${unit})?(?:${to}(?:${cur})?${amt}(?:\\s?${unit})?)?|${amt}(?:\\s?${unit})?${to}(?:${cur})?${amt}\\s?${unit}|${amt}\\s?${unit})`
  const lead = 'budget\\s*(?:is|of|:|-|=)?\\s*(?:around|about|under|below|max(?:imum)?|up ?to)?\\s*'
  const budget = find(segs, `(?:${lead})?${money}|${lead}${amt}(?:${to}${amt})?`)
  if (budget.length) {
    const m = merge(budget)
    const amounts = new Set(budget.map(b => b.match.toLowerCase().replace(/budget|is|of|around|about|under|below|maximum|max|up ?to|only|rs|inr|₹|[\s,:=]/g, '')))
    const rough = budget.some(b => /\b(?:around|about|approx|roughly|flexible|between)\b|\d\s*(?:-|to)\s*(?:₹|rs|\$)?\s*\d/i.test(b.seg.text))
    const status: Status = amounts.size > 1 || rough ? 'unclear' : m.status
    add({ id: 'budget', category: 'budget', label: `Budget: ${budget.map(b => b.match.replace(/^budget\s*(?:is|of|:|-|=)?\s*/i, '')).join(' / ')}`, ...m, status, reason: amounts.size > 1 ? 'Conflict: more than one amount is mentioned.' : rough ? 'The amount is approximate or a range.' : m.reason, priority: amounts.size > 1 ? 0 : 4, question: status === 'confirmed' ? undefined : 'What is the maximum budget for this work?' })
  } else missing('budget', 'budget', 'Budget', 'Is there a budget we should plan within?', 6)

  // Content responsibility
  const stuff = '(?:text|content|copy|photos?|images?|pictures?|logo|videos?|details)'
  const content = find(segs, `(?:i|we)(?:'ll| will| can| shall)? (?:provide|send|give|share|supply|write)\\b[^,.]{0,40}?${stuff}(?:\\s*(?:,|and|&)\\s*(?:the )?${stuff})*|(?:you|u)(?:'ll| will| can| should| need to| have to)? (?:provide|write|create|make|design|take|arrange|source)\\b[^,.]{0,40}?${stuff}(?:\\s*(?:,|and|&)\\s*(?:the )?${stuff})*|(?:i|we) (?:already )?(?:have|don'?t have|do not have)\\b[^,.]{0,30}?${stuff}`, true)
  if (content.length) {
    const m = merge(content)
    add({ id: 'content', category: 'content', label: `Content: ${content.map(c => c.match).join('; ')}`, ...m, excluded: false, reason: m.status === 'unclear' && !m.reason.startsWith('Conflict') ? m.reason : 'Stated directly in the request.', status: m.reason.startsWith('Conflict') ? 'confirmed' : m.status, priority: 2, question: m.status === 'unclear' ? 'Who will provide the text, photos and logo?' : undefined })
    const all = content.map(c => c.match).join(' ').toLowerCase()
    const gaps = [!/text|content|copy|details/.test(all) && 'the text', !/photo|image|picture/.test(all) && 'photos', !/logo/.test(all) && 'the logo'].filter(Boolean) as string[]
    if (gaps.length) missing('content-rest', 'content', `Who provides ${listJoin(gaps)}`, `Who will provide ${listJoin(gaps)}?`, 2, ['I will provide it', 'Please create it for me', 'I do not have it yet'])
  } else missing('content', 'content', 'Who provides text, photos and logo', 'Who will provide the text, photos and logo?', 2, ['I will provide everything', 'Please create the content', 'I have some of it'])

  // Definition of done, hosting
  const done = find(segs, '(?:done|complete|finished|accepted|approved) (?:when|once|if)[^.]*|definition of done[^.]*')
  if (done.length) add({ id: 'done', category: 'done', label: 'Definition of done', ...merge(done), priority: 3 })
  else missing('done', 'done', 'Definition of done', 'How will we agree the work is finished, and who approves it?', 4, ['I approve each page, then it goes live', 'It is done when the listed checks pass', 'One final review with up to two rounds of changes'])
  const hosting = find(segs, '(?:web )?hosting|domain(?: name)?|www\\.[\\w-]+(?:\\.[a-z]{2,})+')
  if (hosting.length) add({ id: 'hosting', category: 'hosting', label: `Domain / hosting: ${hosting.map(h => h.match).join(', ')}`, ...merge(hosting), priority: 5, question: merge(hosting).status === 'confirmed' ? undefined : 'Do you already have a domain name and hosting, or should we arrange them?' })
  else missing('hosting', 'hosting', 'Domain and hosting', 'Do you already have a domain name and hosting, or should we arrange them?', 5)

  // Nothing is dropped silently: clauses with words no rule used are listed for the user.
  const leftovers: Leftover[] = []
  for (const seg of segs) {
    let rest = seg.text
    for (const s of used) {
      const from = Math.max(s.start - seg.start, 0)
      const to = Math.min(s.end - seg.start, seg.text.length)
      if (to > from) rest = rest.slice(0, from) + ' '.repeat(to - from) + rest.slice(to)
    }
    const words = (rest.toLowerCase().match(/[\p{L}\p{M}][\p{L}\p{M}'-]+/gu) ?? []).filter(w => !STOPWORDS.has(w))
    if (words.length) leftovers.push({ id: `left-${seg.start}`, span: { start: seg.start, end: seg.end }, words })
  }

  return { items, leftovers }
}

export const quoteOf = (a: Analysis, item: Item) => [...new Set(item.spans.map(s => a.text.slice(s.start, s.end)))]

// Reads common typos and Hinglish as English, remembering where each word came from.
// Anything changed here is never treated as confirmed: the client is asked to check it.

export interface Change { start: number; end: number; was: string; now: string; kind: 'spelling' | 'hinglish' }

const VOCAB = ('website websites contact gallery payment payments online booking bookings appointment appointments budget deadline modern simple professional attractive ' +
  'testimonials reviews newsletter whatsapp instagram facebook quickly urgent urgently responsive mobile login admin search store ecommerce photos images content colour colours ' +
  'products services portfolio delivery order ordering calendar donation donations language languages beautiful dashboard checkout shopping').split(' ')

/** Real words that sit one letter away from a word above. */
const PROTECT = new Set(('contract contracts contest context contents sample samples dimple model models modem mobiles stores story stare score stone sore shore budge bucket ' +
  'admit admits payments deliver delivers delivered sever server servers orders offer older border photo image color colors login logic urgent agent ' +
  'starch serve served search searched sirvice device devices revive modes module modules quick quietly imagine images').split(' '))

/** True when one insert, delete, substitution or swap of neighbours turns a into b. */
function oneEdit(a: string, b: string) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  const [long, short] = a.length > b.length ? [a, b] : [b, a]
  return long.slice(i + 1) === short.slice(i)
}

const THING = '(photos?|images?|text|content|logo|videos?)'
const SHOPS: Record<string, string> = { bakery: 'bakery', cafe: 'cafe', boutique: 'boutique', coaching: 'institute', dukaan: 'shop', dukan: 'shop', shop: 'shop', business: 'business', company: 'company', school: 'school', clinic: 'clinic', gym: 'gym', salon: 'salon', restaurant: 'restaurant', hotel: 'hotel' }

// Phrases first, because Hindi word order differs from English.
const PHRASES: [RegExp, (m: RegExpExecArray) => string][] = [
  [new RegExp(`\\b(?:(mer[ie]|hamar[ie]|apn[ie]) )?(${Object.keys(SHOPS).join('|')}) ke liye\\b`, 'gi'), m => `for my ${SHOPS[m[2].toLowerCase()]}`],
  [new RegExp(`\\b${THING} (?:hum|ham|main|mai) (?:de ?denge|denge|dunga|dungi|doonga|doongi|bhej denge|bhejenge)\\b`, 'gi'), m => `we will provide ${m[1]}`],
  [new RegExp(`\\b(?:hum|ham|main|mai) ${THING} (?:de ?denge|denge|dunga|dungi|doonga|doongi|bhej denge|bhejenge)\\b`, 'gi'), m => `we will provide ${m[1]}`],
  [/\b(?:jitna )?(?:jald(?:i)?) se jald(?:i)?\b/gi, () => 'asap'],
]

const WORDS: Record<string, string> = {
  chahiye: 'need', chaiye: 'need', chahie: 'need', chahye: 'need', jaldi: 'quickly', turant: 'urgently', dukaan: 'shop', dukan: 'shop', shayad: 'maybe', agar: 'if',
  aur: 'and', bhi: 'also', mera: 'my', meri: 'my', hamara: 'our', hamari: 'our', sundar: 'beautiful', accha: 'nice', acha: 'nice', achha: 'nice', badhiya: 'attractive',
  hazaar: 'thousand', hazar: 'thousand', rupaye: 'rupees', rupay: 'rupees', mahine: 'month', mahina: 'month', hafte: 'week', hafta: 'week', banana: 'make', banao: 'make', banwana: 'make',
}
/** "banana" is also a fruit, so it is only read as Hindi when other Hinglish is present. */
const AMBIGUOUS = new Set(['banana', 'agar', 'mera'])

export function normalise(text: string) {
  const found: Change[] = []
  const claim = (start: number, end: number, now: string, kind: Change['kind']) => {
    if (!found.some(c => c.start < end && start < c.end)) found.push({ start, end, was: text.slice(start, end), now, kind })
  }
  for (const [re, to] of PHRASES) {
    re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) claim(m.index, m.index + m[0].length, to(m), 'hinglish')
  }
  const hinglish = /\b(?:chahiye|chaiye|chahie|chahye|jaldi|dukaan|dukan|ke liye|nahi|hai|hain)\b/i.test(text)
  // Skip web addresses and e-mail addresses.
  for (const m of text.matchAll(/(?<![\w@./-])[A-Za-z]+(?![\w@-]|\.\w)/g)) {
    const w = m[0].toLowerCase()
    const start = m.index!
    const end = start + w.length
    if (Object.prototype.hasOwnProperty.call(WORDS, w) && (hinglish || !AMBIGUOUS.has(w))) claim(start, end, WORDS[w], 'hinglish')
    else if (w.length >= 5 && !VOCAB.includes(w) && !PROTECT.has(w)) {
      const fix = VOCAB.find(v => oneEdit(w, v) && !(w === `${v}s` || v === `${w}s`))
      if (fix) claim(start, end, fix, 'spelling')
    }
  }
  found.sort((a, b) => a.start - b.start)

  let norm = ''
  let at = 0
  const pieces: { o: number; oe: number; n: number; ne: number; changed: boolean }[] = []
  const push = (o: number, oe: number, s: string, changed: boolean) => {
    pieces.push({ o, oe, n: norm.length, ne: norm.length + s.length, changed })
    norm += s
  }
  for (const c of found) {
    push(at, c.start, text.slice(at, c.start), false)
    push(c.start, c.end, c.now, true)
    at = c.end
  }
  push(at, text.length, text.slice(at), false)

  /** Map a span in the normalised text back to the original. */
  const back = (start: number, end: number) => {
    const a = pieces.find(p => start >= p.n && start < p.ne)!
    const b = pieces.find(p => end > p.n && end <= p.ne)!
    return { start: a.changed ? a.o : a.o + start - a.n, end: b.changed ? b.oe : b.o + end - b.n }
  }
  return { norm, changes: found, back }
}

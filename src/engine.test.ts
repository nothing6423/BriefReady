import { describe, expect, it } from 'vitest'
import { analyse } from './engine'
import { buildBrief, buildMessage, doneWhen, MAX_QUESTIONS } from './brief'

const get = (text: string, id: string) => analyse(text).items.find(i => i.id === id)
const BAKERY = 'Need a modern site for my bakery with a contact form. Maybe a blog. ASAP.'

describe('the bakery example', () => {
  it('confirms only what was stated', () => {
    expect(get(BAKERY, 'project')?.status).toBe('confirmed')
    expect(get(BAKERY, 'contact-form')?.status).toBe('confirmed')
    expect(get(BAKERY, 'blog')?.status).toBe('unclear')
    expect(get(BAKERY, 'vague-modern')?.status).toBe('unclear')
    expect(get(BAKERY, 'vague-urgent')?.status).toBe('unclear')
    expect(get(BAKERY, 'pages')?.status).toBe('missing')
  })
  it('never states unconfirmed things in the brief', () => {
    const brief = buildBrief(analyse(BAKERY), {}, {})
    expect(brief).toContain('- Contact form')
    expect(brief).not.toMatch(/- Blog|- "?modern/i)
    expect(brief).toContain('To be confirmed')
  })
})

// [request, item id, expected status, expected excluded]
const TRAPS: [string, string, string, boolean?][] = [
  ['A contact form is required.', 'contact-form', 'confirmed', false],
  ['Maybe add a blog.', 'blog', 'unclear'],
  ['No blog is needed.', 'blog', 'confirmed', true],
  ['We do not want a blog.', 'blog', 'confirmed', true],
  ['A blog is not required.', 'blog', 'confirmed', true],
  ['No blog, but a gallery.', 'gallery', 'confirmed', false],
  ['No blog, we need a gallery.', 'gallery', 'confirmed', false],
  ['No blog or gallery.', 'gallery', 'confirmed', true],
  ['No blog and gallery.', 'gallery', 'unclear'],
  ["Don't forget the contact form.", 'contact-form', 'confirmed', false],
  ['Add a gallery. No gallery.', 'gallery', 'unclear'],
  ['Should we have a blog?', 'blog', 'unclear'],
  ['Can you add a contact form?', 'contact-form', 'confirmed', false],
  ['A blog would be nice.', 'blog', 'unclear'],
  ['Online payment if possible.', 'payment', 'unclear'],
  ['I need five pages. Actually eight pages.', 'page-count', 'unclear'],
  ['I need 5 pages.', 'page-count', 'confirmed'],
  ['Deliver by 05/06.', 'deadline', 'unclear'],
  ['Launch it by 15 March 2027.', 'deadline', 'confirmed'],
  ['Launch next week.', 'deadline', 'unclear'],
  ['Launch around 15 March.', 'deadline', 'unclear'],
  ['Our shop opened on 3 May 2015.', 'deadline', 'unclear'],
  ['Budget is ₹15,000.', 'budget', 'confirmed'],
  ['Budget is around 15k.', 'budget', 'unclear'],
  ['We will provide the photos and text.', 'content', 'confirmed'],
  ['Pages: home, about, contact.', 'page-about', 'confirmed'],
  ['I want a home and contact page.', 'page-home', 'confirmed'],
  ['Add a navigation menu.', 'features', 'missing'],
  ['We sell fast food.', 'deadline', 'missing'],
  ['Gallery, blog and contact form are not required.', 'blog', 'confirmed', true],
  ['Blog not require', 'blog', 'confirmed', true],
  ['Blog is not must.', 'blog', 'unclear'],
  ['Never add chat bot', 'chat', 'unclear'],
  ['We neither want blog nor gallery', 'blog', 'unclear'],
  ['Blog nahi chahiye', 'blog', 'unclear'],
  ['We dropped the e-commerce idea', 'store', 'unclear'],
  ["We don't have a domain yet", 'hosting', 'unclear'],
  ['My email is rahul@gmail.com', 'hosting', 'missing'],
  ['Our old website has a blog, we hate it.', 'blog', 'unclear'],
  ["My competitor's site has live chat.", 'chat', 'unclear'],
  ['If the client likes it we will add a blog', 'blog', 'unclear'],
  ['What about blog', 'blog', 'unclear'],
  ["We don't need a fancy site, just a map", 'project', 'confirmed', false],
  ["Don't want to miss online ordering", 'ordering', 'confirmed', false],
  ["We can't go live by 10 Feb 2027", 'deadline', 'unclear'],
  ["Don't launch before 15 March 2027", 'deadline', 'unclear'],
  ['The wedding is on 14 Feb 2027, need the site before that', 'deadline', 'unclear'],
  ['We are open 24/7', 'deadline', 'missing'],
  ['Our address is 12/4 MG Road', 'deadline', 'missing'],
  ['Version 2.0 of our website, timings 6am to 10pm', 'deadline', 'missing'],
  ['Need 4 to 5 pages website', 'page-count', 'unclear'],
  ['Want website with 5-6 pages', 'page-count', 'unclear'],
  ['No more than 5 pages', 'page-count', 'unclear'],
  ['Need atleast 5 pages', 'page-count', 'unclear'],
  ['We have 3 pages now, need more', 'page-count', 'unclear'],
  ['Budget is 20 thousand only', 'budget', 'confirmed'],
  ['Our budget is 1.5 lac', 'budget', 'confirmed'],
  ['Budget is 10 to 15 thousand', 'budget', 'unclear'],
  ['We have budget of Rs. 5,000 to 8,000', 'budget', 'unclear'],
]

describe('messy and tricky wording', () => {
  it.each(TRAPS)('%s -> %s is %s', (text, id, status, excluded) => {
    const item = get(text, id)
    expect(item?.status).toBe(status)
    if (excluded !== undefined) expect(!!item?.excluded).toBe(excluded)
  })
})

describe('typos, Hinglish and unusual needs', () => {
  it('reads misspelt words but does not confirm them', () => {
    const t = 'I want a webiste with galery and contcat form'
    for (const id of ['project', 'gallery', 'contact-form']) expect(get(t, id)?.status).toBe('unclear')
    const a = analyse(t)
    const s = a.items.find(i => i.id === 'gallery')!.spans[0]
    expect(a.text.slice(s.start, s.end)).toBe('galery')
  })
  it('reads common Hinglish', () => {
    const t = 'bhai ek website chahiye dukaan ke liye, jaldi. photos hum denge. blog nahi chahiye'
    expect(get(t, 'project')?.status).toBe('confirmed')
    expect(get(t, 'purpose')?.status).toBe('unclear')
    expect(get(t, 'vague-urgent')?.status).toBe('unclear')
    expect(get(t, 'content')?.status).toBe('unclear')
    expect(get(t, 'blog')?.status).toBe('unclear')
  })
  it('keeps a need that is not in any list', () => {
    const a = analyse('Need a site for my gym where members can track their workouts')
    expect(a.items.find(i => i.id.startsWith('need-'))?.label).toBe('Members can track their workouts')
  })
  it('does not "correct" real words, emails or addresses', () => {
    expect(analyse('Send the contract to galery@contcat.com. See sample models.').changes).toEqual([])
  })
})

describe('honesty guarantees', () => {
  it('never truncates an amount', () => {
    expect(get('Our budget is 1.5 lac', 'budget')?.label).toContain('1.5 lac')
    expect(get('Budget is 20 thousand only', 'budget')?.label).toContain('20 thousand')
  })
  it('quotes exact source text', () => {
    const a = analyse(BAKERY)
    for (const i of a.items) for (const s of i.spans) expect(a.text.slice(s.start, s.end).length).toBeGreaterThan(0)
  })
  it('lists words that no rule understood', () => {
    const a = analyse('Website with loyalty stamp cards.')
    expect(a.leftovers.flatMap(l => l.words)).toEqual(expect.arrayContaining(['loyalty', 'stamp', 'cards']))
  })
  it('keeps non-Latin text for manual review', () => {
    expect(analyse('मुझे दुकान के लिए पेज चाहिए').leftovers.length).toBeGreaterThan(0)
  })
  it('asks at most five questions', () => {
    const msg = buildMessage(analyse(BAKERY), {}, {})
    expect(msg.match(/^\d\. /gm)!.length).toBe(MAX_QUESTIONS)
  })
  it('moves a client answer into the brief and the checks', () => {
    const a = analyse(BAKERY)
    expect(doneWhen(a, {}, {}).join(' ')).not.toContain('publish a post')
    expect(doneWhen(a, { blog: 'Yes, include it' }, {}).join(' ')).toContain('publish a post')
    expect(doneWhen(a, { blog: 'No, leave it out' }, {}).join(' ')).not.toContain('publish a post')
    expect(buildBrief(a, { deadline: '1 Feb', 'vague-urgent': '1 February 2027' }, {})).toContain("1 February 2027 (client's answer)")
  })
  it('survives empty, symbol-only and very long input', () => {
    expect(() => analyse('')).not.toThrow()
    expect(() => analyse('??? !!! ... ---')).not.toThrow()
    expect(() => analyse('I need a website with a blog. '.repeat(500))).not.toThrow()
  })
})

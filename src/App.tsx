import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { analyse, Item, quoteOf, Span } from './engine'
import { Answers, Tags, buildBrief, buildMessage, isSettled, MAX_QUESTIONS, openQuestions } from './brief'
import Tools, { Rates, Snapshot } from './Tools'
import { confirmText, gmailLink } from './extras'

const SAMPLES = [
  ['Bakery', 'Need a modern site for my bakery with a contact form. Maybe a blog. ASAP.'],
  ['Vague one-liner', 'Build a modern website quickly'],
  ['Detailed, with conflicts', 'Hi! We need a website for our clinic. Pages: home, about, services, contact. Online appointment booking is required, no blog. We will provide the text and photos. It should have 5 pages but maybe 8 pages later. Colours blue and white. Go live by 15 March 2027. Budget around ₹25,000.'],
]
const STORE = 'briefready-v1'
const MAX_CHARS = 10000

interface Saved { draft: string; request: string; answers: Answers; tags: Tags; brief: string | null; message: string | null; name: string; snapshots: Snapshot[]; repo: string; custom?: { id: string; text: string }[] }
interface Db { current: number; projects: Saved[]; rates: Rates }
const EMPTY: Saved = { draft: '', request: '', answers: {}, tags: {}, brief: null, message: null, name: 'Project 1', snapshots: [], repo: '' }

const FRESH: Db = { current: 0, projects: [EMPTY], rates: { base: 0, page: 0, feature: 0 } }
const valid = (p: any) => p && typeof p.draft === 'string' && typeof p.request === 'string' && p.answers && p.tags

function load(): Db {
  try {
    const d = JSON.parse(localStorage.getItem(STORE + '-projects') ?? 'null')
    if (d?.projects?.length && d.projects.every(valid) && d.projects[d.current]) return { ...FRESH, ...d }
    const old = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (valid(old)) return { ...FRESH, projects: [{ ...EMPTY, ...old }] }
  } catch { /* storage blocked or damaged: start fresh */ }
  return FRESH
}

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true } catch { /* fall back below */ }
  const el = document.createElement('textarea')
  el.value = text
  document.body.appendChild(el)
  el.select()
  const ok = document.execCommand('copy')
  el.remove()
  return ok
}

async function download(name: string, text: string) {
  const host = (window as any).claude
  if (host?.use) {
    try {
      const d = await host.use('downloads')
      if (d) await d.save({ filename: name, data: text })
      else await copy(text)
    } catch { await copy(text) }
    return
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const WORD = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' }

/** The request exactly as typed, with quoted phrases marked. Rendered as text, never as HTML. */
function Original({ text, items, active }: { text: string; items: Item[]; active: Span[] }) {
  const marks: (Span & { cls: string })[] = items.flatMap(i => i.spans.map(s => ({ ...s, cls: i.status })))
  const points = [...new Set([0, text.length, ...[...marks, ...active].flatMap(m => [m.start, m.end])])].sort((a, b) => a - b)
  const parts: ReactNode[] = []
  for (let k = 0; k < points.length - 1; k++) {
    const [from, to] = [points[k], points[k + 1]]
    const cover = marks.filter(m => m.start <= from && m.end >= to)
    const cls = cover.some(c => c.cls === 'unclear') ? 'unclear' : cover.length ? 'confirmed' : ''
    const on = active.some(s => s.start <= from && s.end >= to)
    const piece = text.slice(from, to)
    parts.push(cls || on ? <mark key={from} className={`${cls} ${on ? 'on' : ''}`}>{piece}</mark> : piece)
  }
  return <p className="original">{parts}</p>
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState('')
  return (
    <button className="primary" onClick={async () => { setState((await copy(text)) ? 'Copied ✓' : 'Select the text and copy it'); setTimeout(() => setState(''), 2500) }}>
      <span aria-live="polite">{state || label}</span>
    </button>
  )
}

function AnswerBox({ item, value, onSave }: { item: Item; value: string; onSave: (v: string) => void }) {
  const [text, setText] = useState('')
  if (value) return (
    <p className="answered"><b>Client's answer:</b> {value} <button className="link" onClick={() => onSave('')}>Remove</button></p>
  )
  return (
    <details>
      <summary>Add the client's answer</summary>
      <p className="ask">{item.question}</p>
      {item.options && <div className="options">{item.options.map(o => <button key={o} onClick={() => onSave(o)}>{o}</button>)}</div>}
      <form onSubmit={e => { e.preventDefault(); if (text.trim()) onSave(text.trim()) }}>
        <input value={text} maxLength={300} onChange={e => setText(e.target.value)} placeholder="Something else: type the client's words" aria-label={`Client's answer for ${item.label}`} />
        <button>Save</button>
      </form>
    </details>
  )
}

export default function App() {
  const [db, setDb] = useState<Db>(load)
  const s = db.projects[db.current]
  const setS = (next: Saved | ((old: Saved) => Saved)) => setDb(d => ({ ...d, projects: d.projects.map((p, n) => (n === d.current ? (typeof next === 'function' ? next(p) : next) : p)) }))
  const open = (current: number, projects = db.projects) => { setDb(d => ({ ...d, current, projects })); setActive([]); setFilter('all') }
  const [active, setActive] = useState<Span[]>([])
  const [filter, setFilter] = useState<'all' | 'confirmed' | 'unclear' | 'missing'>('all')

  useEffect(() => { try { localStorage.setItem(STORE + '-projects', JSON.stringify(db)); localStorage.removeItem(STORE) } catch { /* works without saving */ } }, [db])

  const [own, setOwn] = useState('')
  const a = useMemo(() => {
    if (!s.request) return null
    const read = analyse(s.request)
    const mine: Item[] = (s.custom ?? []).map(q => ({ id: q.id, category: 'custom', label: q.text, question: q.text, status: 'unclear', spans: [], reason: 'Your own question.', priority: 0.5 }))
    return { ...read, items: [...read.items, ...mine] }
  }, [s.request, s.custom])
  const set = (patch: Partial<Saved>) => setS(old => ({ ...old, ...patch }))

  const [pending, setPending] = useState<{ text: string; yes: () => void } | null>(null)
  const ask = (text: string, yes: () => void) => setPending({ text, yes })

  const run = (request: string) => {
    if (!request.trim()) return
    const edited = s.brief !== null || s.message !== null || Object.keys(s.answers).length > 0 || Object.keys(s.tags).length > 0 || !!s.custom?.length
    if (request !== s.request && edited) return ask('Reviewing a different request will discard your answers and edits. Continue?', () => apply(request))
    apply(request)
  }
  const apply = (request: string) => {
    setActive([])
    setFilter('all')
    setS(old => (request === old.request ? { ...old, draft: request } : { ...EMPTY, name: old.name, snapshots: old.snapshots, repo: old.repo, draft: request, request }))
  }

  const state = (i: Item) => (i.status !== 'confirmed' && s.answers[i.id] ? 'answered' : i.status)
  const count = (k: string) => a?.items.filter(i => state(i) === k).length ?? 0
  const brief = a ? buildBrief(a, s.answers, s.tags) : ''
  const message = a ? buildMessage(a, s.answers, s.tags) : ''
  const questions = a ? openQuestions(a, s.answers, s.tags) : []
  const shown = a?.items.filter(i => filter === 'all' || state(i) === filter) ?? []
  const stale = s.request && s.draft !== s.request

  return (
    <>
      <header>
        <div>
          <h1>Brief<span>Ready</span></h1>
          <p>Agree on what “done” means before work starts.</p>
        </div>
        <div className="head-actions">
          <span className="badge">Runs in your browser · text leaves only if you press a Gmail or issue link</span>
          <button onClick={() => ask('Delete every project saved in this browser?', () => { setDb(FRESH); setActive([]) })}>Clear all</button>
        </div>
      </header>

      {pending && (
        <div className="confirm" role="alertdialog" aria-label="Please confirm">
          <span>{pending.text}</span>
          <button className="primary" onClick={() => { pending.yes(); setPending(null) }}>Yes</button>
          <button onClick={() => setPending(null)}>Cancel</button>
        </div>
      )}

      <main>
        <div className="row">
          <select aria-label="Project" value={db.current} onChange={e => open(Number(e.target.value))}>
            {db.projects.map((p, n) => <option key={n} value={n}>{p.name || `Project ${n + 1}`}</option>)}
          </select>
          <input aria-label="Project name" value={s.name} maxLength={60} onChange={e => set({ name: e.target.value })} />
          <button onClick={() => open(db.projects.length, [...db.projects, { ...EMPTY, name: `Project ${db.projects.length + 1}` }])}>New project</button>
          <button disabled={db.projects.length < 2} onClick={() => ask(`Delete “${s.name}”?`, () => open(0, db.projects.filter((_, n) => n !== db.current)))}>Delete project</button>
        </div>

        <section className="card input">
          <label htmlFor="req"><h2>1. Paste the client's request</h2></label>
          <textarea id="req" value={s.draft} maxLength={MAX_CHARS} rows={5} placeholder="e.g. Need a modern site for my bakery with a contact form. Maybe a blog. ASAP." onChange={e => set({ draft: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(s.draft) }} />
          <div className="row">
            <button className="primary" disabled={!s.draft.trim()} onClick={() => run(s.draft)}>Review request</button>
            <span className="muted">Try an example:</span>
            {SAMPLES.map(([name, text]) => <button key={name} onClick={() => run(text)}>{name}</button>)}
            <span className="muted count">{s.draft.length}/{MAX_CHARS}</span>
          </div>
          {stale ? <p className="warn">You changed the text. Press “Review request” to update the results below.</p> : null}
        </section>

        {!a && (
          <section className="how">
            {[['Confirmed', 'Clearly stated by the client, with their exact words.'], ['Unclear', 'Vague, tentative or conflicting. Needs a decision.'], ['Missing', 'Not in the request at all. Never guessed.']].map(([t, d]) => (
              <div className="card" key={t}><span className={`tag ${t.toLowerCase()}`}>{t}</span><p>{d}</p></div>
            ))}
            <p className="muted">Built for website requests written in English. Always read the results yourself: rules can miss unusual wording.</p>
          </section>
        )}

        {a && (
          <>
            {!a.items.some(i => i.status !== 'missing') && <p className="warn">I could not find a project request in this text. BriefReady reads website requests; it does not answer general questions.</p>}
            {a.changes.length > 0 && <p className="warn">Read as: {[...new Set(a.changes.map(c => `“${c.was}” → “${c.now}”`))].join(', ')}. Points based on these are marked Unclear until checked.</p>}

            <div className="summary" role="group" aria-label="Filter points">
              {(['all', 'confirmed', 'unclear', 'missing'] as const).map(k => (
                <button key={k} className={`${k} ${filter === k ? 'sel' : ''}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>
                  <b>{k === 'all' ? a.items.length : count(k)}</b> {k === 'all' ? 'All points' : WORD[k]}
                </button>
              ))}
              {count('answered') > 0 && <span className="muted">{count('answered')} answered by client</span>}
            </div>

            <div className="columns">
              <div>
                <section className="card">
                  <h2>Original request</h2>
                  <Original text={a.text} items={a.items} active={active} />
                  <p className="muted small">Click a quote on the right to find it here.</p>
                </section>
                {a.leftovers.length > 0 && (
                  <section className="card">
                    <h2>Check these yourself</h2>
                    <p className="muted small">The rules did not understand some words here. Decide what each one is.</p>
                    {a.leftovers.map(l => (
                      <div className="left" key={l.id}>
                        <button className="quote" onClick={() => setActive([l.span])}>“{a.text.slice(l.span.start, l.span.end)}”</button>
                        <p className="small muted">Not classified: {l.words.join(', ')}</p>
                        <select aria-label="Classify this text" value={s.tags[l.id] ?? ''} onChange={e => { const tags = { ...s.tags }; if (e.target.value) tags[l.id] = e.target.value as Tags[string]; else delete tags[l.id]; set({ tags }) }}>
                          <option value="">Not decided</option>
                          <option value="requirement">It is a requirement</option>
                          <option value="ask">Ask the client about it</option>
                          <option value="ignore">Not important</option>
                        </select>
                      </div>
                    ))}
                  </section>
                )}
              </div>

              <section className="card">
                <h2>2. Review</h2>
                <form className="row" onSubmit={e => { e.preventDefault(); if (!own.trim()) return; set({ custom: [...(s.custom ?? []), { id: `own-${Date.now()}`, text: own.trim() }] }); setOwn(''); setFilter('all') }}>
                  <input aria-label="Your own question" value={own} maxLength={300} onChange={e => setOwn(e.target.value)} placeholder="Ask your own question" style={{ flex: 1 }} />
                  <button disabled={!own.trim()}>Add question</button>
                </form>
                {!shown.length && <p className="muted">Nothing in this group.</p>}
                <ul className="items">
                  {shown.map(i => (
                    <li key={i.id} className={state(i)}>
                      <div className="item-head">
                        <strong>{i.excluded && i.status === 'confirmed' ? `Not wanted: ${i.label}` : i.label}</strong>
                        <span className={`tag ${state(i)}`}>{state(i) === 'answered' ? 'Answered' : WORD[i.status]}</span>
                      </div>
                      <p className="small muted">{i.reason}</p>
                      {i.category === 'custom' && <button className="link" onClick={() => { const answers = { ...s.answers }; delete answers[i.id]; set({ answers, custom: (s.custom ?? []).filter(q => q.id !== i.id) }) }}>Delete question</button>}
                      {quoteOf(a, i).map(q => <button key={q} className="quote" onClick={() => setActive(i.spans)}>“{q}”</button>)}
                      {i.question && (!isSettled(i, s.answers) || s.answers[i.id]) && <AnswerBox item={i} value={s.answers[i.id] ?? ''} onSave={v => { const answers = { ...s.answers }; if (v) answers[i.id] = v; else delete answers[i.id]; set({ answers }) }} />}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <div className="outputs">
              <section className="card">
                <h2>3. Questions for the client</h2>
                <p className="muted small">The {Math.min(MAX_QUESTIONS, questions.length)} most important of {questions.length} open questions. Edit freely.</p>
                <textarea aria-label="Questions for the client" rows={18} value={s.message ?? message} onChange={e => set({ message: e.target.value })} />
                {s.message !== null && <p className="warn">Edited by you. <button className="link" onClick={() => ask('Replace your edits with the latest questions?', () => set({ message: null }))}>Update from review</button></p>}
                <div className="row">
                  <CopyButton text={s.message ?? message} label="Copy questions" />
                  <a href={gmailLink(s.message ?? message)} target="_blank" rel="noreferrer">Open in Gmail</a>
                  <button onClick={() => download('client-questions.txt', s.message ?? message)}>Download</button>
                </div>
              </section>
              <section className="card">
                <h2>4. Brief and Done-When checklist</h2>
                <p className="muted small">Only confirmed details and client answers are stated as fact.</p>
                <textarea aria-label="Project brief and checklist" rows={18} value={s.brief ?? brief} onChange={e => set({ brief: e.target.value })} />
                {s.brief !== null && <p className="warn">Edited by you. <button className="link" onClick={() => ask('Replace your edits with the latest brief?', () => set({ brief: null }))}>Update from review</button></p>}
                <div className="row">
                  <CopyButton text={s.brief ?? brief} label="Copy brief" />
                  <a href={gmailLink(confirmText(s.brief ?? brief), 'Please confirm your project brief')} target="_blank" rel="noreferrer">Open in Gmail</a>
                  <button onClick={() => download('project-brief.txt', s.brief ?? brief)}>Download</button>
                </div>
              </section>
            </div>

            <Tools key={db.current} a={a} answers={s.answers} brief={s.brief ?? brief} questions={questions.slice(0, MAX_QUESTIONS)}
              snapshots={s.snapshots} repo={s.repo} rates={db.rates} download={download}
              onAnswers={x => set({ answers: { ...s.answers, ...x }, message: null })} onSnapshots={snapshots => set({ snapshots })}
              onRepo={repo => set({ repo })} onRates={rates => setDb(d => ({ ...d, rates }))} />
          </>
        )}
      </main>
      <footer>BriefReady · rule-based, no AI inside the product · review every point before sending it to a client</footer>
    </>
  )
}

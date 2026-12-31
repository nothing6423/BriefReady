import { useState } from 'react'
import { Analysis } from './engine'
import { Answers } from './brief'
import { changeRequest, checklist, gmailLink, issueLink, Question, readReply, scopeChanges, scopeSize } from './extras'

export interface Snapshot { date: string; approval: string; brief: string }
export interface Rates { base: number; page: number; feature: number }
interface Props {
  a: Analysis; answers: Answers; brief: string; questions: Question[]
  snapshots: Snapshot[]; repo: string; rates: Rates
  onAnswers: (x: Answers) => void; onSnapshots: (x: Snapshot[]) => void; onRepo: (x: string) => void; onRates: (x: Rates) => void
  download: (name: string, text: string) => void
}

export default function Tools(p: Props) {
  const [reply, setReply] = useState('')
  const [later, setLater] = useState('')
  const [approval, setApproval] = useState('')
  const read = readReply(reply, p.questions)
  const diff = later.trim() ? scopeChanges(p.a, p.answers, later) : null
  const [cost, setCost] = useState<string | null>(null)
  const suggested = diff?.changes.reduce((sum, c) => sum + (c.unit ? p.rates[c.unit] : 0), 0) ?? 0
  const extra = cost === null ? suggested : Math.max(0, Number(cost))
  const checks = checklist(p.brief)
  const size = scopeSize(p.a, p.answers)
  const total = p.rates.base + size.pages * p.rates.page + size.features * p.rates.feature
  const repoOk = /^[\w.-]+\/[\w.-]+$/.test(p.repo)

  return (
    <div className="outputs">
      <section className="card">
        <h2>Read the client’s reply</h2>
        <textarea aria-label="Client's reply" rows={4} value={reply} onChange={e => setReply(e.target.value)} placeholder={'1a, 2c\n3) 15 March 2027'} />
        {read.map(r => <p className="small" key={r.q.id}>{r.q.text} <b>{r.answer}</b></p>)}
        {reply.trim() && !read.length && <p className="warn">No numbered answers found. Use the form 1a or 1) your answer.</p>}
        <button className="primary" disabled={!read.length} onClick={() => { p.onAnswers(Object.fromEntries(read.map(r => [r.q.id, r.answer]))); setReply('') }}>Apply answers</button>
      </section>

      <section className="card">
        <h2>Check a new message for scope changes</h2>
        <textarea aria-label="New client message" rows={4} value={later} onChange={e => { setLater(e.target.value); setCost(null) }} placeholder="Can you also add online payment?" />
        {diff?.changes.map((c, n) => <p className="small" key={n}><b>{c.kind}:</b> {c.now} <span className="muted">(before: {c.before})</span></p>)}
        {diff && !diff.changes.length && <p className="muted small">No changes detected. Read the message yourself too.</p>}
        {diff?.unread.map(u => <p className="warn" key={u}>Check yourself: “{u}”</p>)}
        {!!diff?.changes.length && (
          <>
            <label className="row">Extra cost (₹)
              <input type="number" min={0} value={cost ?? (suggested || '')} onChange={e => setCost(e.target.value)} />
            </label>
            <a href={gmailLink(changeRequest(diff.changes, extra), 'Change to your project')} target="_blank" rel="noreferrer">Draft change request in Gmail</a>
          </>
        )}
      </section>

      <section className="card">
        <h2>Approval snapshots</h2>
        <input aria-label="Client's approval message" value={approval} onChange={e => setApproval(e.target.value)} placeholder="Client’s words, e.g. Yes, go ahead" />
        <button disabled={!approval.trim()} onClick={() => { p.onSnapshots([...p.snapshots, { date: new Date().toLocaleString(), approval: approval.trim(), brief: p.brief }]); setApproval('') }}>Save approved version</button>
        {p.snapshots.map((s, n) => (
          <p className="small" key={n}>Version {n + 1}, {s.date}: “{s.approval}” <button className="link" onClick={() => p.download(`approved-v${n + 1}.txt`, `Approved ${s.date}\nClient: ${s.approval}\n\n${s.brief}`)}>Download</button></p>
        ))}
      </section>

      <section className="card">
        <h2>Developer exports</h2>
        <button disabled={!checks.length} onClick={() => p.download('done-when.md', `## Done when\n\n${checks.map(c => `- [ ] ${c}`).join('\n')}\n`)}>Download Markdown checklist</button>
        <input aria-label="GitHub repository" value={p.repo} onChange={e => p.onRepo(e.target.value.trim())} placeholder="GitHub repository: owner/name" />
        {repoOk && checks.map((c, n) => <p className="small" key={n}>{c} <a href={issueLink(p.repo, c)} target="_blank" rel="noreferrer">Open as GitHub issue</a></p>)}
      </section>

      <section className="card">
        <h2>Quote helper</h2>
        {(['base', 'page', 'feature'] as const).map(k => (
          <label className="row" key={k}>{k === 'base' ? 'Fixed fee' : `Rate per ${k}`} (₹)
            <input type="number" min={0} value={p.rates[k] || ''} onChange={e => p.onRates({ ...p.rates, [k]: Math.max(0, Number(e.target.value)) })} />
          </label>
        ))}
        <p><b>Draft estimate: ₹{total.toLocaleString('en-IN')}</b></p>
        <p className="muted small">{size.pages} agreed pages and {size.features} agreed features. Unconfirmed items are not counted, and this is not added to the client’s brief.</p>
      </section>
    </div>
  )
}

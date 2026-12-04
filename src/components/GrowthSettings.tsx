import { useState } from 'react'
import { loadPractices, savePractices, newPractice, type Practice } from '../lib/growth'
import { labelForTrack } from '../lib/metrics'

// The live address, written out: the calendar event and the steps below are for the
// phone, where "this page" is the installed app and has no address bar to copy from.
const APP_URL = 'https://leunammih.github.io/health-tracker/'
const ICS_URL = `${APP_URL}evening-checkin.ics`

// Two Settings sections for the evening check-in (hTA 16): the editable list of
// growth practices, and the 21:00 reminder.
export default function GrowthSettings() {
  const [list, setList] = useState<Practice[]>(() => loadPractices())
  const [adding, setAdding] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  // Saved on every change, like categories and custom metrics — there's no draft
  // state worth protecting in a list of names.
  async function commit(next: Practice[]) {
    setList(next)
    await savePractices(next)
  }

  async function add() {
    const label = adding.trim()
    if (!label) return
    setAdding('')
    await commit([...list, newPractice(label, list)])
  }

  async function rename(key: string) {
    const label = draft.trim()
    setEditing(null)
    if (!label) return
    await commit(list.map((p) => (p.key === key ? { ...p, label } : p)))
  }

  async function remove(p: Practice) {
    if (!confirm(`Remove "${p.label}" from the check-in? Days you already checked it keep it.`)) return
    await commit(list.filter((x) => x.key !== p.key))
  }

  async function move(i: number, delta: -1 | 1) {
    const j = i + delta
    if (j < 0 || j >= list.length) return
    const next = [...list]
    ;[next[i], next[j]] = [next[j], next[i]]
    await commit(next)
  }

  return (
    <>
      <section className="card space-y-3">
        <div className="label">Growth practices</div>
        <p className="text-sm text-ink-300">
          What the evening check-in on the Log page asks about. Renaming keeps the history; removing one
          only takes it off the check-in.
        </p>
        <ul className="space-y-1.5">
          {list.map((p, i) => (
            <li key={p.key} className="flex items-center gap-2 rounded-xl bg-ink-900/60 px-3 py-2">
              {editing === p.key ? (
                <input
                  autoFocus
                  onFocus={(e) => e.target.select()}
                  className="field !py-1 text-sm"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void rename(p.key)}
                  onBlur={() => void rename(p.key)}
                />
              ) : (
                <button type="button" className="flex-1 text-left text-sm text-cream" onClick={() => { setEditing(p.key); setDraft(p.label) }}>
                  {p.label}
                  {p.metric && <span className="ml-1.5 text-[11px] text-ink-500">· logs to {labelForTrack(p.metric)}</span>}
                </button>
              )}
              <button type="button" className="px-1 text-ink-500 disabled:opacity-30" disabled={i === 0} aria-label={`Move ${p.label} up`} onClick={() => void move(i, -1)}>↑</button>
              <button type="button" className="px-1 text-ink-500 disabled:opacity-30" disabled={i === list.length - 1} aria-label={`Move ${p.label} down`} onClick={() => void move(i, 1)}>↓</button>
              <button type="button" className="px-1 text-ink-500" aria-label={`Remove ${p.label}`} onClick={() => void remove(p)}>✕</button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input
            className="field text-sm"
            placeholder="Add a practice, e.g. Voice training"
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void add()}
          />
          <button type="button" className="btn-primary !py-2 text-sm" disabled={!adding.trim()} onClick={() => void add()}>
            Add
          </button>
        </div>
        <p className="text-xs text-ink-400">
          Tap a name to rename it. A practice named like one of your timed metrics (Yoga, Stretching…) logs
          its minutes there too, the way Meditation and Breath do.
        </p>
      </section>

      <section className="card space-y-3">
        <div className="label">Evening reminder · 21:00</div>
        <p className="text-sm text-ink-300">
          A web app can't send itself a notification at a set time without a server, so the reminder is a
          daily 21:00 event with an alarm in your own calendar. From 21:00 the Log page also shows an
          “Evening check-in” banner until today's is saved.
        </p>
        <a className="btn-primary w-full" href={ICS_URL} target="_blank" rel="noopener noreferrer">
          Add 21:00 reminder to my calendar
        </a>
        <ol className="list-decimal space-y-1 pl-5 text-xs text-ink-300">
          <li>Tap the button above. Safari opens and asks to show a calendar event — tap <strong>Add All</strong>.</li>
          <li>Before confirming, tap <strong>Calendar</strong> and pick your Nextcloud calendar, so it syncs everywhere.</li>
          <li>At 21:00 the alarm rings. Open <strong>Health Tracker from your Home Screen</strong> — the event's link opens Safari, which keeps its own separate copy of the app's data.</li>
        </ol>
        <p className="break-all text-[11px] text-ink-500">If the button does nothing, open this in Safari: {ICS_URL}</p>
      </section>
    </>
  )
}

import { useEffect, useState } from 'react'
import { loadPractices, readCheckin, saveCheckin, type CheckinState, type Practice } from '../lib/growth'

// Hours as he'd say them. Stored as whole minutes.
const HOUR_CHIPS = [0, 2, 4, 6, 8]
const HOUR_STEP = 0.5
const MAX_HOURS = 16

// 6.5 → "6,5" on a German phone, "6.5" elsewhere — the way he'd type it back.
function fmtNum(n: number): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

function fmtHours(min: number | null): string {
  if (min == null) return '—'
  return `${fmtNum(Math.round((min / 60) * 100) / 100)} h`
}

// The evening check-in: how long he worked, which growth practices he did, and an
// optional line on what grew. Sits directly above Sleep on the Log page. Quiet
// during the day; from 21:00 (lib/growth.ts → promptState) the Log page lights it
// up while today's is still empty.
export default function GrowthCheckinCard({
  date,
  highlight,
  syncKey,
  onChanged,
}: {
  date: string
  highlight: boolean
  // Bumped when a slider below saves; re-read linked minutes unless he's mid-edit.
  syncKey: number
  onChanged: (touchedSliders: boolean) => void
}) {
  const [list] = useState<Practice[]>(() => loadPractices())
  const [state, setState] = useState<CheckinState>(() => readCheckin(date, list))
  const [hoursText, setHoursText] = useState('')
  const [busy, setBusy] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    const s = readCheckin(date, list)
    setState(s)
    setHoursText(s.workMin != null ? fmtNum(s.workMin / 60) : '')
    setDirty(false)
    setJustSaved(false)
  }, [date, list])

  useEffect(() => {
    if (syncKey === 0 || dirty) return
    setState(readCheckin(date, list))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncKey])

  const patch = (p: Partial<CheckinState>) => {
    setState((prev) => ({ ...prev, ...p }))
    setDirty(true)
    setJustSaved(false)
  }

  const setHours = (h: number | null) => {
    const clean = h == null || Number.isNaN(h) ? null : Math.min(MAX_HOURS, Math.max(0, Math.round(h * 4) / 4))
    patch({ workMin: clean == null ? null : Math.round(clean * 60) })
    setHoursText(clean == null ? '' : fmtNum(clean))
  }
  const hours = state.workMin != null ? state.workMin / 60 : null

  const toggle = (key: string) => {
    const done = { ...state.done }
    if (key in done) delete done[key]
    else done[key] = null
    patch({ done })
  }
  const setMinutes = (key: string, text: string) => {
    const n = text.trim() === '' ? null : Math.max(0, Math.round(Number(text)))
    patch({ done: { ...state.done, [key]: n != null && Number.isFinite(n) && n > 0 ? n : null } })
  }

  async function save() {
    setBusy(true)
    try {
      const touched = await saveCheckin(date, state, list)
      const fresh = readCheckin(date, list)
      setState(fresh)
      setDirty(false)
      setJustSaved(true)
      onChanged(touched)
      setTimeout(() => setJustSaved(false), 1800)
    } finally {
      setBusy(false)
    }
  }

  const doneCount = Object.keys(state.done).length

  return (
    <div
      id="evening-checkin"
      className={`card space-y-4 scroll-mt-4 ${highlight ? '!border-brand-500/70 ring-2 ring-brand-500/30' : ''}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="label !mb-0">Evening check-in · work & growth</div>
        {state.exists && !dirty ? (
          <span className="text-[11px] text-brand-300">✓ checked in</span>
        ) : (
          <span className={`text-[11px] ${highlight ? 'text-brand-400' : 'text-ink-500'}`}>{highlight ? '🌙 time to check in' : 'from 21:00'}</span>
        )}
      </div>

      {/* Hours worked */}
      <div>
        <div className="flex items-baseline justify-between">
          <span className="label !mb-0">Hours worked</span>
          <span className="font-serif text-xl leading-none text-cream">{fmtHours(state.workMin)}</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            className="btn-ghost !h-10 !w-10 !p-0 text-lg"
            aria-label="Half an hour less"
            onClick={() => setHours(Math.max(0, (hours ?? 0) - HOUR_STEP))}
          >
            −
          </button>
          {/* Text, not type=number: on a German iPhone the decimal key types a
              comma, which a number field can silently read as empty. */}
          <input
            type="text"
            inputMode="decimal"
            placeholder="h"
            aria-label="Hours worked"
            className="field !w-20 text-center"
            value={hoursText}
            onChange={(e) => {
              setHoursText(e.target.value)
              const v = e.target.value.trim() === '' ? null : Number(e.target.value.replace(',', '.'))
              if (v == null) patch({ workMin: null })
              else if (Number.isFinite(v)) patch({ workMin: Math.round(Math.min(MAX_HOURS, Math.max(0, v)) * 60) })
            }}
          />
          <button
            type="button"
            className="btn-ghost !h-10 !w-10 !p-0 text-lg"
            aria-label="Half an hour more"
            onClick={() => setHours(Math.min(MAX_HOURS, (hours ?? 0) + HOUR_STEP))}
          >
            +
          </button>
          <div className="ml-auto flex flex-wrap justify-end gap-1">
            {HOUR_CHIPS.map((h) => (
              <button
                key={h}
                type="button"
                className={`${hours === h ? 'chip-on' : 'chip'} !px-2.5 !py-0.5 !text-xs`}
                onClick={() => setHours(h)}
              >
                {h === 0 ? 'off' : `${h}h`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Growth practices */}
      <div>
        <div className="flex items-baseline justify-between">
          <span className="label !mb-0">Grew today</span>
          <span className="text-[11px] text-ink-500">{doneCount ? `${doneCount} done` : 'tap what you did · minutes optional'}</span>
        </div>
        <div className="mt-2 space-y-1.5">
          {list.map((p) => {
            const on = p.key in state.done
            return (
              <div key={p.key} className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={on}
                  className={`${on ? 'chip-on' : 'chip'} flex-1 !rounded-xl !py-2 text-left`}
                  onClick={() => toggle(p.key)}
                >
                  <span className="mr-1.5 inline-block w-4 text-center">{on ? '✓' : '○'}</span>
                  {p.label}
                </button>
                {on && (
                  <label className="flex items-center gap-1 text-xs text-ink-400">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={5}
                      placeholder="—"
                      aria-label={`${p.label} minutes`}
                      className="field !w-16 !px-2 !py-1.5 text-center"
                      value={state.done[p.key] ?? ''}
                      onChange={(e) => setMinutes(p.key, e.target.value)}
                    />
                    min
                  </label>
                )}
              </div>
            )
          })}
        </div>
        {list.some((p) => p.metric) && (
          <p className="mt-1.5 text-[11px] text-ink-500">
            {list.filter((p) => p.metric).map((p) => p.label).join(' and ')} minutes are the same as on their own sliders below.
            Edit the list in Settings → Growth practices.
          </p>
        )}
      </div>

      <div>
        <label className="label" htmlFor="growth-note">What grew today? (optional)</label>
        <textarea
          id="growth-note"
          rows={2}
          className="field text-sm"
          placeholder="One line is enough"
          value={state.note}
          onChange={(e) => patch({ note: e.target.value })}
        />
      </div>

      <button className="btn-primary w-full !py-2 text-sm" disabled={busy || (state.exists && !dirty)} onClick={() => void save()}>
        {justSaved ? '✓ Saved' : state.exists ? 'Save changes' : 'Save check-in'}
      </button>
    </div>
  )
}

// The evening check-in (hTA 16): hours worked and the growth practices done that
// day, asked for from 21:00. Serves the open question in STATUS.md — how work load
// and practice relate to energy, mood, soreness and PEM in the following days.
//
// The day's answer lives in the growth_checkins table (db/schema.ts). The LIST of
// practices is his own and lives in the synced meta table, like custom_metrics and
// groups_config: edited in Settings, and the same on the phone and the laptop.
//
// Each practice has a stable `key` separate from its `label`, so renaming
// "Reflection" to "Journaling" keeps its history, and removing one never rewrites a
// past day — old check-ins keep the key, and labelFor() still names it.
//
// A practice can be LINKED to an existing metric (`metric`). Meditation and breath
// work already have months of history as ordinary tracks; a second, parallel
// "meditation" series from the check-in would split that record in two. So a linked
// practice reads its minutes from that metric's track and writes them back there,
// and the check-in only adds "done today" for the days no minutes were given.

import { getMeta, setMeta, growthCheckinOn, growthCheckinsSince, writeGrowthCheckin, trackValueOn, upsertTrackValue } from '../db/queries'
import { allTrackDefs, categoryForDef, defForName, canonicalTrackName } from './metrics'
import { todayISO, daysAgoISO } from './dates'
import { CHECKIN_ENABLED } from './features'

const KEY = 'growth_practices'

export interface Practice {
  key: string
  label: string
  metric?: string // canonical tracks.name this practice also logs minutes to
}

export const DEFAULT_PRACTICES: Practice[] = [
  { key: 'facilitation', label: 'Facilitation skills' },
  { key: 'reflection', label: 'Reflection' },
  { key: 'breath', label: 'Breath', metric: 'breath work' },
  { key: 'meditation', label: 'Meditation', metric: 'meditation' },
  { key: 'physical', label: 'Physical health' },
]

function parse(raw: string | null): Practice[] {
  if (!raw) return DEFAULT_PRACTICES.map((p) => ({ ...p }))
  try {
    const list: unknown = JSON.parse(raw)
    if (!Array.isArray(list)) return DEFAULT_PRACTICES.map((p) => ({ ...p }))
    return list
      .filter((p): p is Practice => !!p && typeof p.key === 'string' && typeof p.label === 'string')
      .map((p) => ({ key: p.key, label: p.label, ...(typeof p.metric === 'string' ? { metric: p.metric } : {}) }))
  } catch {
    return DEFAULT_PRACTICES.map((p) => ({ ...p }))
  }
}

export function loadPractices(): Practice[] {
  return parse(getMeta(KEY))
}

export async function savePractices(list: Practice[]): Promise<void> {
  await setMeta(KEY, JSON.stringify(list))
}

// Keys ever used, including removed practices — only so their labels still read.
function slug(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9\-äöüß]/g, '') || 'practice'
}

// A new practice whose name is an existing DURATION metric ("Yoga", "Stretching",
// a custom "Sauna") links to it, for the same reason meditation does. Anything else
// stands alone. The Settings list shows the link, so a surprising match is visible.
//
// Exact names only — NOT defForName's fuzzy match, which reads "Voice training" as
// Exercise (its pattern includes "training") and would quietly pour those minutes
// into his workout history.
export function linkFor(label: string): string | undefined {
  const n = label.trim().toLowerCase()
  const def = allTrackDefs().find((d) => d.key === n || d.label.toLowerCase() === n)
  if (!def || def.unit !== 'min' || def.store) return undefined
  return def.key
}

export function newPractice(label: string, existing: Practice[]): Practice {
  const base = slug(label)
  let key = base
  for (let i = 2; existing.some((p) => p.key === key); i++) key = `${base}-${i}`
  const metric = linkFor(label)
  return { key, label: label.trim(), ...(metric ? { metric } : {}) }
}

export function labelFor(key: string, list: Practice[] = loadPractices()): string {
  return list.find((p) => p.key === key)?.label ?? key.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

// ---- One day's check-in ----

export interface CheckinState {
  workMin: number | null
  done: Record<string, number | null> // practice key → minutes (null = done, no minutes)
  note: string
  exists: boolean // a check-in row was saved for this day
}

interface StoredPractice {
  key: string
  min: number | null
}

function parsePractices(raw: string | null): StoredPractice[] {
  if (!raw) return []
  try {
    const list: unknown = JSON.parse(raw)
    if (!Array.isArray(list)) return []
    return list
      .filter((p): p is StoredPractice => !!p && typeof p.key === 'string')
      .map((p) => ({ key: p.key, min: typeof p.min === 'number' ? p.min : null }))
  } catch {
    return []
  }
}

export function readCheckin(date: string, list: Practice[]): CheckinState {
  const row = growthCheckinOn(date)
  const done: Record<string, number | null> = {}
  for (const p of parsePractices(row?.practices ?? null)) done[p.key] = p.min
  // A linked practice's minutes are the metric's: if meditation was logged on the
  // slider this morning, the check-in shows it as done with those minutes.
  for (const p of list) {
    if (!p.metric) continue
    const v = trackValueOn(date, p.metric)
    if (v != null && v > 0) done[p.key] = v
    else if (p.key in done && done[p.key] != null) done[p.key] = null // minutes were cleared on the slider
  }
  return { workMin: row?.work_min ?? null, done, note: row?.note ?? '', exists: row != null }
}

// Returns whether a linked metric's track was written, so the Log page only
// refreshes the sliders (and drops their unsaved drafts) when it has to.
export async function saveCheckin(date: string, state: CheckinState, list: Practice[]): Promise<boolean> {
  let touched = false
  const stored: StoredPractice[] = Object.entries(state.done).map(([key, min]) => ({ key, min }))
  await writeGrowthCheckin(date, state.workMin, stored.length ? JSON.stringify(stored) : null, state.note)
  // Mirror linked practices onto their metric — only where it actually changes, so
  // saving the check-in never touches a track (or its note, or its segments) that
  // already says the same thing.
  for (const p of list) {
    if (!p.metric) continue
    const want = p.key in state.done ? state.done[p.key] : null
    const have = trackValueOn(date, p.metric)
    if ((want ?? null) === (have ?? null)) continue
    // Done without minutes leaves an existing value alone rather than clearing it.
    if (want == null && have != null && p.key in state.done) continue
    const def = defForName(p.metric)
    await upsertTrackValue(date, canonicalTrackName(p.metric), def ? categoryForDef(def) : 'practice', want, 'min')
    touched = true
  }
  return touched
}

export function isCheckedIn(date: string): boolean {
  return growthCheckinOn(date) != null
}

// ---- The 21:00 prompt ----

export const PROMPT_HOUR = 21
// Until this hour the evening that just ended is still "tonight": at 00:30 an empty
// check-in belongs to yesterday, not to a day that has barely started.
export const LATE_UNTIL_HOUR = 4

export type PromptState = { kind: 'none' } | { kind: 'evening'; date: string } | { kind: 'late'; date: string }

export function promptState(now: Date = new Date()): PromptState {
  if (!CHECKIN_ENABLED) return { kind: 'none' }
  const h = now.getHours()
  if (h >= PROMPT_HOUR) {
    const today = todayISO()
    return isCheckedIn(today) ? { kind: 'none' } : { kind: 'evening', date: today }
  }
  if (h < LATE_UNTIL_HOUR) {
    const yesterday = daysAgoISO(1)
    return isCheckedIn(yesterday) ? { kind: 'none' } : { kind: 'late', date: yesterday }
  }
  return { kind: 'none' }
}

// Insights → tap a day on Work & growth → the Log page opens scrolled to the card.
// A one-shot flag rather than a prop chain: the Log page reads it once on mount.
let focusRequested = false
export function requestCheckinFocus(): void {
  focusRequested = true
}
export function takeCheckinFocus(): boolean {
  const f = focusRequested
  focusRequested = false
  return f
}

// ---- Insights ----

export interface GrowthDay {
  workMin: number | null
  practices: Set<string>
}

// Per date: hours worked and which practices were done — the check-in's own list
// plus any linked metric logged that day without a check-in (meditation on the
// slider counts as a practice day either way).
export function growthByDate(
  sinceISO: string,
  tracks: { date: string; name: string; value: number | null }[],
  list: Practice[] = loadPractices(),
): Map<string, GrowthDay> {
  const out = new Map<string, GrowthDay>()
  const day = (d: string) => {
    let g = out.get(d)
    if (!g) out.set(d, (g = { workMin: null, practices: new Set() }))
    return g
  }
  for (const r of growthCheckinsSince(sinceISO)) {
    const g = day(r.date)
    g.workMin = r.work_min
    for (const p of parsePractices(r.practices)) g.practices.add(p.key)
  }
  const linked = new Map(list.filter((p) => p.metric).map((p) => [p.metric!, p.key]))
  for (const t of tracks) {
    const key = linked.get(t.name)
    if (key && t.value != null && t.value > 0 && t.date >= sinceISO) day(t.date).practices.add(key)
  }
  return out
}

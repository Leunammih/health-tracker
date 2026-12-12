// Requests tab: feature requests / bug reports for Claude, answered in place.
//
// Same data shape as the Day Planner's Requests tab, so one pickup routine
// pattern serves both. Lives OUTSIDE health.db on purpose: that file is synced
// whole (newest copy wins), so anything Claude wrote into it from the Mac would
// be overwritten by the phone, or overwrite the phone's health data.
//
//   private GitHub repo "health-tracker-requests" (sync/github.ts)
//     /requests.json                 the whole list, merged by id
//     /requests/<id>-<n>.jpg         screenshots, shrunk on the device first
//
// A repo of its own, not Dropbox: Claude's pickup runs in the cloud, and a Dropbox
// sign-in there would also open health.db. (Until 2026-12-13 requests did wait in
// Dropbox; moveFromDropbox() brings those over once per device.)
//
// Both the app and Claude write requests.json. Every write is
// read → merge by id (newer `upd` wins) → upload only if the file is still at
// the revision we read; a lost race re-reads and merges again. Nobody clobbers.
import { getFile as getDropboxFile, isConfigured as dropboxConnected } from '../sync/dropbox'
import { RequestsAuthError, RequestsConflict, connect, disconnect, getFile, isConnected, listFolder, putFileIfUnchanged, putFileOnce } from '../sync/github'
import { idbDel, idbGet, idbPut } from './storage'

export type RequestStatus = 'sending' | 'new' | 'working' | 'question' | 'done' | 'declined' | 'closed'

export interface RequestImage {
  id: string
  path: string // relative to the repo, e.g. "requests/r1abc-1.jpg"
  w: number
  h: number
  up: boolean // uploaded yet
}

export interface RequestMsg {
  from: 'me' | 'claude'
  at: number // ms
  text: string
  imgs: RequestImage[]
}

export interface RequestItem {
  id: string
  created: number
  upd: number
  status: RequestStatus
  seen?: boolean // he has opened Claude's "done" answer
  prevStatus?: RequestStatus // to restore on Reopen
  msgs: RequestMsg[]
}

export interface RequestsDoc {
  items: RequestItem[]
  updatedAt: number
}

export const STATUS_LABEL: Record<RequestStatus, [string, string]> = {
  sending: ['⏳', 'Uploading screenshots'],
  new: ['📨', 'Sent, waiting for Claude'],
  working: ['🛠️', 'Claude is on it'],
  question: ['❓', 'Claude has a question'],
  done: ['✅', 'Done, live in the app'],
  declined: ['✋', 'Not done'],
  closed: ['🗂️', 'Archived'],
}

const REMOTE_JSON = '/requests.json'
const DOC_KEY = 'ht.requests.v1'
const DRAFT_KEY = 'ht.requests.draft'
const MOVED_KEY = 'ht.requests.movedFromDropbox'
const imgKey = (id: string) => `rq:${id}`

// ---- Local state + subscribers ----

function loadDoc(): RequestsDoc {
  try {
    const j = JSON.parse(localStorage.getItem(DOC_KEY) || 'null')
    if (j && Array.isArray(j.items)) return { items: j.items, updatedAt: j.updatedAt || 0 }
  } catch {
    /* fall through */
  }
  return { items: [], updatedAt: 0 }
}

let doc: RequestsDoc = loadDoc()
// needsKey: not connected, or GitHub refused the key — show the connect box.
export type SyncInfo = { state: 'idle' | 'syncing' | 'error' | 'off'; message: string; at: number | null; needsKey: boolean }
let info: SyncInfo = { state: 'idle', message: '', at: null, needsKey: !isConnected() }
const subs = new Set<() => void>()

function emit() {
  subs.forEach((f) => f())
}
export function subscribeRequests(fn: () => void): () => void {
  subs.add(fn)
  return () => subs.delete(fn)
}
export const getRequests = () => doc
export const getRequestsSyncInfo = () => info

function saveLocal(next: RequestsDoc) {
  doc = next
  try {
    localStorage.setItem(DOC_KEY, JSON.stringify(doc))
  } catch {
    /* storage full — the in-memory copy still syncs */
  }
  emit()
}

// ---- Merge ----

// Same request edited on both sides (e.g. Claude answered while he replied from
// a stale copy): status/seen/prevStatus come from the newer `upd`, but messages
// are a UNION — keyed by sender + time — so neither side's message is ever lost.
// Screenshot `up` flags union too (once uploaded, always uploaded).
const msgKey = (m: RequestMsg) => `${m.from}|${m.at}|${(m.text || '').slice(0, 40)}`

function mergeItem(x: RequestItem, y: RequestItem): RequestItem {
  const newer = (y.upd || 0) > (x.upd || 0) ? y : x
  const msgs = new Map<string, RequestMsg>()
  for (const m of [...(x.msgs ?? []), ...(y.msgs ?? [])]) {
    const k = msgKey(m)
    const cur = msgs.get(k)
    if (!cur) {
      msgs.set(k, m)
      continue
    }
    const up = new Set([...cur.imgs, ...(m.imgs ?? [])].filter((i) => i.up).map((i) => i.id))
    msgs.set(k, { ...cur, imgs: cur.imgs.map((i) => (up.has(i.id) ? { ...i, up: true } : i)) })
  }
  return {
    ...newer,
    upd: Math.max(x.upd || 0, y.upd || 0),
    msgs: [...msgs.values()].sort((p, q) => (p.at || 0) - (q.at || 0)),
  }
}

export function mergeDocs(a: RequestsDoc | null, b: RequestsDoc | null): RequestsDoc {
  const m = new Map<string, RequestItem>()
  for (const it of [...(a?.items ?? []), ...(b?.items ?? [])]) {
    if (!it || !it.id) continue
    const cur = m.get(it.id)
    m.set(it.id, cur ? mergeItem(cur, it) : it)
  }
  return {
    items: [...m.values()].sort((x, y) => (y.created || 0) - (x.created || 0)),
    updatedAt: Math.max(a?.updatedAt || 0, b?.updatedAt || 0),
  }
}

// Key-order-independent comparison: the pickup may write keys in another
// order, which must not count as a change (or the app would re-upload forever).
function canon(v: unknown): string {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']'
  if (v && typeof v === 'object')
    return '{' + Object.keys(v as object).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => JSON.stringify(k) + ':' + canon((v as Record<string, unknown>)[k])).join(',') + '}'
  return JSON.stringify(v ?? null)
}
const sameItems = (a: RequestsDoc | null, b: RequestsDoc | null) => canon(a?.items ?? []) === canon(b?.items ?? [])

function parseRemote(bytes: Uint8Array): RequestsDoc | null {
  try {
    const j = JSON.parse(new TextDecoder().decode(bytes))
    if (j && Array.isArray(j.items)) return { items: j.items, updatedAt: j.updatedAt || 0 }
  } catch {
    /* corrupt / half-written — treat as unreadable, never as empty */
  }
  return null
}

// ---- Local edits ----

function touch(mutate: (items: RequestItem[]) => void) {
  const items = doc.items.map((it) => ({ ...it, msgs: it.msgs.map((m) => ({ ...m, imgs: m.imgs.map((i) => ({ ...i })) })) }))
  mutate(items)
  saveLocal({ items: mergeDocs({ items, updatedAt: 0 }, null).items, updatedAt: Math.max(Date.now(), doc.updatedAt + 1) })
  void syncRequests()
}

const rand = () => Math.random().toString(36).slice(2, 6)

export interface DraftImage {
  id: string
  w: number
  h: number
}
export interface Draft {
  text: string
  imgs: DraftImage[]
}

export function loadDraft(): Draft {
  try {
    const j = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null')
    if (j && typeof j.text === 'string' && Array.isArray(j.imgs)) return j
  } catch {
    /* ignore */
  }
  return { text: '', imgs: [] }
}
export function saveDraft(d: Draft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
  } catch {
    /* ignore */
  }
}

// Shrink a picked/pasted image to a JPEG (max 1600 px) and keep it on the device.
export async function addDraftImage(file: File): Promise<DraftImage> {
  const url = URL.createObjectURL(file)
  try {
    const im = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = () => rej(new Error('not an image'))
      i.src = url
    })
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight))
    const w = Math.round(im.naturalWidth * k)
    const h = Math.round(im.naturalHeight * k)
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')!
    g.fillStyle = '#fff'
    g.fillRect(0, 0, w, h)
    g.drawImage(im, 0, 0, w, h)
    const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode failed'))), 'image/jpeg', 0.82))
    const id = Date.now().toString(36) + rand() + rand()
    await idbPut(imgKey(id), blob)
    return { id, w, h }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function sendRequest(draft: Draft): string {
  const now = Date.now()
  const id = 'r' + now.toString(36) + rand().slice(0, 3)
  const imgs: RequestImage[] = draft.imgs.map((im, k) => ({ id: im.id, path: `requests/${id}-${k + 1}.jpg`, w: im.w, h: im.h, up: false }))
  touch((items) => {
    items.unshift({ id, created: now, upd: now, status: imgs.length ? 'sending' : 'new', msgs: [{ from: 'me', at: now, text: draft.text.trim(), imgs }] })
  })
  return id
}

export function replyToRequest(id: string, text: string): void {
  touch((items) => {
    const it = items.find((x) => x.id === id)
    if (!it) return
    it.msgs.push({ from: 'me', at: Date.now(), text: text.trim(), imgs: [] })
    it.status = 'new'
    it.upd = Date.now()
  })
}

export function closeRequest(id: string): void {
  touch((items) => {
    const it = items.find((x) => x.id === id)
    if (!it || it.status === 'closed') return
    it.prevStatus = it.status
    it.status = 'closed'
    it.upd = Date.now()
  })
}

export function reopenRequest(id: string): void {
  touch((items) => {
    const it = items.find((x) => x.id === id)
    if (!it) return
    it.status = it.prevStatus && it.prevStatus !== 'closed' && it.prevStatus !== 'sending' ? it.prevStatus : 'new'
    it.upd = Date.now()
  })
}

export function markSeen(id: string): void {
  const it = doc.items.find((x) => x.id === id)
  if (!it || it.status !== 'done' || it.seen) return
  touch((items) => {
    const t = items.find((x) => x.id === id)
    if (t) {
      t.seen = true
      t.upd = Date.now()
    }
  })
}

// Requests that want his attention: a question, or an answer he hasn't opened.
export const attentionCount = (d: RequestsDoc = doc) =>
  d.items.filter((it) => it.status === 'question' || (it.status === 'done' && !it.seen)).length

// ---- Images ----

const urlCache = new Map<string, string>()

// Object URL for a screenshot: from this device if it has it, else from GitHub
// (then cached on the device). null if it isn't reachable right now.
export async function imageUrl(img: { id: string; path?: string; up?: boolean }): Promise<string | null> {
  const hit = urlCache.get(img.id)
  if (hit) return hit
  let blob = await idbGet<Blob>(imgKey(img.id)).catch(() => null)
  if (!blob && img.up && img.path && isConnected()) {
    try {
      const f = await getFile('/' + img.path)
      if (f) {
        blob = new Blob([f.bytes.slice().buffer as ArrayBuffer], { type: 'image/jpeg' })
        await idbPut(imgKey(img.id), blob).catch(() => {})
      }
    } catch {
      return null
    }
  }
  if (!blob) return null
  const url = URL.createObjectURL(blob)
  urlCache.set(img.id, url)
  return url
}

export async function dropDraftImage(id: string): Promise<void> {
  await idbDel(imgKey(id)).catch(() => {})
}

// ---- Sync ----

let running: Promise<void> | null = null
let again = false

export function syncRequests(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    try {
      do {
        again = false
        await syncOnce()
      } while (again)
    } finally {
      running = null
    }
  })()
  return running
}

async function uploadPendingImages(): Promise<boolean> {
  let changed = false
  const items = doc.items.map((it) => ({ ...it, msgs: it.msgs.map((m) => ({ ...m, imgs: m.imgs.map((i) => ({ ...i })) })) }))
  for (const it of items) {
    let ch = false
    for (const m of it.msgs) {
      for (const im of m.imgs) {
        if (im.up) continue
        const blob = await idbGet<Blob>(imgKey(im.id)).catch(() => null)
        if (!blob) continue
        await putFileOnce('/' + im.path, new Uint8Array(await blob.arrayBuffer()))
        im.up = true
        ch = true
      }
    }
    const left = it.msgs.some((m) => m.imgs.some((im) => !im.up))
    if (!left && it.status === 'sending') {
      it.status = 'new'
      ch = true
    }
    if (ch) {
      it.upd = Date.now()
      changed = true
    }
  }
  if (changed) saveLocal({ items, updatedAt: Math.max(Date.now(), doc.updatedAt + 1) })
  return changed
}

// Once per device: requests sent before 2026-12-13 waited in Dropbox, so their
// screenshots are marked `up` but GitHub doesn't have them. Bring both over. The
// Dropbox copies stay where they are. Safe to repeat; if Dropbox can't be reached it
// goes on with what this device has and tries again next time.
async function moveFromDropbox(): Promise<void> {
  if (localStorage.getItem(MOVED_KEY)) return
  let complete = true
  const fromDropbox = async (path: string) => {
    if (!dropboxConnected()) return null
    try {
      return (await getDropboxFile(path))?.bytes ?? null
    } catch {
      complete = false
      return null
    }
  }
  const old = await fromDropbox(REMOTE_JSON)
  const oldDoc = old ? parseRemote(old) : null
  if (oldDoc) {
    const merged = mergeDocs(doc, oldDoc)
    if (!sameItems(merged, doc)) saveLocal(merged)
  }
  const shots = doc.items.flatMap((it) => it.msgs.flatMap((m) => m.imgs)).filter((im) => im.up)
  if (shots.length) {
    const there = await listFolder('/requests')
    for (const im of shots) {
      if (there.has(im.path)) continue
      const blob = await idbGet<Blob>(imgKey(im.id)).catch(() => null)
      const bytes = blob ? new Uint8Array(await blob.arrayBuffer()) : await fromDropbox('/' + im.path)
      if (bytes) await putFileOnce('/' + im.path, bytes)
    }
  }
  if (complete) localStorage.setItem(MOVED_KEY, '1')
}

async function syncOnce(): Promise<void> {
  if (!isConnected()) {
    info = { state: 'off', message: '', at: info.at, needsKey: true }
    emit()
    return
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    info = { ...info, state: 'error', message: 'Offline — will send when you are back online' }
    emit()
    return
  }
  info = { ...info, state: 'syncing', message: 'Checking…' }
  emit()
  try {
    await moveFromDropbox()
    await uploadPendingImages()
    for (let attempt = 0; attempt < 4; attempt++) {
      const f = await getFile(REMOTE_JSON)
      const remote = f ? parseRemote(f.bytes) : null
      if (f && !remote) throw new Error('requests.json could not be read — left untouched')
      const merged = mergeDocs(doc, remote)
      if (!sameItems(merged, doc)) saveLocal(merged)
      if (remote && sameItems(merged, remote)) break
      if (!f && merged.items.length === 0) break // nothing to say yet — don't create an empty file
      try {
        const out = { items: merged.items, updatedAt: Math.max(merged.updatedAt, Date.now()) }
        await putFileIfUnchanged(REMOTE_JSON, new TextEncoder().encode(JSON.stringify(out, null, 1)), f ? f.rev : null)
        break
      } catch (e) {
        if (e instanceof RequestsConflict && attempt < 3) continue // someone else wrote — re-read and merge
        throw e
      }
    }
    info = { state: 'idle', message: 'Up to date', at: Date.now(), needsKey: false }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    info = { state: 'error', message: /Failed to fetch|NetworkError/i.test(msg) ? 'Offline — will retry' : msg, at: info.at, needsKey: e instanceof RequestsAuthError }
  }
  emit()
}

// ---- Connecting this device ----

export async function connectRequests(key: string): Promise<void> {
  await connect(key)
  info = { state: 'idle', message: '', at: null, needsKey: false }
  emit()
  await syncRequests()
}
export function disconnectRequests(): void {
  disconnect()
  info = { state: 'off', message: '', at: null, needsKey: true }
  emit()
}

// Sync when the app comes back to the front, and on start (for the tab badge).
let started = false
export function startRequestsSync(): void {
  if (started) return
  started = true
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncRequests()
  })
  window.addEventListener('online', () => void syncRequests())
  setTimeout(() => void syncRequests(), 3000)
}

// Coordinates local DB <-> Dropbox: sync on start, debounced sync on change.
//
// One operation, syncNow(), does both directions. If Dropbox still holds the copy
// this device last synced, local changes go straight up. If another device has
// uploaded since, its copy is downloaded and MERGED row by row with this device's
// (sync/merge.ts) — never simply written over, in either direction — and the merged
// result goes up. Uploads are conditional on Dropbox's revision, so two devices
// saving at once can't overwrite each other: the second is refused, merges, retries.
import { exportBytes, replaceDb, onDbChange, openPrepared } from '../db/sqlite'
import { loadCustomMetrics } from '../lib/customMetrics'
import { loadGroups } from '../lib/groups'
import { getSyncMeta, setSyncMeta, loadBaseBlob, saveBaseBlob } from '../lib/storage'
import { nowISO } from '../lib/dates'
import { isConfigured, pullDb, pushDb, remoteRev, SyncConflict } from './dropbox'
import { mergeInto } from './merge'

export type SyncState = 'idle' | 'syncing' | 'error' | 'offline' | 'disabled'
export interface SyncStatus {
  state: SyncState
  message: string
  lastSyncedAt: string | null
}

let status: SyncStatus = { state: 'disabled', message: 'Sync off', lastSyncedAt: getSyncMeta().lastSyncedAt }
const subs = new Set<(s: SyncStatus) => void>()
let pushTimer: ReturnType<typeof setTimeout> | null = null
// True while a merged/pulled copy is being installed, so that install isn't
// mistaken for a local edit.
let applyingRemote = false

// "This device has changes Dropbox doesn't" — persisted, so a change made just
// before the app was closed still goes up on the next open.
const DIRTY_KEY = 'ht.sync.dirty'
let changeCounter = 0
function markDirty() {
  changeCounter++
  try { localStorage.setItem(DIRTY_KEY, '1') } catch { /* private mode */ }
}
function isDirty(): boolean {
  try { return localStorage.getItem(DIRTY_KEY) === '1' } catch { return true }
}
function clearDirty(ifUnchangedSince: number) {
  if (changeCounter !== ifUnchangedSince) return // edited during the upload: still dirty
  try { localStorage.removeItem(DIRTY_KEY) } catch { /* ignore */ }
}

// Pages showing data (the Log page's cards) re-read when another device's changes
// were merged in underneath them.
const remoteListeners = new Set<() => void>()
export function onRemoteApplied(fn: () => void): () => void {
  remoteListeners.add(fn)
  return () => remoteListeners.delete(fn)
}

function set(next: Partial<SyncStatus>) {
  status = { ...status, ...next }
  subs.forEach((f) => f(status))
}

export function subscribeSync(fn: (s: SyncStatus) => void): () => void {
  subs.add(fn)
  fn(status)
  return () => subs.delete(fn)
}

export function getStatus(): SyncStatus {
  return status
}

// One sync at a time: a debounced push and an on-open pull must not interleave.
let running: Promise<void> = Promise.resolve()
function serial(): Promise<void> {
  running = running.then(syncNow, syncNow)
  return running
}

// Sync now (called on app open, manual sync, back online). Kept under its old name.
export function pullIfNewer(): Promise<void> {
  return serial()
}

async function uploaded(bytes: Uint8Array, rev: string | null, mark: number, message: string) {
  const at = nowISO()
  setSyncMeta(rev, at)
  await saveBaseBlob(bytes)
  clearDirty(mark)
  set({ state: 'idle', message, lastSyncedAt: at })
}

async function syncNow(): Promise<void> {
  if (!isConfigured()) {
    set({ state: 'disabled', message: 'Sync off' })
    return
  }
  set({ state: 'syncing', message: 'Syncing…' })
  try {
    // A conflict means another device uploaded between our read and our write;
    // each retry starts again from its newer copy.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await syncOnce()
        return
      } catch (e) {
        if (!(e instanceof SyncConflict)) throw e
      }
    }
    throw new Error('Dropbox kept changing — try again')
  } catch (e) {
    reportError(e)
  }
}

let baseChecked = false

async function syncOnce(): Promise<void> {
  const localRev = getSyncMeta().etag
  const rRev = await remoteRev()

  if (!rRev) {
    // No file on Dropbox yet: seed it with ours.
    const mark = changeCounter
    const bytes = exportBytes()
    const rev = await pushDb(bytes, null)
    await uploaded(bytes, rev, mark, 'Saved')
    return
  }

  if (rRev === localRev) {
    // Nobody else uploaded since our last sync.
    if (!isDirty()) {
      // First run of this build on an already-synced device: our copy IS the
      // last-synced one, so it becomes the base for future merges.
      if (!baseChecked) {
        baseChecked = true
        if (!(await loadBaseBlob())) await saveBaseBlob(exportBytes())
      }
      set({ state: 'idle', message: 'Up to date', lastSyncedAt: getSyncMeta().lastSyncedAt })
      return
    }
    set({ state: 'syncing', message: 'Saving to Dropbox…' })
    const mark = changeCounter
    const bytes = exportBytes()
    const rev = await pushDb(bytes, rRev)
    await uploaded(bytes, rev, mark, 'Saved')
    return
  }

  // Another device uploaded since: merge its copy into ours.
  set({ state: 'syncing', message: 'Merging from Dropbox…' })
  const res = await pullDb()
  if (!res.exists || !res.bytes) throw new SyncConflict() // vanished meanwhile: start over
  let remote
  try {
    remote = await openPrepared(res.bytes)
  } catch (e) {
    // Dropbox's copy is invalid/corrupt — local data is untouched. Replace it with
    // our good copy.
    console.error('Rejected remote DB, re-pushing local copy:', e)
    const mark = changeCounter
    const bytes = exportBytes()
    const rev = await pushDb(bytes, res.rev)
    await uploaded(bytes, rev, mark, 'Repaired Dropbox copy')
    return
  }
  const baseBytes = await loadBaseBlob()
  const base = baseBytes ? await openPrepared(baseBytes).catch(() => null) : null
  const mark = changeCounter
  const local = await openPrepared(exportBytes())
  let merged: Uint8Array
  let result
  try {
    result = mergeInto(local, remote, base)
    merged = local.export()
  } finally {
    local.close()
    remote.close()
    base?.close()
  }
  if (changeCounter !== mark) throw new SyncConflict() // edited while merging: redo with the edit

  if (result.fromRemote > 0) {
    applyingRemote = true
    try {
      await replaceDb(merged)
    } finally {
      applyingRemote = false
    }
    loadCustomMetrics() // the merged file carries the metric definitions...
    loadGroups() // ...and categories, from both devices
    remoteListeners.forEach((l) => l())
  }

  if (result.toRemote > 0) {
    const rev = await pushDb(merged, res.rev)
    await uploaded(merged, rev, mark, result.fromRemote > 0 ? 'Merged' : 'Saved')
  } else {
    // Our copy now equals Dropbox's.
    const at = nowISO()
    setSyncMeta(res.rev, at)
    await saveBaseBlob(merged)
    clearDirty(mark)
    set({ state: 'idle', message: 'Pulled latest', lastSyncedAt: at })
  }
  if (result.conflicts) console.info(`Sync merge: ${result.conflicts} row(s) changed on both devices`)
}

export function pushSoon(delay = 2500): void {
  if (!isConfigured()) return
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    pushTimer = null
    void serial()
  }, delay)
}

function reportError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e)
  const offline = /Failed to fetch|NetworkError|Load failed/i.test(msg)
  set({ state: offline ? 'offline' : 'error', message: offline ? 'Offline — will retry' : msg })
}

// Wire local DB changes to a debounced sync. Call once at startup.
export function startSync(): void {
  onDbChange(() => {
    if (applyingRemote) return
    markDirty()
    pushSoon()
  })
  // Flush a pending push when the app is backgrounded / closed.
  const flush = () => {
    if (pushTimer) {
      clearTimeout(pushTimer)
      pushTimer = null
      void serial()
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
  window.addEventListener('online', () => void serial())
}

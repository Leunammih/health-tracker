// SQLite (via sql.js WASM) held in memory, persisted to IndexedDB, and synced to Dropbox.
import type { Database, SqlJsStatic } from 'sql.js'
import * as sqlJsNs from 'sql.js'
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url'

// sql.js is a UMD/CJS module; handle both interop shapes across dev (esbuild) and build (rollup).
const initSqlJs = ((sqlJsNs as { default?: unknown }).default ?? sqlJsNs) as (
  config?: { locateFile?: (file: string) => string },
) => Promise<SqlJsStatic>
import { SCHEMA_SQL, SCHEMA_VERSION } from './schema'
import { loadDbBlob, saveDbBlob, setLastLocalSave } from '../lib/storage'

let SQL: SqlJsStatic | null = null
let db: Database | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null

// Callers can subscribe to be notified when a local save happens (used to trigger sync).
type ChangeListener = () => void
const listeners = new Set<ChangeListener>()
export function onDbChange(fn: ChangeListener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

async function getSql(): Promise<SqlJsStatic> {
  if (!SQL) SQL = await initSqlJs({ locateFile: () => sqlWasmUrl })
  return SQL
}

// Adds columns introduced after a table's original CREATE TABLE, for databases
// created by an earlier version of the app. SQLite has no "ADD COLUMN IF NOT
// EXISTS", so we check PRAGMA table_info first. Table/column names here are
// fixed literals we control, never user input.
function hasColumn(target: Database, table: string, column: string): boolean {
  const res = target.exec(`PRAGMA table_info(${table})`)
  if (!res.length) return false
  return res[0].values.some((row) => row[1] === column)
}

function runMigrations(target: Database): void {
  if (!hasColumn(target, 'entries', 'entry_date')) {
    target.run('ALTER TABLE entries ADD COLUMN entry_date TEXT')
  }
  if (!hasColumn(target, 'wellbeing', 'entry_id')) {
    target.run('ALTER TABLE wellbeing ADD COLUMN entry_id TEXT')
  }
  if (!hasColumn(target, 'day_context', 'entry_id')) {
    target.run('ALTER TABLE day_context ADD COLUMN entry_id TEXT')
  }
  if (!hasColumn(target, 'activities', 'recovery_checked')) {
    target.run('ALTER TABLE activities ADD COLUMN recovery_checked INTEGER NOT NULL DEFAULT 0')
  }
  if (!hasColumn(target, 'tracks', 'time')) {
    target.run('ALTER TABLE tracks ADD COLUMN time TEXT')
  }
  if (!hasColumn(target, 'meals', 'source')) {
    target.run("ALTER TABLE meals ADD COLUMN source TEXT NOT NULL DEFAULT 'photo'")
  }
  if (!hasColumn(target, 'meals', 'notes')) {
    target.run('ALTER TABLE meals ADD COLUMN notes TEXT')
  }
  // v6: energy and mood quick entries each carry their own note, separate from
  // the day-level `notes` the diary extraction writes.
  if (!hasColumn(target, 'wellbeing', 'energy_notes')) {
    target.run('ALTER TABLE wellbeing ADD COLUMN energy_notes TEXT')
  }
  if (!hasColumn(target, 'wellbeing', 'mood_notes')) {
    target.run('ALTER TABLE wellbeing ADD COLUMN mood_notes TEXT')
  }
  if (!hasColumn(target, 'meals', 'meal_type')) {
    target.run('ALTER TABLE meals ADD COLUMN meal_type TEXT')
  }
  // v8: stress becomes a manual quick entry, so it needs its own note column —
  // day_context.notes is the day-level diary note and must not be clobbered.
  if (!hasColumn(target, 'day_context', 'stress_notes')) {
    target.run('ALTER TABLE day_context ADD COLUMN stress_notes TEXT')
  }
  // v9: sleep tracking. segment_values and events are new tables, created by
  // SCHEMA_SQL's CREATE TABLE IF NOT EXISTS above with no migration needed —
  // only columns added to an EXISTING table require an ALTER TABLE here.
  if (!hasColumn(target, 'wellbeing', 'sleep_start')) {
    target.run('ALTER TABLE wellbeing ADD COLUMN sleep_start TEXT')
  }
  if (!hasColumn(target, 'wellbeing', 'sleep_end')) {
    target.run('ALTER TABLE wellbeing ADD COLUMN sleep_end TEXT')
  }
  if (!hasColumn(target, 'wellbeing', 'sleep_quality')) {
    target.run('ALTER TABLE wellbeing ADD COLUMN sleep_quality INTEGER')
  }
  // v10: per-meal food-group breakdown for the Insights macro/food-group bars.
  if (!hasColumn(target, 'meals', 'food_groups')) {
    target.run('ALTER TABLE meals ADD COLUMN food_groups TEXT')
  }
  // v14: a pause is not a stop. supplement_skips is a new table, created by
  // SCHEMA_SQL's CREATE TABLE IF NOT EXISTS above — only the added COLUMN needs
  // an ALTER here.
  if (!hasColumn(target, 'supplements', 'paused_since')) {
    target.run('ALTER TABLE supplements ADD COLUMN paused_since TEXT')
  }
  // v15: the evening check-in. growth_checkins is a NEW table, created by
  // SCHEMA_SQL's CREATE TABLE IF NOT EXISTS above (also when replaceDb() replays it
  // against a database pulled from Dropbox) — nothing existing is altered.
  // v13: how hard, alongside how long, for duration metrics.
  if (!hasColumn(target, 'tracks', 'intensity')) {
    target.run('ALTER TABLE tracks ADD COLUMN intensity INTEGER')
  }
  if (!hasColumn(target, 'segment_values', 'intensity')) {
    target.run('ALTER TABLE segment_values ADD COLUMN intensity INTEGER')
  }
}

export async function initDb(): Promise<Database> {
  if (db) return db
  const sql = await getSql()
  const cached = await loadDbBlob()
  db = cached ? new sql.Database(cached) : new sql.Database()
  db.run(SCHEMA_SQL)
  runMigrations(db)
  db.run('INSERT OR REPLACE INTO meta(key, value) VALUES (?, ?)', ['schema_version', String(SCHEMA_VERSION)])
  return db
}

export function getDb(): Database {
  if (!db) throw new Error('DB not initialised — call initDb() first')
  return db
}

const SQLITE_MAGIC = 'SQLite format 3\0'

function isValidSqliteBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 16) return false
  for (let i = 0; i < 16; i++) {
    if (bytes[i] !== SQLITE_MAGIC.charCodeAt(i)) return false
  }
  return true
}

// Opens a database file as a separate, detached copy, brought up to the current
// schema (tables and columns a newer build added) — the same preparation the live
// database gets. Used by replaceDb() and by the sync merge (sync/merge.ts), which
// reads the Dropbox copy and the last-synced copy side by side with the live one.
// The caller owns the returned Database and must close() it.
export async function openPrepared(bytes: Uint8Array): Promise<Database> {
  if (!isValidSqliteBytes(bytes)) {
    throw new Error('That file is empty or not a valid SQLite database — ignoring it, your existing data is untouched.')
  }
  const sql = await getSql()
  const next = new sql.Database(bytes)
  try {
    next.run(SCHEMA_SQL)
    runMigrations(next)
  } catch (e) {
    next.close()
    throw e
  }
  return next
}

// Replace the in-memory DB with bytes from Dropbox sync or a manual .db import.
// Builds and validates the replacement before touching the live `db` — a bad
// file (empty, HTML error page, wrong path, unrelated file) must never corrupt
// the working local database, since every query after that would fail.
export async function replaceDb(bytes: Uint8Array): Promise<void> {
  const next = await openPrepared(bytes)
  db?.close()
  db = next
  await saveDbBlob(bytes)
  listeners.forEach((l) => l())
}

export function exportBytes(): Uint8Array {
  return getDb().export()
}

// Persist to IndexedDB immediately + notify listeners (debounced sync happens there).
export async function persist(): Promise<void> {
  const bytes = exportBytes()
  await saveDbBlob(bytes)
  setLastLocalSave(new Date().toISOString())
  listeners.forEach((l) => l())
}

// Byte size of the current database (for the storage panel).
export function dbSizeBytes(): number {
  return getDb().export().length
}

// Debounced persist for rapid successive writes.
export function schedulePersist(delay = 400): void {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    void persist()
  }, delay)
}

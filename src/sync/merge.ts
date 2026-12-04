// Three-way, row-level merge of two copies of the database.
//
// Dropbox holds one whole SQLite file. Before this, each device simply uploaded its
// own copy over it (and on open, downloaded Dropbox's copy over its own), so with
// the phone and the laptop both open the last one to save silently erased the
// other's changes — an evening check-in saved on the phone vanished the moment the
// laptop, opened that morning, saved anything at all.
//
// Every table has a single-column primary key (a uid, or meta's key), so the two
// copies can be compared row by row against the BASE: the copy this device last
// agreed with Dropbox on. For each row:
//   - same on both sides            → nothing to do
//   - changed on one side only      → that side's version (an added, edited or
//                                     deleted row all count as "changed")
//   - changed on both sides         → the row with the later updated_at where the
//                                     table has one, otherwise this device's;
//                                     an edit always beats a delete, so a conflict
//                                     never loses data
// The practice list, custom metrics, categories and goals live in `meta`, one row
// per setting, so they merge the same way: per setting, not per list item.
//
// Without a base (the first sync after this shipped, or a device that never synced)
// deletions can't be told from additions, so the merge keeps the union: a row
// deleted on one device may come back once, but nothing logged is lost.
import type { Database } from 'sql.js'

export interface MergeResult {
  // Rows where the merged copy differs from this device's copy — i.e. what came in.
  fromRemote: number
  // Rows where the merged copy differs from Dropbox's — i.e. what still has to go up.
  toRemote: number
  // Both sides changed the same row; resolved as described above.
  conflicts: number
}

type Rows = Map<string, { json: string; values: unknown[] }>

function tableNames(db: Database): string[] {
  const res = db.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
  return res.length ? res[0].values.map((r) => String(r[0])) : []
}

function columns(db: Database, table: string): { names: string[]; pk: string | null } {
  const res = db.exec(`PRAGMA table_info("${table}")`)
  if (!res.length) return { names: [], pk: null }
  const names = res[0].values.map((r) => String(r[1]))
  const pks = res[0].values.filter((r) => Number(r[5]) > 0).map((r) => String(r[1]))
  return { names, pk: pks.length === 1 ? pks[0] : null }
}

function readRows(db: Database | null, table: string, cols: string[], pk: string): Rows {
  const out: Rows = new Map()
  if (!db) return out
  if (!tableNames(db).includes(table)) return out
  // A column a newer build added may be missing from an older base copy.
  const have = new Set(columns(db, table).names)
  const sel = cols.map((c) => (have.has(c) ? `"${c}"` : 'NULL')).join(', ')
  const res = db.exec(`SELECT ${sel} FROM "${table}"`)
  if (!res.length) return out
  const pkIdx = cols.indexOf(pk)
  for (const values of res[0].values) {
    const json = JSON.stringify(values, (_k, v) => (v instanceof Uint8Array ? Array.from(v) : v))
    out.set(String(values[pkIdx]), { json, values })
  }
  return out
}

// Writes the merged result into `local` (a detached copy, not the live database).
// The schema_version row is left alone: it says which build last opened the file,
// and every build sets it on open.
export function mergeInto(local: Database, remote: Database, base: Database | null): MergeResult {
  const result: MergeResult = { fromRemote: 0, toRemote: 0, conflicts: 0 }
  const tables = new Set([...tableNames(local), ...tableNames(remote)])
  for (const table of tables) {
    // Both copies went through openPrepared(), so a table the app knows about exists
    // on both sides; a table only one side has (an unknown, future one) is left as is.
    if (!tableNames(local).includes(table) || !tableNames(remote).includes(table)) continue
    const { names: cols, pk } = columns(local, table)
    if (!pk) continue
    const L = readRows(local, table, cols, pk)
    const R = readRows(remote, table, cols, pk)
    const B = readRows(base, table, cols, pk)
    const updIdx = cols.indexOf('updated_at')
    const ids = new Set([...L.keys(), ...R.keys()])
    for (const id of B.keys()) ids.add(id)

    for (const id of ids) {
      if (table === 'meta' && id === 'schema_version') continue
      const l = L.get(id)
      const r = R.get(id)
      if (l?.json === r?.json) continue
      const b = base ? B.get(id) : undefined
      let take: 'local' | 'remote'
      if (!base) {
        // No ancestor: union. A row only one side has is kept; a row both have
        // differently is a conflict.
        if (!l) take = 'remote'
        else if (!r) take = 'local'
        else take = pickConflict(l.values, r.values, updIdx)
        if (l && r) result.conflicts++
      } else if (l?.json === b?.json) {
        take = 'remote' // only Dropbox's side changed (edited, added or deleted)
      } else if (r?.json === b?.json) {
        take = 'local' // only this device changed it
      } else {
        result.conflicts++
        if (!l) take = 'remote' // deleted here, edited there: keep the edit
        else if (!r) take = 'local' // edited here, deleted there: keep the edit
        else take = pickConflict(l.values, r.values, updIdx)
      }
      if (take === 'local') {
        result.toRemote++
        continue
      }
      result.fromRemote++
      // The merged copy also differs from Dropbox's if a unique index (one check-in
      // per day, one skip per supplement and day) refused Dropbox's row below.
      if (!applyRow(local, table, cols, pk, id, r?.values ?? null)) result.toRemote++
    }
  }
  return result
}

function pickConflict(l: unknown[], r: unknown[], updIdx: number): 'local' | 'remote' {
  if (updIdx < 0) return 'local'
  const lu = l[updIdx]
  const ru = r[updIdx]
  if (typeof lu === 'string' && typeof ru === 'string' && ru > lu) return 'remote'
  return 'local'
}

// Returns false if the row couldn't be written because a unique index already holds
// a different row for the same thing (both devices created, say, a check-in for the
// same day independently). This device's row stays then, and goes up to Dropbox.
function applyRow(db: Database, table: string, cols: string[], pk: string, id: string, values: unknown[] | null): boolean {
  if (values == null) {
    db.run(`DELETE FROM "${table}" WHERE "${pk}" = ?`, [id])
    return true
  }
  const list = cols.map((c) => `"${c}"`).join(', ')
  const marks = cols.map(() => '?').join(', ')
  db.run('SAVEPOINT merge_row')
  try {
    db.run(`DELETE FROM "${table}" WHERE "${pk}" = ?`, [id])
    db.run(`INSERT INTO "${table}" (${list}) VALUES (${marks})`, values as never)
    db.run('RELEASE merge_row')
    return true
  } catch (e) {
    db.run('ROLLBACK TO merge_row')
    db.run('RELEASE merge_row')
    if (e instanceof Error && /UNIQUE/i.test(e.message)) return false
    throw e
  }
}

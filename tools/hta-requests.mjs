#!/usr/bin/env node
// hTA Requests — Mac-side helper for the scheduled pickup (G-17, option b).
//
// Talks to the app's Dropbox folder directly over the Dropbox API, so the
// Dropbox desktop app is not needed. Same merge rules as src/lib/requests.ts:
// every write re-reads requests.json, changes ONE item, and uploads only if the
// file is still at the revision it read (Dropbox "update" mode); a lost race
// re-reads and retries. Nothing here ever deletes a file or touches health.db.
//
// Credentials: {"app_key": "...", "refresh_token": "..."} in
//   ~/Documents/Documents/API Keys/Dropbox hTA.key      (chmod 600, never committed)
// or, for a cloud run, the same JSON in the env var HTA_DROPBOX_KEY.
// This script never prints the token.
//
//   node tools/hta-requests.mjs auth                 one-time sign-in (interactive, in a terminal)
//   node tools/hta-requests.mjs status               is the connection working? counts by status
//   node tools/hta-requests.mjs list                 all requests, newest first (summary)
//   node tools/hta-requests.mjs show <id>            one request as JSON + its screenshots downloaded
//   node tools/hta-requests.mjs answer <id> <working|question|done|declined> "<text>"
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, existsSync, chmodSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { execFileSync } from 'node:child_process'

const KEY_FILE = join(homedir(), 'Documents/Documents/API Keys/Dropbox hTA.key')
const INBOX = join(homedir(), 'Library/Application Support/hTA-requests')
const REMOTE_JSON = '/requests.json'
const STATUSES = ['working', 'question', 'done', 'declined']

const die = (msg, code = 1) => {
  console.error(msg)
  process.exit(code)
}

// ---- credentials ----

function loadCreds() {
  let raw = process.env.HTA_DROPBOX_KEY
  if (!raw) {
    if (!existsSync(KEY_FILE)) die(`Not signed in: ${KEY_FILE} is missing. Run: node tools/hta-requests.mjs auth`)
    raw = readFileSync(KEY_FILE, 'utf8')
  }
  try {
    const j = JSON.parse(raw)
    if (j.app_key && j.refresh_token) return j
  } catch {
    /* fall through */
  }
  die('The Dropbox key file is not in the expected format. Run: node tools/hta-requests.mjs auth')
}

let access = null
async function token() {
  if (access && access.exp > Date.now()) return access.value
  const c = loadCreds()
  const res = await fetch('https://api.dropboxapi.com/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: c.refresh_token, client_id: c.app_key }),
  })
  if (res.status === 400 || res.status === 401) die('Dropbox sign-in has expired or was revoked. Run: node tools/hta-requests.mjs auth')
  if (!res.ok) die(`Dropbox token refresh failed: HTTP ${res.status}`)
  const j = await res.json()
  access = { value: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 }
  return access.value
}

// ---- Dropbox file ops ----

async function getFile(path) {
  const res = await fetch('https://content.dropboxapi.com/2/files/download', {
    method: 'POST',
    headers: { Authorization: `Bearer ${await token()}`, 'Dropbox-API-Arg': JSON.stringify({ path }) },
  })
  if (res.status === 409) return null
  if (!res.ok) die(`Dropbox download failed for ${path}: HTTP ${res.status}`)
  const meta = JSON.parse(res.headers.get('dropbox-api-result') || '{}')
  return { bytes: Buffer.from(await res.arrayBuffer()), rev: meta.rev || null }
}

class Conflict extends Error {}

async function putIfUnchanged(path, bytes, rev) {
  const mode = rev ? { '.tag': 'update', update: rev } : { '.tag': 'add' }
  const res = await fetch('https://content.dropboxapi.com/2/files/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await token()}`,
      'Content-Type': 'application/octet-stream',
      'Dropbox-API-Arg': JSON.stringify({ path, mode, autorename: false, mute: true }),
    },
    body: bytes,
  })
  if (res.status === 409) throw new Conflict()
  if (!res.ok) die(`Dropbox upload failed: HTTP ${res.status}`)
}

async function readDoc() {
  const f = await getFile(REMOTE_JSON)
  if (!f) return { doc: { items: [], updatedAt: 0 }, rev: null, exists: false }
  let doc
  try {
    doc = JSON.parse(f.bytes.toString('utf8'))
  } catch {
    die('requests.json in Dropbox is not valid JSON — left untouched.')
  }
  if (!doc || !Array.isArray(doc.items)) die('requests.json has no items list — left untouched.')
  return { doc, rev: f.rev, exists: true }
}

// ---- commands ----

async function auth() {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  console.log('\nOne-time Dropbox sign-in for the Requests pickup on this Mac.\n')
  console.log('Your Dropbox App key is in the Health Tracker app: Settings → Dropbox sync → "Dropbox app key".')
  console.log('(Or: https://www.dropbox.com/developers/apps → your Health Tracker app → "App key".)\n')
  const appKey = (await rl.question('Paste the App key and press Return: ')).trim()
  if (!/^[a-z0-9]{8,32}$/i.test(appKey)) die('That does not look like a Dropbox App key (letters and digits only).')
  const verifier = randomBytes(48).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const url =
    'https://www.dropbox.com/oauth2/authorize?' +
    new URLSearchParams({ client_id: appKey, response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256', token_access_type: 'offline' })
  console.log('\nOpening Dropbox in your browser. If it does not open, copy this link:\n\n  ' + url + '\n')
  try {
    execFileSync('open', [url])
  } catch {
    /* printed above */
  }
  console.log('In the browser: sign in if asked → Continue → Allow. Dropbox then shows a code.\n')
  const code = (await rl.question('Paste that code here and press Return: ')).trim()
  rl.close()
  const res = await fetch('https://api.dropboxapi.com/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, grant_type: 'authorization_code', client_id: appKey, code_verifier: verifier }),
  })
  if (!res.ok) die(`Dropbox did not accept the code (HTTP ${res.status}). Run auth again — each code works once, for a few minutes.`)
  const j = await res.json()
  if (!j.refresh_token) die('Dropbox returned no long-lived token. Run auth again.')
  writeFileSync(KEY_FILE, JSON.stringify({ app_key: appKey, refresh_token: j.refresh_token }) + '\n', { mode: 0o600 })
  chmodSync(KEY_FILE, 0o600)
  access = { value: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 }
  console.log('\n✓ Signed in. Saved to ' + KEY_FILE + ' (only readable by you).')
  await status()
  console.log('\nAll done — you can close this tab and tell Claude.')
}

async function status() {
  const { doc, exists } = await readDoc()
  if (!exists) return console.log('Connected. No requests.json yet (nothing sent from the app).')
  const n = {}
  for (const it of doc.items) n[it.status] = (n[it.status] || 0) + 1
  console.log('Connected. requests.json: ' + (Object.entries(n).map(([k, v]) => `${v} ${k}`).join(', ') || 'empty'))
}

async function list() {
  const { doc } = await readDoc()
  const rows = doc.items.map((it) => ({
    id: it.id,
    status: it.status,
    created: new Date(it.created).toISOString(),
    messages: (it.msgs || []).length,
    screenshots: (it.msgs || []).reduce((a, m) => a + (m.imgs || []).length, 0),
    first: ((it.msgs || [])[0]?.text || '').split('\n')[0].slice(0, 100),
  }))
  console.log(JSON.stringify(rows, null, 1))
}

async function show(id) {
  const { doc } = await readDoc()
  const it = doc.items.find((x) => x.id === id)
  if (!it) die(`No request with id ${id}`)
  const dir = join(INBOX, id)
  mkdirSync(dir, { recursive: true })
  const files = []
  for (const m of it.msgs || [])
    for (const im of m.imgs || []) {
      if (!im.up) {
        files.push(`(not uploaded yet: ${im.path})`)
        continue
      }
      const local = join(dir, im.path.split('/').pop())
      if (!existsSync(local)) {
        const f = await getFile('/' + im.path)
        if (!f) {
          files.push(`(missing in Dropbox: ${im.path})`)
          continue
        }
        writeFileSync(local, f.bytes)
      }
      files.push(local)
    }
  console.log(JSON.stringify({ item: it, screenshots_on_this_mac: files }, null, 1))
}

async function answer(id, status, text) {
  if (!STATUSES.includes(status)) die(`Status must be one of: ${STATUSES.join(', ')}`)
  if (!text || !text.trim()) die('An answer needs a message text.')
  for (let attempt = 0; attempt < 6; attempt++) {
    const { doc, rev } = await readDoc() // always the freshest copy
    const it = doc.items.find((x) => x.id === id)
    if (!it) die(`No request with id ${id}`)
    const now = Math.max(Date.now(), (it.upd || 0) + 1)
    it.msgs = [...(it.msgs || []), { from: 'claude', at: now, text: text.trim(), imgs: [] }]
    if (status === 'done') delete it.seen // make the badge show the new answer
    it.status = status
    it.upd = now
    doc.updatedAt = Math.max(now, doc.updatedAt || 0)
    try {
      await putIfUnchanged(REMOTE_JSON, Buffer.from(JSON.stringify(doc, null, 1)), rev)
      const later = (it.msgs || []).filter((m) => m.from === 'me')
      console.log(`✓ ${id} → ${status}. His messages on it: ${later.length}.`)
      return
    } catch (e) {
      if (e instanceof Conflict) continue // the phone wrote in between — re-read and apply again
      throw e
    }
  }
  die('Could not write after several tries (the file kept changing). Try again next run.')
}

const [cmd, ...args] = process.argv.slice(2)
const run = { auth, status, list, show: () => show(args[0]), answer: () => answer(args[0], args[1], args.slice(2).join(' ')) }[cmd]
if (!run) die('Usage: node tools/hta-requests.mjs auth | status | list | show <id> | answer <id> <status> "<text>"', 2)
await run()

// The private "requests" repo on GitHub, reached straight from the phone.
//
// Only the Requests tab uses this. Health data stays in Dropbox; the hourly cloud
// pickup works on this repo and on the app's own (public) code, so it never holds
// a sign-in that could open health.db.
//
// Sign-in is a fine-grained token limited to this one repo (Contents: read and
// write), pasted once per device and kept in localStorage like the other keys.
// Contents API semantics this relies on (checked against the real API 2026-12-13):
//   PUT with the wrong `sha`                → 409
//   PUT without `sha` when the file exists  → 422 ("sha" wasn't supplied)
//   GET a missing file, or a repo the token can't see → 404
const REPO = 'Leunammih/health-tracker-requests'
export const REQUESTS_REPO_NAME = 'health-tracker-requests'
const API = `https://api.github.com/repos/${REPO}`
const TOKEN_KEY = 'ht.requests.gh'

// Pre-filled form: no expiry, Contents read+write. Which repository is the one
// thing GitHub doesn't let a link fill in.
export const NEW_TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new?name=Health+Tracker+requests' +
  '&description=Requests+tab+in+the+Health+Tracker+app&target_name=Leunammih&expires_in=none&contents=write'

// The file changed since it was read (or appeared meanwhile): re-read and merge.
export class RequestsConflict extends Error {
  constructor() {
    super('The requests file changed since it was read')
  }
}
// The key is missing, wrong, revoked, or can't do what's needed: he has to act.
export class RequestsAuthError extends Error {}

function token(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}
export const isConnected = () => !!token()
export function disconnect(): void {
  localStorage.removeItem(TOKEN_KEY)
}

async function call(url: string, init: RequestInit = {}, tok = token()): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    cache: 'no-store', // GitHub allows 60s of browser caching, which would hide a fresh answer
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${tok}`, ...init.headers },
  })
  if (res.status === 401) throw new RequestsAuthError("GitHub doesn't accept this key. Copy it again, or make a new one with the link.")
  if (res.status === 403 || res.status === 429) {
    if (res.status === 429 || res.headers.get('x-ratelimit-remaining') === '0' || res.headers.get('retry-after'))
      throw new Error('GitHub is busy, will retry')
    throw new RequestsAuthError(`This key isn't allowed to write to ${REQUESTS_REPO_NAME}. Please make a new one with the link.`)
  }
  return res
}

const noRepo = () =>
  new RequestsAuthError(`This key can't see ${REQUESTS_REPO_NAME}. Make a new one and pick that name under "Only select repositories".`)

// Check a pasted key, then keep it. Throws with a readable reason if it's no good.
export async function connect(pasted: string): Promise<void> {
  const tok = pasted.trim()
  if (!/^[\x21-\x7e]+$/.test(tok)) throw new RequestsAuthError("That doesn't look like a GitHub key. It starts with github_pat_")
  const res = await call(API, {}, tok)
  if (res.status === 404) throw noRepo()
  if (!res.ok) throw new Error(`GitHub answered ${res.status}. Please try again.`)
  localStorage.setItem(TOKEN_KEY, tok)
}

const fileUrl = (path: string) => `${API}/contents${path.split('/').map(encodeURIComponent).join('/')}`

function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

// 404 means "no such file" only if the repo itself is visible.
async function assertRepoVisible(): Promise<void> {
  const res = await call(API)
  if (res.status === 404) throw noRepo()
}

export async function getFile(path: string): Promise<{ bytes: Uint8Array; rev: string } | null> {
  const res = await call(fileUrl(path))
  if (res.status === 404) {
    await assertRepoVisible()
    return null
  }
  if (!res.ok) throw new Error(`GitHub download failed: ${res.status}`)
  const { sha } = (await res.json()) as { sha: string }
  // Content by its sha: works for files over 1 MB too, and can't mix two versions.
  const raw = await call(`${API}/git/blobs/${sha}`, { headers: { Accept: 'application/vnd.github.raw+json' } })
  if (!raw.ok) throw new Error(`GitHub download failed: ${raw.status}`)
  return { bytes: new Uint8Array(await raw.arrayBuffer()), rev: sha }
}

// Names of the files in a folder (empty if the folder doesn't exist yet).
export async function listFolder(path: string): Promise<Set<string>> {
  const res = await call(fileUrl(path))
  if (res.status === 404) {
    await assertRepoVisible()
    return new Set()
  }
  if (!res.ok) throw new Error(`GitHub listing failed: ${res.status}`)
  return new Set(((await res.json()) as { path: string }[]).map((f) => f.path))
}

// `rev` null = only if no such file exists. A lost race throws RequestsConflict.
export async function putFileIfUnchanged(path: string, bytes: Uint8Array, rev: string | null): Promise<void> {
  const res = await call(fileUrl(path), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Requests: update from the app', content: toBase64(bytes), ...(rev ? { sha: rev } : {}) }),
  })
  if (res.status === 409 || res.status === 422) throw new RequestsConflict()
  if (res.status === 404) throw noRepo()
  if (!res.ok) throw new Error(`GitHub upload failed: ${res.status}`)
}

// Write-once files (screenshots, named by request id): already there = fine.
export async function putFileOnce(path: string, bytes: Uint8Array): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await putFileIfUnchanged(path, bytes, null)
    } catch (e) {
      if (!(e instanceof RequestsConflict)) throw e
      if (await getFile(path)) return // an earlier try got through
      if (attempt >= 3) throw e // 409 without the file: another commit landed at the same moment
    }
  }
}

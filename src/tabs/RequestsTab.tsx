// Requests: ask Claude for a change to this app (feature or bug), with screenshots.
// Claude picks up "new" requests on a schedule, builds the change, puts it live
// and answers here. Data + sync: lib/requests.ts.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  STATUS_LABEL,
  addDraftImage,
  closeRequest,
  connectRequests,
  disconnectRequests,
  dropDraftImage,
  getRequests,
  getRequestsSyncInfo,
  imageUrl,
  loadDraft,
  markSeen,
  reopenRequest,
  replyToRequest,
  saveDraft,
  sendRequest,
  subscribeRequests,
  syncRequests,
  type Draft,
  type RequestItem,
} from '../lib/requests'
import { NEW_TOKEN_URL, REQUESTS_REPO_NAME } from '../sync/github'

function useRequests() {
  const d = useSyncExternalStore(subscribeRequests, getRequests)
  const info = useSyncExternalStore(subscribeRequests, getRequestsSyncInfo)
  return { doc: d, info }
}

function Shot({ img, onRemove }: { img: { id: string; path?: string; up?: boolean; w: number; h: number }; onRemove?: () => void }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    void imageUrl(img).then((u) => {
      if (!live) return
      if (u) setSrc(u)
      else setFailed(true)
    })
    return () => {
      live = false
    }
  }, [img.id, img.up])
  return (
    <span className="relative inline-block">
      {src ? (
        <a href={src} target="_blank" rel="noreferrer">
          <img src={src} alt="Screenshot" className="h-24 w-auto max-w-[160px] rounded-lg border border-ink-700 object-cover" style={{ aspectRatio: `${img.w || 3}/${img.h || 4}` }} />
        </a>
      ) : (
        <span className="flex h-24 w-16 items-center justify-center rounded-lg border border-dashed border-ink-600 text-[10px] text-ink-400">
          {failed ? 'not here yet' : '…'}
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          aria-label="Remove screenshot"
          onClick={onRemove}
          className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-ink-900 text-sm text-cream ring-1 ring-ink-600"
        >
          ×
        </button>
      )}
    </span>
  )
}

const fmtDay = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const fmtWhen = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

function RequestCard({ it }: { it: RequestItem }) {
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState('')
  const [emoji, label] = STATUS_LABEL[it.status] ?? ['•', it.status]
  const first = it.msgs[0]?.text || 'Screenshot'
  const title = first.split('\n')[0]
  const closed = it.status === 'closed'
  const finished = it.status === 'done' || it.status === 'declined'
  const attention = it.status === 'question' || (it.status === 'done' && !it.seen)

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next) markSeen(it.id)
  }

  return (
    <div className={`card !p-0 overflow-hidden ${attention ? '!border-brand-500/60' : ''}`} data-rq={it.id}>
      <button type="button" onClick={toggle} className="flex w-full items-start gap-3 px-4 py-3 text-left">
        <span className="pt-0.5 text-lg leading-none">{emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-cream">{title.length > 90 ? title.slice(0, 88) + '…' : title}</span>
          <span className={`block text-xs ${attention ? 'text-brand-500' : 'text-ink-400'}`}>
            {label} · {fmtDay(it.created)}
            {it.msgs.length > 1 ? ` · ${it.msgs.length} messages` : ''}
          </span>
        </span>
        <span className={`pt-1 text-xs text-ink-400 transition ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-ink-700 px-4 py-3">
          {it.msgs.map((m, i) => (
            <div
              key={i}
              className={`rounded-xl px-3 py-2 ${m.from === 'claude' ? 'bg-brand-500/10 border border-brand-600/30' : 'bg-ink-900 border border-ink-700'}`}
            >
              <div className="mb-1 text-[11px] uppercase tracking-wide text-ink-400">
                {m.from === 'claude' ? 'Claude' : 'You'} · {fmtWhen(m.at)}
              </div>
              {m.text && <div className="whitespace-pre-wrap text-sm text-cream">{m.text}</div>}
              {m.imgs.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.imgs.map((im) => (
                    <Shot key={im.id} img={im} />
                  ))}
                </div>
              )}
            </div>
          ))}
          {!closed && (
            <textarea
              rows={2}
              className="field text-sm"
              placeholder={it.status === 'question' ? 'Your answer' : 'Add something, or ask for a change to this'}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
            />
          )}
          <div className="flex gap-2">
            {closed ? (
              <button type="button" className="btn-ghost flex-1 !py-2 text-sm" onClick={() => reopenRequest(it.id)}>
                Reopen
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-primary flex-1 !py-2 text-sm"
                  disabled={!reply.trim()}
                  onClick={() => {
                    replyToRequest(it.id, reply)
                    setReply('')
                  }}
                >
                  Send
                </button>
                <button type="button" className="btn-ghost !py-2 text-sm" onClick={() => closeRequest(it.id)}>
                  {finished ? 'Archive' : 'Withdraw'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// One-time setup per device: a GitHub key that opens only the private requests repo.
function ConnectBox({ problem }: { problem: string }) {
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await connectRequests(key)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setError(/Failed to fetch|Load failed|NetworkError/i.test(msg) ? 'No connection to GitHub right now. Please try again.' : msg)
    }
    setBusy(false)
  }
  return (
    <div className="card space-y-3 !border-brand-500/60" id="rq-connect">
      <div className="font-medium text-cream">Connect this device (once)</div>
      <p className="text-sm text-ink-400">
        Your requests wait in a private folder on GitHub until Claude picks them up. Your health data stays in Dropbox. Until this is
        connected, requests are kept on this device.
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-400">
        <li>
          Open{' '}
          <a className="text-brand-500 underline" href={NEW_TOKEN_URL} target="_blank" rel="noreferrer">
            this GitHub page
          </a>{' '}
          and sign in if asked.
        </li>
        <li>
          Under <strong>Repository access</strong> choose <strong>Only select repositories</strong> and pick{' '}
          <strong>{REQUESTS_REPO_NAME}</strong>.
        </li>
        <li>
          Tap <strong>Generate token</strong> and copy the code (it starts with github_pat_).
        </li>
        <li>Paste it here:</li>
      </ol>
      <input
        id="rq-key"
        type="password"
        autoComplete="off"
        className="field text-sm"
        placeholder="github_pat_…"
        value={key}
        onChange={(e) => setKey(e.target.value)}
      />
      {(error || problem) && <div className="warn-box">{error || problem}</div>}
      <button type="button" className="btn-primary w-full !py-2 text-sm" disabled={!key.trim() || busy} onClick={() => void submit()}>
        {busy ? 'Connecting…' : 'Connect'}
      </button>
    </div>
  )
}

export default function RequestsTab() {
  const { doc, info } = useRequests()
  const [draft, setDraftState] = useState<Draft>(() => loadDraft())
  const [note, setNote] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const ready = !info.needsKey

  // Always update from the latest draft (a screenshot can finish shrinking while
  // he is still typing — a stale copy would drop the newer text).
  const setDraft = (f: (d: Draft) => Draft) => {
    setDraftState((cur) => {
      const next = f(cur)
      saveDraft(next)
      return next
    })
  }

  // Check for answers on open, and every minute while this tab is showing.
  useEffect(() => {
    void syncRequests()
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void syncRequests()
    }, 60_000)
    return () => clearInterval(t)
  }, [])

  const addFiles = async (files: Iterable<File>) => {
    const list = [...files].filter((f) => /^image\//.test(f.type))
    if (!list.length) return
    for (const f of list) {
      try {
        const im = await addDraftImage(f)
        setDraft((d) => ({ ...d, imgs: [...d.imgs, im] }))
      } catch {
        setNote("That file couldn't be read as an image.")
      }
    }
  }

  // Paste screenshots straight into the page (Mac ⌘V; iPhone long-press → Paste in the box).
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.items ?? [])]
        .filter((x) => x.kind === 'file' && /^image\//.test(x.type))
        .map((x) => x.getAsFile())
        .filter((f): f is File => !!f)
      if (files.length) {
        e.preventDefault()
        void addFiles(files)
      }
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  })

  const send = () => {
    if (!draft.text.trim() && !draft.imgs.length) return
    sendRequest(draft)
    setDraft(() => ({ text: '', imgs: [] }))
    setNote(ready ? 'Sent. Claude picks it up on the next check.' : 'Saved on this device. Connect it above so it reaches Claude.')
    setTimeout(() => setNote(''), 6000)
  }

  const open = doc.items.filter((it) => it.status !== 'closed')
  const shut = doc.items.filter((it) => it.status === 'closed')
  const questions = open.filter((it) => it.status === 'question').length

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-serif text-2xl text-cream">Ask Claude for a change</h2>
        <p className="mt-1 text-sm text-ink-400">
          Describe what the Health Tracker should do differently, or what's broken. Add screenshots if they help. Claude checks for new
          requests every hour from 7:00 to 22:00, builds the change, puts it live and answers here.
        </p>
      </div>

      {!ready && <ConnectBox problem={info.message} />}

      <div className="card space-y-3">
        <textarea
          id="rq-text"
          rows={4}
          className="field text-sm"
          placeholder="What should change? You can paste screenshots straight in."
          value={draft.text}
          onChange={(e) => {
            const text = e.target.value
            setDraft((d) => ({ ...d, text }))
          }}
        />
        {draft.imgs.length > 0 && (
          <div className="flex flex-wrap gap-3 pt-1">
            {draft.imgs.map((im) => (
              <Shot
                key={im.id}
                img={im}
                onRemove={() => {
                  void dropDraftImage(im.id)
                  setDraft((d) => ({ ...d, imgs: d.imgs.filter((x) => x.id !== im.id) }))
                }}
              />
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <button type="button" className="btn-ghost !py-2 text-sm" onClick={() => fileRef.current?.click()}>
            📎 Add screenshot
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files) void addFiles(e.target.files)
              e.target.value = ''
            }}
          />
          <button type="button" className="btn-primary flex-1 !py-2 text-sm" disabled={!draft.text.trim() && !draft.imgs.length} onClick={send}>
            Send to Claude
          </button>
        </div>
        {note && <p className="text-xs text-brand-500">{note}</p>}
      </div>

      <div className="flex items-baseline justify-between">
        <h3 className="label !mb-0">
          Your requests{questions ? ` · ${questions} question${questions === 1 ? '' : 's'} for you` : ''}
        </h3>
        {ready && (
          <button type="button" className="text-xs text-ink-400" onClick={() => void syncRequests()}>
            {info.state === 'syncing'
              ? 'Checking…'
              : info.state === 'error'
                ? `⚠︎ ${info.message}`
                : info.at
                  ? `Checked ${new Date(info.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · ↻`
                  : '↻ Check now'}
          </button>
        )}
      </div>

      {open.length ? (
        <div className="space-y-2">
          {open.map((it) => (
            <RequestCard key={it.id} it={it} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-400">Nothing yet.</p>
      )}

      {shut.length > 0 && (
        <div>
          <button type="button" className="label" onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? '▾' : '▸'} Archived · {shut.length}
          </button>
          {showArchived && (
            <div className="mt-2 space-y-2">
              {shut.map((it) => (
                <RequestCard key={it.id} it={it} />
              ))}
            </div>
          )}
        </div>
      )}

      {ready && (
        <p className="text-xs text-ink-400">
          Connected to your private requests folder on GitHub.{' '}
          <button type="button" className="underline" onClick={disconnectRequests}>
            Disconnect this device
          </button>
        </p>
      )}
    </div>
  )
}

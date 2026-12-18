import { useState } from 'react'
import { Cloud, CloudOff, LoaderCircle, RefreshCw } from 'lucide-react'
import { eraseThisDevice, signIn, signOut, signUp, syncConfigured, syncNow, useSyncStatus, type SyncStatus } from './sync'
import { ConfirmDialog } from './Modal'

export function ago(ms?: number) {
  if (!ms) return 'not yet'
  const s = Math.round((Date.now() - ms) / 1000)
  if (s < 45) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return `${Math.round(s / 3600)} h ago`
  return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export function statusText(s: SyncStatus) {
  switch (s.state) {
    case 'syncing': return 'Syncing…'
    case 'offline': return 'Offline. Changes are saved here and will sync when you are back online.'
    case 'error': return `Sync failed: ${s.error}. It will try again shortly.`
    case 'other-account': return 'This device already holds another account’s data, so sync is paused.'
    case 'idle': return `Synced ${ago(s.lastSync)}`
    default: return ''
  }
}

// Small line for the sidebar.
export function SyncBadge() {
  const s = useSyncStatus()
  if (!syncConfigured || s.state === 'off') return null
  const bad = s.state === 'error' || s.state === 'other-account'
  const Icon = s.state === 'syncing' ? LoaderCircle : s.state === 'offline' || bad ? CloudOff : Cloud
  return (
    <div className={`flex items-center justify-center gap-1.5 text-sm lg:justify-start lg:px-4 ${bad ? 'text-over' : 'text-muted'}`} title={statusText(s)}>
      <Icon size={16} className={s.state === 'syncing' ? 'animate-spin' : ''} aria-hidden />
      <span className="hidden lg:inline">{s.state === 'idle' ? `Synced ${ago(s.lastSync)}` : s.state === 'syncing' ? 'Syncing…' : s.state === 'offline' ? 'Offline' : 'Sync problem'}</span>
    </div>
  )
}

export default function SyncCard() {
  const s = useSyncStatus()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  const [erasing, setErasing] = useState(false)

  if (!syncConfigured) {
    return (
      <section className="sheet p-5">
        <h2 className="text-lg">Cloud sync</h2>
        <p className="mt-1 text-sm text-muted">Not set up in this copy of the app. Add the Supabase URL and key to <code>app/.env.local</code> and restart it.</p>
      </section>
    )
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true); setMsg(null)
    try { await fn() } catch (e) { setMsg({ text: e instanceof Error ? e.message : String(e), bad: true }) }
    setBusy(false)
  }
  const ok = /\S+@\S+\.\S+/.test(email) && password.length >= 6

  if (s.state === 'off') {
    return (
      <section className="sheet p-5">
        <h2 className="text-lg">Cloud sync</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Sign in to keep this phone and your other devices in step. Everything still works offline.</p>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ok) run(() => signIn(email.trim(), password)) }}>
          <label className="block"><span className="label">Email</span>
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" /></label>
          <label className="block"><span className="label">Password (at least 6 characters)</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="field" /></label>
          <div className="flex flex-wrap gap-2 pt-1">
            <button disabled={!ok || busy} className="btn btn-main disabled:opacity-40">Sign in</button>
            <button type="button" disabled={!ok || busy} className="btn btn-plain disabled:opacity-40"
              onClick={() => run(async () => {
                const mustConfirm = await signUp(email.trim(), password)
                if (mustConfirm) setMsg({ text: 'Account created. Open the link in the email we sent, then sign in here.' })
              })}>Create account</button>
          </div>
        </form>
        {msg && <p role="status" className={`mt-3 ${msg.bad ? 'text-over' : 'text-gain'}`}>{msg.text}</p>}
      </section>
    )
  }

  const bad = s.state === 'error' || s.state === 'other-account'
  return (
    <section className="sheet p-5">
      <h2 className="text-lg">Cloud sync</h2>
      <p className="mt-1 text-sm text-muted">Signed in as <b className="font-semibold text-ink">{s.email}</b></p>
      <p role="status" className={`mt-3 flex items-start gap-2 ${bad ? 'text-over' : s.state === 'idle' ? 'text-gain' : 'text-muted'}`}>
        <i className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${bad ? 'bg-bad' : s.state === 'idle' ? 'bg-ok' : 'bg-late'}`} aria-hidden />{statusText(s)}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {s.state === 'other-account' ? (
          <button onClick={() => setErasing(true)} className="btn btn-main">Erase this device and sync</button>
        ) : (
          <button disabled={s.state === 'syncing'} onClick={() => void syncNow()} className="btn btn-main disabled:opacity-60">
            <RefreshCw size={18} className={s.state === 'syncing' ? 'animate-spin' : ''} aria-hidden />Sync now
          </button>
        )}
        <button disabled={busy} onClick={() => run(signOut)} className="btn btn-plain">Sign out</button>
      </div>
      {msg && <p role="status" className="mt-3 text-over">{msg.text}</p>}
      {erasing && (
        <ConfirmDialog title="Erase this device?" action="Erase and sync"
          body="Everything stored on this device is deleted, then your account’s data is downloaded. Download a backup first if you need anything from here."
          onClose={() => setErasing(false)} onConfirm={() => void eraseThisDevice()} />
      )}
    </section>
  )
}

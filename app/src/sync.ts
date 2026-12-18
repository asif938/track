import { useSyncExternalStore } from 'react'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { CHANGED, db, KIND_TABLE, markFromSync, type Kind } from './db'

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const syncConfigured = !!(URL_ && KEY)
let client: SupabaseClient | null = syncConfigured ? createClient(URL_!, KEY!) : null
export const supabase = () => client

// ---- status, readable from React ----
export type SyncState = 'off' | 'idle' | 'syncing' | 'offline' | 'error' | 'other-account'
// auth: 'loading' until we know; 'recovery' after opening a password-reset link
export type AuthState = 'loading' | 'in' | 'out' | 'recovery'
export interface SyncStatus { state: SyncState; auth: AuthState; email?: string; lastSync?: number; error?: string }
// A signed-in session is kept in localStorage. Offline, an expired token cannot be refreshed,
// but the person is still signed in on this device and must not be sent to the login page.
const storedSession = () => Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
let status: SyncStatus = { state: 'off', auth: syncConfigured ? (storedSession() ? 'in' : 'loading') : 'in' }
const listeners = new Set<() => void>()
function setStatus(s: Partial<SyncStatus>) { status = { ...status, ...s }; listeners.forEach((l) => l()) }
export const useSyncStatus = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => status)

const KINDS: Kind[] = ['account', 'tx', 'budget'] // accounts first, so entries never arrive before their account
const PAGE = 500
const pk = (kind: Kind) => (kind === 'budget' ? 'key' : 'id')
const getMeta = async <T>(k: string) => (await db.meta.get(k))?.v as T | undefined
const setMeta = (k: string, v: unknown) => db.meta.put({ k, v })

interface Remote { id: string; data: Record<string, unknown> | null; deleted: boolean; updated_at: number; synced_at: string }

// ---- one round: take what changed elsewhere, then send what changed here ----
let running: Promise<void> | null = null
let again = false

export function syncNow(): Promise<void> {
  if (running) { again = true; return running }
  running = round().finally(() => {
    running = null
    if (again) { again = false; void syncNow() }
  })
  return running
}

async function round() {
  if (!client) return setStatus({ state: 'off' })
  const { data: { session } } = await client.auth.getSession()
  if (!session) return setStatus({ state: 'off' })
  setStatus({ email: session.user.email })
  if (!navigator.onLine) return setStatus({ state: 'offline' })

  // never mix two people's data: this device belongs to whoever synced it first
  const owner = await getMeta<string>('owner')
  if (owner && owner !== session.user.id) return setStatus({ state: 'other-account' })

  setStatus({ state: 'syncing', error: undefined })
  try {
    for (const kind of KINDS) await pull(client, kind)
    for (const kind of KINDS) await push(client, session.user.id, kind)
    await setMeta('owner', session.user.id)
    const lastSync = Date.now()
    await setMeta('lastSync', lastSync)
    setStatus({ state: 'idle', lastSync })
  } catch (e) {
    setStatus({ state: navigator.onLine ? 'error' : 'offline', error: e instanceof Error ? e.message : String(e) })
  }
}

async function pull(c: SupabaseClient, kind: Kind) {
  const cursorKey = `cursor:${kind}`
  const cursor = (await getMeta<string>(cursorKey)) ?? '1970-01-01T00:00:00Z'
  // look a few seconds back: a write that was still committing last time can land just behind the cursor
  let since = new Date(new Date(cursor).getTime() - 5000).toISOString()
  for (;;) {
    const { data, error } = await c.from('records').select('id,data,deleted,updated_at,synced_at')
      .eq('kind', kind).gt('synced_at', since).order('synced_at').limit(PAGE)
    if (error) throw new Error(error.message)
    const rows = data as Remote[]
    if (rows.length) {
      await apply(kind, rows)
      since = rows[rows.length - 1].synced_at
      if (since > cursor) await setMeta(cursorKey, since)
    }
    if (rows.length < PAGE) return
  }
}

async function apply(kind: Kind, rows: Remote[]) {
  const table = KIND_TABLE[kind] as unknown as import('dexie').Table<Record<string, unknown>, string>
  await db.transaction('rw', table, db.tombstones, async () => {
    markFromSync()
    for (const r of rows) {
      const local = await table.get(r.id)
      const tomb = await db.tombstones.get(`${kind}:${r.id}`)
      const mine = Math.max((local?.updatedAt as number | undefined) ?? -1, tomb?.updatedAt ?? -1)
      if (Number(r.updated_at) <= mine) continue // what this device has is newer (or the same)
      if (r.deleted) {
        if (local) await table.delete(r.id)
      } else {
        await table.put({ ...r.data, [pk(kind)]: r.id, updatedAt: Number(r.updated_at), dirty: 0 })
      }
      if (tomb) await db.tombstones.delete(tomb.key)
    }
  })
}

async function push(c: SupabaseClient, userId: string, kind: Kind) {
  const table = KIND_TABLE[kind] as unknown as import('dexie').Table<Record<string, unknown>, string>
  const rows = await table.where('dirty').equals(1).toArray()
  const tombs = await db.tombstones.where('kind').equals(kind).toArray()
  const records = [
    ...rows.map(({ dirty: _d, updatedAt, ...data }) => ({ user_id: userId, kind, id: data[pk(kind)] as string, data, deleted: false, updated_at: updatedAt as number })),
    ...tombs.map((t) => ({ user_id: userId, kind, id: t.id, data: null, deleted: true, updated_at: t.updatedAt })),
  ]
  for (let i = 0; i < records.length; i += PAGE) {
    const { error } = await c.from('records').upsert(records.slice(i, i + PAGE), { onConflict: 'user_id,kind,id' })
    if (error) throw new Error(error.message)
  }
  if (!records.length) return
  // clear the flag only if nothing changed again while we were sending
  await db.transaction('rw', table, db.tombstones, async () => {
    markFromSync()
    for (const r of rows) {
      const id = r[pk(kind)] as string
      const cur = await table.get(id)
      if (cur && cur.updatedAt === r.updatedAt) await table.update(id, { dirty: 0 })
    }
    for (const t of tombs) {
      const cur = await db.tombstones.get(t.key)
      if (cur && cur.updatedAt === t.updatedAt) await db.tombstones.delete(t.key)
    }
  })
}

// ---- when to sync ----
let started = false
export function startSync() {
  if (started || !client) return
  started = true
  getMeta<number>('lastSync').then((lastSync) => setStatus({ lastSync }))
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') return setStatus({ auth: 'recovery', email: session?.user.email })
    if (session) {
      if (status.auth !== 'recovery') setStatus({ auth: 'in', email: session.user.email })
      // run outside the auth callback; calling Supabase from inside it can stall
      setTimeout(() => void syncNow(), 0)
    } else if (event === 'SIGNED_OUT' || !storedSession()) {
      setStatus({ state: 'off', auth: 'out', email: undefined })
    }
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  window.addEventListener(CHANGED, () => { clearTimeout(timer); timer = setTimeout(() => void syncNow(), 1500) })
  window.addEventListener('online', () => void syncNow())
  window.addEventListener('offline', () => { if (status.state !== 'off') setStatus({ state: 'offline' }) })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void syncNow() })
  setInterval(() => { if (!document.hidden) void syncNow() }, 60_000)
}

// ---- account actions ----
export async function signIn(email: string, password: string) {
  const { error } = await client!.auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.message)
}
export async function signUp(email: string, password: string) {
  const { data, error } = await client!.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
  if (error) throw new Error(error.message)
  return !data.session // true when the email has to be confirmed first
}
export async function signOut() {
  // scope 'local' works offline too; it only forgets the session on this device
  await client!.auth.signOut({ scope: 'local' })
  setStatus({ state: 'off', auth: 'out', email: undefined })
}
export async function sendReset(email: string) {
  const { error } = await client!.auth.resetPasswordForEmail(email, { redirectTo: location.origin })
  if (error) throw new Error(error.message)
}
export async function setNewPassword(password: string) {
  const { error } = await client!.auth.updateUser({ password })
  if (error) throw new Error(error.message)
  setStatus({ auth: 'in' })
}

// Wipes this device (not the cloud) and reloads with the starter accounts.
export async function eraseThisDevice() {
  await db.delete()
  location.reload()
}

if (import.meta.env.DEV) {
  // lets the browser test swap in a fake server
  ;(window as unknown as Record<string, unknown>).__trackSync = { setClient: (c: SupabaseClient) => { client = c }, syncNow, getStatus: () => status, db }
}

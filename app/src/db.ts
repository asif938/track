import Dexie, { type Table, type Transaction } from 'dexie'

export type SpaceId = 'main' | 'personal'
export type AccountType = 'bank' | 'mobile' | 'cash' | 'card'
export type TxType = 'income' | 'expense' | 'transfer'

// Every synced row carries when it last changed and whether the server has seen that change.
interface SyncFields {
  updatedAt?: number // ms; the newest change wins when two devices edit the same row
  dirty?: 0 | 1 // 1 = changed here and not yet sent
}

export interface Account extends SyncFields {
  id: string
  spaceId: SpaceId
  name: string
  type: AccountType
  opening: number // paisa
}

export interface Tx extends SyncFields {
  id: string
  spaceId: SpaceId
  accountId: string
  type: TxType
  dir?: 'in' | 'out' // transfer legs only
  amount: number // paisa, always positive
  date: string // YYYY-MM-DD
  category?: string
  note?: string
  linkId?: string // pairs the two legs of a transfer
  crossSpace?: boolean
  createdAt?: number // keeps same-day entries in the order they were added
}

export interface Budget extends SyncFields {
  key: string // `${spaceId}:${category}`
  spaceId: SpaceId
  category: string
  limit: number // paisa
}

export type Kind = 'account' | 'tx' | 'budget'
export interface Tombstone { key: string; kind: Kind; id: string; updatedAt: number } // a deletion waiting to be sent
interface Meta { k: string; v: unknown }

class TrackDB extends Dexie {
  accounts!: Table<Account, string>
  txs!: Table<Tx, string>
  budgets!: Table<Budget, string>
  tombstones!: Table<Tombstone, string>
  meta!: Table<Meta, string>
  constructor() {
    super('track-cloud')
    this.version(1).stores({
      accounts: 'id, spaceId, dirty',
      txs: 'id, spaceId, accountId, date, linkId, dirty',
      budgets: 'key, spaceId, dirty',
      tombstones: 'key, kind',
      meta: 'k',
    })
  }
}

export const db = new TrackDB()
// the pre-sync test database is no longer used
Dexie.delete('track').catch(() => {})

// ---- change tracking ----
// Writes made by the sync engine are flagged on their transaction so they are not sent back.
type Flagged = Transaction & { fromSync?: boolean }
export const markFromSync = () => { (Dexie.currentTransaction as Flagged).fromSync = true }
const fromSync = (t: Transaction) => !!(t as Flagged).fromSync

export const CHANGED = 'track:changed'
const announce = () => setTimeout(() => window.dispatchEvent(new Event(CHANGED)), 0)

for (const table of [db.accounts, db.txs, db.budgets] as Table<SyncFields & { createdAt?: number }, string>[]) {
  table.hook('creating', (_pk, obj, trans) => {
    if (fromSync(trans)) return
    // starter accounts are stamped 0 so a real edit from any other device always beats them
    obj.updatedAt = obj.updatedAt === 0 ? 0 : Date.now()
    obj.dirty = 1
    if (table === db.txs && !obj.createdAt) obj.createdAt = Date.now()
    announce()
  })
  table.hook('updating', (_mods, _pk, _obj, trans) => {
    if (fromSync(trans)) return
    announce()
    return { updatedAt: Date.now(), dirty: 1 }
  })
}

export const KIND_TABLE = { account: db.accounts, tx: db.txs, budget: db.budgets } as const

// Deletes and remembers the deletion so other devices learn about it. Call inside a transaction with db.tombstones.
async function removeRows(kind: Kind, ids: string[]) {
  if (!ids.length) return
  await (KIND_TABLE[kind] as Table<unknown, string>).bulkDelete(ids)
  const now = Date.now()
  await db.tombstones.bulkPut(ids.map((id) => ({ key: `${kind}:${id}`, kind, id, updatedAt: now })))
  announce()
}

export const SPACES: { id: SpaceId; label: string }[] = [
  { id: 'main', label: 'Main' },
  { id: 'personal', label: 'Personal' },
]

export const CATEGORIES = {
  expense: ['Food', 'Transport', 'Bills', 'Rent', 'Shopping', 'Health', 'Cashout fee', 'Other'],
  income: ['Salary', 'Side income', 'Other'],
}

// Fixed ids, so two devices that both start fresh end up with the same five accounts, not ten.
export function seedIfEmpty() {
  // single rw transaction so React StrictMode's double call cannot seed twice
  return db.transaction('rw', db.accounts, db.tombstones, async () => {
    if ((await db.accounts.count()) > 0 || (await db.tombstones.where('kind').equals('account').count()) > 0) return
    const base = { opening: 0, updatedAt: 0 }
    await db.accounts.bulkAdd([
      { ...base, id: 'seed-main-bank', spaceId: 'main', name: 'Main Bank', type: 'bank' },
      { ...base, id: 'seed-main-bkash', spaceId: 'main', name: 'bKash', type: 'mobile' },
      { ...base, id: 'seed-main-cash', spaceId: 'main', name: 'Cash', type: 'cash' },
      { ...base, id: 'seed-personal-cash', spaceId: 'personal', name: 'Personal Cash', type: 'cash' },
      { ...base, id: 'seed-personal-card', spaceId: 'personal', name: 'Card Bank', type: 'card' },
    ])
  })
}

export async function addAccount(spaceId: SpaceId, name: string, type: AccountType) {
  await db.accounts.add({ id: newId(), spaceId, name, type, opening: 0 })
}

export async function deleteAccount(id: string) {
  await db.transaction('rw', db.accounts, db.tombstones, () => removeRows('account', [id]))
}

// ---- money helpers (stored as integer paisa) ----
export const toPaisa = (taka: string | number) => Math.round(Number(taka) * 100)
export const fmt = (paisa: number) =>
  (paisa / 100).toLocaleString('en-IN', { minimumFractionDigits: paisa % 100 ? 2 : 0, maximumFractionDigits: 2 })

export function signed(t: Tx): number {
  if (t.type === 'income') return t.amount
  if (t.type === 'expense') return -t.amount
  return t.dir === 'in' ? t.amount : -t.amount
}

export function balanceOf(a: Account, txs: Tx[]): number {
  return txs.reduce((s, t) => (t.accountId === a.id ? s + signed(t) : s), a.opening)
}

export const today = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// ---- writes ----
interface AddInput {
  spaceId: SpaceId
  accountId: string
  type: TxType
  amount: number
  date: string
  category?: string
  note?: string
  toAccountId?: string // transfer
  fee?: number // paisa, transfer only, charged to source account
}

export async function addTx(i: AddInput) {
  await db.transaction('rw', db.txs, db.accounts, async () => {
    if (i.type !== 'transfer') {
      await db.txs.add({
        id: newId(), spaceId: i.spaceId, accountId: i.accountId, type: i.type, amount: i.amount,
        date: i.date, category: i.category, note: i.note,
      })
      return
    }
    const to = await db.accounts.get(i.toAccountId!)
    if (!to) throw new Error('Destination account missing')
    const linkId = newId()
    const crossSpace = to.spaceId !== i.spaceId
    await db.txs.add({
      id: newId(), spaceId: i.spaceId, accountId: i.accountId, type: 'transfer', dir: 'out',
      amount: i.amount, date: i.date, note: i.note, linkId, crossSpace,
    })
    await db.txs.add({
      id: newId(), spaceId: to.spaceId, accountId: to.id, type: 'transfer', dir: 'in',
      amount: i.amount, date: i.date, note: i.note, linkId, crossSpace,
    })
    if (i.fee && i.fee > 0) {
      await db.txs.add({
        id: newId(), spaceId: i.spaceId, accountId: i.accountId, type: 'expense', amount: i.fee,
        date: i.date, category: 'Cashout fee', note: i.note, linkId,
      })
    }
  })
}

// deleting any leg of a transfer removes the whole group (both legs + fee)
export async function deleteTx(t: Tx) {
  await db.transaction('rw', db.txs, db.tombstones, async () => {
    const ids = t.linkId && t.type === 'transfer' ? (await db.txs.where('linkId').equals(t.linkId).primaryKeys()) : [t.id]
    await removeRows('tx', ids)
  })
}

// ---- budgets & salary cycle ----
export async function setBudget(spaceId: SpaceId, category: string, limit: number) {
  const key = `${spaceId}:${category}`
  if (limit > 0) await db.budgets.put({ key, spaceId, category, limit })
  else await db.transaction('rw', db.budgets, db.tombstones, () => removeRows('budget', [key]))
}
const pad2 = (n: number) => String(n).padStart(2, '0')
export const ymd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export interface Cycle { start: string; end: string; label: string }

// offset 0 = current cycle, -1 = previous, ...
export function cycleRange(offset: number, salaryDay: number): Cycle {
  const now = new Date()
  let m = now.getMonth() + offset
  if (now.getDate() < salaryDay) m -= 1
  const s = new Date(now.getFullYear(), m, salaryDay)
  const e = new Date(now.getFullYear(), m + 1, salaryDay - 1)
  const label =
    salaryDay === 1
      ? `${MON[s.getMonth()]} ${s.getFullYear()}`
      : `${s.getDate()} ${MON[s.getMonth()]} - ${e.getDate()} ${MON[e.getMonth()]}${e.getFullYear() !== s.getFullYear() ? ' ' + e.getFullYear() : ''}`
  return { start: ymd(s), end: ymd(e), label }
}

export const inCycle = (t: Tx, c: Cycle) => t.date >= c.start && t.date <= c.end

export function sumBy(txs: Tx[], type: 'income' | 'expense') {
  const m = new Map<string, number>()
  for (const t of txs) if (t.type === type) {
    const k = t.category || 'Other'
    m.set(k, (m.get(k) ?? 0) + t.amount)
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}

export const getSalaryDay = () => Number(localStorage.getItem('salaryDay')) || 1

// ---- phase 3: backup, restore, CSV, edit ----
export async function exportAll() {
  return {
    app: 'track',
    version: 2,
    exportedAt: new Date().toISOString(),
    salaryDay: getSalaryDay(),
    accounts: await db.accounts.toArray(),
    // ids are strings from version 2 on
    txs: await db.txs.toArray(),
    budgets: await db.budgets.toArray(),
  }
}

// Replaces ALL current data with the backup. Validates shape first so a bad file changes nothing.
export async function importAll(data: unknown) {
  const d = data as Awaited<ReturnType<typeof exportAll>>
  if (!d || d.app !== 'track' || !Array.isArray(d.accounts) || !Array.isArray(d.txs) || !Array.isArray(d.budgets)) {
    throw new Error('This is not a Track backup file.')
  }
  const ok = d.accounts.every((a) => typeof a.id === 'string' && a.name && (a.spaceId === 'main' || a.spaceId === 'personal') && Number.isFinite(a.opening)) &&
    d.txs.every((t) => typeof t.id === 'string' && typeof t.accountId === 'string' && Number.isInteger(t.amount) && typeof t.date === 'string' && ['income', 'expense', 'transfer'].includes(t.type))
  if (!ok) throw new Error('Backup file is damaged.')
  // fresh timestamps, so the restored copy wins over older versions on other devices
  const clean = <T extends SyncFields>(rows: T[]) => rows.map(({ updatedAt: _u, dirty: _d, ...r }) => r as T)
  await db.transaction('rw', [db.accounts, db.txs, db.budgets, db.tombstones], async () => {
    const keep = (rows: { id?: string; key?: string }[]) => new Set(rows.map((r) => r.id ?? r.key))
    const a = keep(d.accounts), t = keep(d.txs), b = keep(d.budgets)
    await removeRows('tx', (await db.txs.toCollection().primaryKeys()).filter((k) => !t.has(k)))
    await removeRows('account', (await db.accounts.toCollection().primaryKeys()).filter((k) => !a.has(k)))
    await removeRows('budget', (await db.budgets.toCollection().primaryKeys()).filter((k) => !b.has(k)))
    await db.accounts.clear(); await db.txs.clear(); await db.budgets.clear()
    await db.tombstones.bulkDelete([...a].map((k) => 'account:' + k).concat([...t].map((k) => 'tx:' + k), [...b].map((k) => 'budget:' + k)))
    await db.accounts.bulkAdd(clean(d.accounts))
    await db.txs.bulkAdd(clean(d.txs))
    await db.budgets.bulkAdd(clean(d.budgets))
  })
  if (d.salaryDay) localStorage.setItem('salaryDay', String(d.salaryDay))
}

export async function toCsv(): Promise<string> {
  const [accs, txs] = await Promise.all([db.accounts.toArray(), db.txs.orderBy('date').toArray()])
  const name = (id: string) => accs.find((a) => a.id === id)?.name ?? ''
  const q = (v: string | number | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['Date', 'Space', 'Account', 'Type', 'Direction', 'Category', 'Amount', 'Note']
  const rows = txs.map((t) => [t.date, t.spaceId, name(t.accountId), t.type, t.dir ?? '', t.category ?? '', t.amount / 100, t.note ?? ''].map(q).join(','))
  return '﻿' + [head.map(q).join(','), ...rows].join('\n')
}

export function download(filename: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

interface EditInput { amount: number; date: string; note?: string; accountId?: string; category?: string }

export async function updateTx(t: Tx, e: EditInput) {
  await db.transaction('rw', db.txs, async () => {
    if (t.linkId && t.type === 'transfer') {
      // transfer group: amount changes only on the two transfer legs; date/note follow every leg (incl. fee)
      const legs = await db.txs.where('linkId').equals(t.linkId).toArray()
      for (const l of legs) {
        await db.txs.update(l.id, {
          date: e.date, note: e.note,
          ...(l.type === 'transfer' ? { amount: e.amount } : {}),
        })
      }
    } else {
      await db.txs.update(t.id, { amount: e.amount, date: e.date, note: e.note, accountId: e.accountId ?? t.accountId, category: e.category ?? t.category })
    }
  })
}

// randomUUID only exists on https and localhost; getRandomValues also works when testing over Wi-Fi
export function newId() {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const sumType = (txs: Tx[], type: 'income' | 'expense') =>
  txs.reduce((s, t) => (t.type === type ? s + t.amount : s), 0)

export const newestFirst = (txs: Tx[]) =>
  [...txs].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0))

export function dayLabel(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  const diff = Math.round((new Date(today() + 'T00:00').getTime() - new Date(y, m - 1, d).getTime()) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return `${d} ${MON[m - 1]}${y === new Date().getFullYear() ? '' : ' ' + y}`
}

export function txTitle(t: Tx) {
  if (t.type !== 'transfer') return t.category || (t.type === 'income' ? 'Income' : 'Expense')
  if (t.crossSpace) {
    const other = t.spaceId === 'main' ? 'Personal' : 'Main'
    return t.dir === 'in' ? `From ${other}` : `To ${other}`
  }
  return t.dir === 'in' ? 'Transfer in' : 'Transfer out'
}

import { useState } from 'react'
import { Search } from 'lucide-react'
import { dayLabel, fmt, newestFirst, sumType, txTitle, type Account, type Tx, type TxType } from './db'
import TxRow from './TxRow'

export default function TxList({ accounts, txs, onEdit }: { accounts: Account[]; txs: Tx[]; onEdit: (t: Tx) => void }) {
  const [filter, setFilter] = useState<'all' | TxType>('all')
  const [accId, setAccId] = useState('')
  const [query, setQuery] = useState('')
  const nameOf = (id: string) => accounts.find((a) => a.id === id)?.name ?? '?'
  const q = query.trim().toLowerCase()
  const rows = newestFirst(txs).filter((t) =>
    (filter === 'all' || t.type === filter) && (!accId || t.accountId === accId) &&
    (!q || `${txTitle(t)} ${t.note ?? ''} ${nameOf(t.accountId)} ${t.amount / 100}`.toLowerCase().includes(q)))
  const days: [string, Tx[]][] = []
  for (const t of rows) {
    const last = days[days.length - 1]
    if (last?.[0] === t.date) last[1].push(t)
    else days.push([t.date, [t]])
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,1fr)_160px_180px]">
        <div className="relative col-span-2 md:col-span-1">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" aria-label="Search entries" placeholder="Search notes, categories, amounts" value={query} onChange={(e) => setQuery(e.target.value)} className="field" style={{ paddingLeft: 44 }} />
        </div>
        <select aria-label="Type" value={filter} onChange={(e) => setFilter(e.target.value as 'all' | TxType)} className="field">
          <option value="all">All types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
          <option value="transfer">Transfer</option>
        </select>
        <select aria-label="Account" value={accId} onChange={(e) => setAccId(e.target.value)} className="field">
          <option value="">All accounts</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>

      {rows.length === 0 && (
        <p className="sheet p-5 text-muted">{txs.length === 0 ? 'Nothing recorded yet. Add an income or expense to start.' : 'No entries match. Try a different search or filter.'}</p>
      )}
      {days.map(([date, list]) => {
        const spent = sumType(list, 'expense')
        return (
          <section key={date} className="lg:grid lg:grid-cols-[150px_minmax(0,1fr)] lg:gap-5">
            <div className="mb-2 flex items-baseline justify-between px-1 lg:block lg:pt-3">
              <h2 className="text-lg">{dayLabel(date)}</h2>
              {spent > 0 && <div className="money text-sm text-muted">{fmt(spent)} spent</div>}
            </div>
            <div className="sheet divide-y divide-line overflow-hidden">
              {list.map((t) => <TxRow key={t.id} t={t} accountName={nameOf(t.accountId)} onClick={() => onEdit(t)} />)}
            </div>
          </section>
        )
      })}
    </div>
  )
}

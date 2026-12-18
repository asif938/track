import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CATEGORIES, cycleRange, db, fmt, inCycle, setBudget, sumBy, type SpaceId, type Tx } from './db'
import { categoryLook } from './icons'
import Chip from './Chip'
import CycleNav from './CycleNav'
import { AmountDialog } from './Modal'

export default function Budget({ space, txs, salaryDay }: { space: SpaceId; txs: Tx[]; salaryDay: number }) {
  const [offset, setOffset] = useState(0)
  const [editing, setEditing] = useState<string | null>(null)
  const cycle = cycleRange(offset, salaryDay)
  const budgets = useLiveQuery(() => db.budgets.where('spaceId').equals(space).toArray(), [space], [])
  const spent = new Map(sumBy(txs.filter((t) => inCycle(t, cycle)), 'expense'))
  const limitOf = (c: string) => budgets.find((b) => b.category === c)?.limit ?? 0
  const withLimit = CATEGORIES.expense.filter((c) => limitOf(c) > 0)
  const without = CATEGORIES.expense.filter((c) => !limitOf(c))
  const totalLimit = withLimit.reduce((s, c) => s + limitOf(c), 0)
  const totalSpent = withLimit.reduce((s, c) => s + (spent.get(c) ?? 0), 0)
  const left = totalLimit - totalSpent

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="grid min-w-0 gap-5 md:grid-cols-2 lg:sticky lg:top-6 lg:grid-cols-1">
        <div><CycleNav cycle={cycle} offset={offset} setOffset={setOffset} /></div>
        <section className="sheet p-5">
          {totalLimit > 0 ? (
            <>
              <div className="text-muted">{left < 0 ? 'Over budget by' : 'Left to spend'}</div>
              <div className={`money text-4xl font-bold ${left < 0 ? 'text-over' : ''}`}>৳{fmt(Math.abs(left))}</div>
              <div className="money text-muted">৳{fmt(totalSpent)} spent of ৳{fmt(totalLimit)}</div>
            </>
          ) : (
            <p className="text-muted">Pick a category and set a limit. The same limit applies to every period.</p>
          )}
        </section>
      </div>

      <div className="min-w-0 space-y-5">
        {withLimit.length > 0 && (
          <ul className="sheet divide-y divide-line overflow-hidden">
            {withLimit.map((c) => {
              const lim = limitOf(c)
              const sp = spent.get(c) ?? 0
              const pct = sp / lim
              const [bar, text, status] = pct > 1 ? ['bg-bad', 'text-over', ''] : pct > 0.8 ? ['bg-late', 'text-warn', 'Close to limit'] : ['bg-ok', 'text-gain', 'On track']
              return (
                <li key={c}>
                  <button onClick={() => setEditing(c)} className="block w-full px-4 py-4 text-left hover:bg-desk/60">
                    <span className="flex items-center gap-3">
                      <Chip look={categoryLook(c)} />
                      <span className="flex-1 font-medium">{c}</span>
                      <span className="money"><b className="font-semibold">৳{fmt(sp)}</b> <span className="text-muted">of {fmt(lim)}</span></span>
                    </span>
                    <span className="mt-3 block h-3 overflow-hidden rounded-full bg-desk"><span className={`block h-full rounded-full ${bar}`} style={{ width: `${Math.min(100, pct * 100)}%` }} /></span>
                    <span className={`money mt-1.5 flex items-center gap-2 text-sm font-medium ${text}`}><i className={`h-2.5 w-2.5 rounded-full ${bar}`} aria-hidden />{pct > 1 ? `Over by ৳${fmt(sp - lim)}` : `${status}, ` + `৳${fmt(lim - sp)} left`}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {without.length > 0 && (
          <section>
            <h2 className="mb-2 px-1 text-lg">No limit set</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {without.map((c) => {
                  return (
                  <li key={c}>
                    <button onClick={() => setEditing(c)} className="sheet flex min-h-16 w-full items-center gap-3 px-3 pr-5 text-left hover:bg-white">
                      <Chip look={categoryLook(c)} />
                      <span className="flex-1">{c}{spent.has(c) && <span className="money block text-sm text-muted">৳{fmt(spent.get(c)!)} spent</span>}</span>
                      <span className="font-semibold text-cover">Set limit</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>

      {editing && (
        <AmountDialog title={`${editing} limit`} label="Most you want to spend per period (৳)" initial={limitOf(editing)}
          onClose={() => setEditing(null)}
          onRemove={limitOf(editing) ? () => { setBudget(space, editing, 0); setEditing(null) } : undefined}
          onSave={(v) => { setBudget(space, editing, v); setEditing(null) }} />
      )}
    </div>
  )
}

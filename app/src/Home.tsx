import { useState } from 'react'
import { balanceOf, cycleRange, dayLabel, fmt, inCycle, newestFirst, sumType, type Account, type SpaceId, type Tx } from './db'
import { ACCOUNT_LOOK } from './icons'
import Chip from './Chip'
import { TxForm } from './AddSheet'
import TxRow from './TxRow'

interface Props {
  space: SpaceId; accounts: Account[]; allAccounts: Account[]; txs: Tx[]; salaryDay: number
  onSeeAll: () => void; onAccounts: () => void; onEdit: (t: Tx) => void
}

function greeting() {
  const h = new Date().getHours()
  return h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : 'Good evening'
}

export default function Home({ space, accounts, allAccounts, txs, salaryDay, onSeeAll, onAccounts, onEdit }: Props) {
  const [formKey, setFormKey] = useState(0)
  const total = accounts.reduce((s, a) => s + balanceOf(a, txs), 0)
  const cycle = cycleRange(0, salaryDay)
  const current = txs.filter((t) => inCycle(t, cycle))
  const income = sumType(current, 'income')
  const expense = sumType(current, 'expense')
  const recent = newestFirst(txs).slice(0, 6)
  const nameOf = (id: string) => accounts.find((a) => a.id === id)?.name ?? '?'
  const isNew = txs.length === 0 && accounts.every((a) => a.opening === 0)

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-baseline gap-x-4 px-1">
          <h1 className="text-3xl md:text-4xl">{greeting()}</h1>
          <p className="script text-2xl text-cover">every taka has a story</p>
        </div>

        <section className="grad relative overflow-hidden rounded-[32px] flex flex-wrap items-center justify-between gap-5 p-6 shadow-xl shadow-cover/25 md:p-8">
          <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-white/10" aria-hidden />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-white/10" aria-hidden />
          <div className="relative">
            <h2 className="text-base font-medium">Balance in {space === 'main' ? 'Main' : 'Personal'}</h2>
            <div className="money mt-1 text-5xl font-bold leading-none lg:text-6xl">৳{fmt(total)}</div>
          </div>
          {/* dark glass, so white text stays readable on the light end of the gradient */}
          <div className="relative grow rounded-3xl border border-white/25 bg-black/15 px-5 py-3 backdrop-blur-md md:grow-0">
            <div className="text-sm">{cycle.label}</div>
            <dl className="mt-1 flex justify-between gap-5">
              {([['In', income], ['Out', expense], ['Saved', income - expense]] as const).map(([k, v]) => (
                <div key={k}><dt className="text-sm">{k}</dt><dd className="money text-xl font-semibold">{fmt(v)}</dd></div>
              ))}
            </dl>
          </div>
        </section>

        <section>
          <div className="mb-1 flex min-h-11 items-center justify-between px-1">
            <h2 className="text-xl">Accounts</h2>
            <button onClick={onAccounts} className="min-h-11 px-1 font-semibold text-cover hover:underline">Manage</button>
          </div>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {accounts.map((a) => {
              const b = balanceOf(a, txs)
              return (
                <li key={a.id} className="sheet min-w-0 p-4 lg:flex lg:items-center lg:gap-3">
                  <Chip look={ACCOUNT_LOOK[a.type]} />
                  <div className="mt-3 min-w-0 lg:mt-0">
                    <div className="truncate text-sm text-muted">{a.name}</div>
                    <div className={`money truncate text-xl font-bold leading-tight ${b < 0 ? 'text-over' : ''}`}>৳{fmt(b)}</div>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        <section>
          <div className="mb-1 flex min-h-11 items-center justify-between px-1">
            <h2 className="text-xl">Latest entries</h2>
            {recent.length > 0 && <button onClick={onSeeAll} className="min-h-11 px-1 font-semibold text-cover hover:underline">See all</button>}
          </div>
          {recent.length === 0 ? (
            <div className="sheet p-6">
              <p className="text-muted">{isNew ? 'Start by entering how much money is in each account today. Then add income and expenses as they happen.' : 'Add your first income or expense and it will show here.'}</p>
              {isNew && <button onClick={onAccounts} className="btn btn-plain mt-4">Set starting balances</button>}
            </div>
          ) : (
            <div className="sheet divide-y divide-line overflow-hidden py-1">
              {recent.map((t) => <TxRow key={t.id} t={t} accountName={nameOf(t.accountId)} when={dayLabel(t.date)} onClick={() => onEdit(t)} />)}
            </div>
          )}
        </section>
      </div>

      {/* Wide screens have room to keep the entry form open all the time. */}
      <section className="sheet hidden p-6 xl:block">
        <h2 className="mb-4 text-xl">Add entry</h2>
        <TxForm key={formKey} space={space} accounts={allAccounts} onDone={() => setFormKey((k) => k + 1)} />
      </section>
    </div>
  )
}

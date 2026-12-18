import { useState } from 'react'
import { cycleRange, fmt, inCycle, sumBy, sumType, type Tx } from './db'
import { categoryLook } from './icons'
import Chip from './Chip'
import CycleNav from './CycleNav'

function Breakdown({ title, rows, empty }: { title: string; rows: [string, number][]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]))
  const total = rows.reduce((s, r) => s + r[1], 0) || 1
  return (
    <section className="sheet min-w-0 p-5">
      <h2 className="mb-4 text-lg">{title}</h2>
      {rows.length === 0 && <p className="text-muted">{empty}</p>}
      <ul className="space-y-4">
        {rows.map(([k, v]) => {
          const look = categoryLook(k)
          return (
            <li key={k} className="flex items-center gap-3">
              <Chip look={look} small />
              <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-medium">{k}</span>
                <span className="money text-sm text-muted">{Math.round((v / total) * 100)}%</span>
                <span className="money min-w-20 text-right font-semibold">৳{fmt(v)}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-desk"><div className={`h-full min-w-2.5 rounded-full ${look.bar}`} style={{ width: `${(v / max) * 100}%` }} /></div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default function Reports({ txs, salaryDay }: { txs: Tx[]; salaryDay: number }) {
  const [offset, setOffset] = useState(0)
  const cycle = cycleRange(offset, salaryDay)
  const cur = txs.filter((t) => inCycle(t, cycle))
  const income = sumType(cur, 'income')
  const expense = sumType(cur, 'expense')
  const saved = income - expense
  const crossed = (dir: 'in' | 'out') => cur.reduce((s, t) => (t.crossSpace && t.dir === dir ? s + t.amount : s), 0)
  const other = cur.find((t) => t.crossSpace)?.spaceId === 'main' ? 'Personal' : 'Main'
  const sentOut = crossed('out')
  const sentIn = crossed('in')

  // the chart pages six periods at a time, so it stays still while you pick inside it
  const windowEnd = -Math.floor(-offset / 6) * 6
  const trend = Array.from({ length: 6 }, (_, i) => {
    const o = windowEnd - 5 + i
    const c = cycleRange(o, salaryDay)
    const ts = txs.filter((t) => inCycle(t, c))
    return { o, full: c.label, label: salaryDay === 1 ? c.label.split(' ')[0] : c.label.split(' - ')[0], income: sumType(ts, 'income'), expense: sumType(ts, 'expense') }
  })
  const tmax = Math.max(1, ...trend.flatMap((t) => [t.income, t.expense]))

  return (
    <div className="space-y-5">
      <div className="gap-5 md:flex md:items-center md:justify-between">
        <CycleNav cycle={cycle} offset={offset} setOffset={setOffset} />
        <dl className="sheet mt-4 flex justify-between gap-6 px-6 py-3 md:mt-0 md:gap-10">
          <div><dt className="text-sm text-muted">Income</dt><dd className="money text-xl font-semibold text-gain md:text-2xl">৳{fmt(income)}</dd></div>
          <div><dt className="text-sm text-muted">Expense</dt><dd className="money text-xl font-semibold md:text-2xl">৳{fmt(expense)}</dd></div>
          <div><dt className="text-sm text-muted">Saved</dt><dd className={`money text-xl font-semibold md:text-2xl ${saved < 0 ? 'text-over' : ''}`}>৳{fmt(saved)}</dd></div>
        </dl>
      </div>

      {(sentOut > 0 || sentIn > 0) && (
        <p className="rounded-3xl bg-cover-wash px-5 py-3 text-cover-deep">
          {sentOut > 0 && `৳${fmt(sentOut)} went to ${other}. `}{sentIn > 0 && `৳${fmt(sentIn)} came from ${other}. `}This is not counted above.
        </p>
      )}

      <div className="grid items-start gap-5 md:grid-cols-2">
        <Breakdown title="Where the money went" rows={sumBy(cur, 'expense')} empty="No expenses in this period." />
        <div className="grid min-w-0 gap-5">
          <Breakdown title="Where it came from" rows={sumBy(cur, 'income')} empty="No income in this period." />
          <section className="sheet min-w-0 p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 className="text-lg">Six periods</h2>
              <div className="flex gap-4 text-sm text-muted">
                <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-ok" />Income</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-cover" />Expense</span>
              </div>
            </div>
            <div className="flex gap-1">
              {trend.map((t) => (
                <button key={t.o} onClick={() => setOffset(t.o)} aria-pressed={t.o === offset}
                  aria-label={`${t.full}: income ${fmt(t.income)}, expense ${fmt(t.expense)}`} title={`${t.full}\nIncome ৳${fmt(t.income)}\nExpense ৳${fmt(t.expense)}`}
                  className={`min-w-0 flex-1 rounded-2xl px-1 pb-1 pt-3 hover:bg-desk ${t.o === offset ? 'bg-desk font-semibold' : 'text-muted'}`}>
                  <span className="flex h-36 items-end justify-center gap-0.5 border-b border-line">
                    <span className="w-full max-w-4 rounded-t-full bg-ok" style={{ height: `${(t.income / tmax) * 100}%` }} />
                    <span className="w-full max-w-4 rounded-t-full bg-cover" style={{ height: `${(t.expense / tmax) * 100}%` }} />
                  </span>
                  <span className="mt-1 block truncate text-sm">{t.label}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import Settings from './Settings'
import SyncCard from './SyncCard'
import { addAccount, balanceOf, db, deleteAccount, fmt, type Account, type AccountType, type SpaceId, type Tx } from './db'
import { ACCOUNT_LABEL, ACCOUNT_LOOK } from './icons'
import Chip from './Chip'
import { AmountDialog, ConfirmDialog } from './Modal'

interface Props { space: SpaceId; accounts: Account[]; txs: Tx[]; salaryDay: number; setSalaryDay: (d: number) => void; onPinChange: () => void }

export default function Accounts({ space, accounts, txs, salaryDay, setSalaryDay, onPinChange }: Props) {
  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType>('bank')
  const [editing, setEditing] = useState<Account | null>(null)
  const [removing, setRemoving] = useState<Account | null>(null)

  async function add() {
    if (!name.trim()) return
    await addAccount(space, name.trim(), type)
    setName('')
  }
  const iconBtn = 'grid h-11 w-10 place-items-center rounded-full text-muted hover:bg-desk hover:text-ink'

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="sheet min-w-0">
        <ul className="divide-y divide-line">
          {accounts.map((a) => {
            const used = txs.some((t) => t.accountId === a.id)
            return (
              <li key={a.id} className="flex items-center gap-3 py-2.5 pl-4 pr-2">
                <Chip look={ACCOUNT_LOOK[a.type]} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{a.name}</div>
                  <div className="money truncate text-sm text-muted">Started with ৳{fmt(a.opening)}</div>
                </div>
                <div className="money text-lg font-semibold">৳{fmt(balanceOf(a, txs))}</div>
                <div className="flex">
                  <button onClick={() => setEditing(a)} className={iconBtn} aria-label={`Change starting balance of ${a.name}`} title="Change starting balance"><Pencil size={18} /></button>
                  {!used && <button onClick={() => setRemoving(a)} className={iconBtn} aria-label={`Delete ${a.name}`} title="Delete"><Trash2 size={18} /></button>}
                </div>
              </li>
            )
          })}
        </ul>
        <form onSubmit={(e) => { e.preventDefault(); add() }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-t border-line p-4">
          <input aria-label="New account name" placeholder="New account name" value={name} onChange={(e) => setName(e.target.value)} className="field col-span-2" />
          <select aria-label="Account type" value={type} onChange={(e) => setType(e.target.value as AccountType)} className="field">
            {(Object.keys(ACCOUNT_LABEL) as AccountType[]).map((t) => <option key={t} value={t}>{ACCOUNT_LABEL[t]}</option>)}
          </select>
          <button className="btn btn-main">Add account</button>
        </form>
      </section>

      <div className="grid min-w-0 gap-5">
        <SyncCard />
        <section className="sheet p-5">
          <h2 className="text-lg"><label htmlFor="salary-day">Salary day</label></h2>
          <p className="mb-3 mt-1 text-sm text-muted">Your month runs from this day. Home, reports and budgets all follow it.</p>
          <select id="salary-day" value={salaryDay} onChange={(e) => setSalaryDay(Number(e.target.value))} className="field">
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d === 1 ? '1 (normal calendar month)' : d}</option>)}
          </select>
        </section>
        <Settings onPinChange={onPinChange} />
      </div>

      {editing && (
        <AmountDialog title={editing.name} label="Balance before your first entry (৳)" initial={editing.opening} allowNegative
          onClose={() => setEditing(null)}
          onSave={(v) => { db.accounts.update(editing.id, { opening: v }); setEditing(null) }} />
      )}
      {removing && (
        <ConfirmDialog title={`Delete ${removing.name}?`} body="It has no entries, so nothing else changes." action="Delete account"
          onClose={() => setRemoving(null)}
          onConfirm={() => { deleteAccount(removing.id); setRemoving(null) }} />
      )}
    </div>
  )
}

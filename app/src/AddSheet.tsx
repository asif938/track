import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { addTx, CATEGORIES, deleteTx, fmt, SPACES, toPaisa, today, updateTx, type Account, type SpaceId, type Tx, type TxType } from './db'
import { categoryLook } from './icons'
import DatePicker from './DatePicker'
import Modal from './Modal'

const TYPES: { id: TxType; label: string }[] = [
  { id: 'expense', label: 'Expense' },
  { id: 'income', label: 'Income' },
  { id: 'transfer', label: 'Transfer' },
]
const clean = (s: string) => s.replace(/[^0-9.]/g, '')

interface FormProps { space: SpaceId; accounts: Account[]; onDone: () => void; editing?: Tx }

export function TxForm({ space, accounts, onDone, editing }: FormProps) {
  const mine = accounts.filter((a) => a.spaceId === space)
  const [type, setType] = useState<TxType>(editing?.type ?? 'expense')
  const [amount, setAmount] = useState(editing ? String(editing.amount / 100) : '')
  const [pickedAccount, setAccountId] = useState<string>(editing?.accountId ?? '')
  const [toId, setToId] = useState<string>('')
  const [category, setCategory] = useState(editing?.category ?? '')
  const [fee, setFee] = useState('')
  const [note, setNote] = useState(editing?.note ?? '')
  const [date, setDate] = useState(editing?.date ?? today())
  const [err, setErr] = useState('')
  const [confirming, setConfirming] = useState(false)

  const accountId = pickedAccount || mine[0]?.id || ''
  const isTransferEdit = editing?.type === 'transfer'
  const targets = accounts.filter((a) => a.id !== accountId)
  const spaceLabel = (s: SpaceId) => SPACES.find((x) => x.id === s)!.label
  const cats = type === 'expense' ? CATEGORIES.expense : CATEGORIES.income
  const chosen = category || cats[cats.length - 1]
  const amt = toPaisa(amount || 0)
  const feeAmt = toPaisa(fee || 0)
  const target = targets.find((a) => a.id === toId) ?? targets[0]

  async function save() {
    if (!(amt > 0)) return setErr('Enter an amount above 0.')
    if (!accountId) return setErr('Add an account first.')
    if (editing) {
      await updateTx(editing, {
        amount: amt, date, note: note.trim() || undefined,
        accountId, category: type === 'transfer' ? undefined : chosen,
      })
      return onDone()
    }
    if (type === 'transfer' && !target) return setErr('Add a second account to transfer to.')
    if (!(feeAmt >= 0)) return setErr('Check the fee.')
    await addTx({
      spaceId: space, accountId, type, amount: amt, date,
      category: type === 'transfer' ? undefined : chosen,
      note: note.trim() || undefined,
      toAccountId: type === 'transfer' ? target!.id : undefined,
      fee: type === 'transfer' ? feeAmt : undefined,
    })
    onDone()
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); save() }} className="space-y-4">
      {!editing && (
        <div className="grid grid-cols-3 rounded-full bg-desk p-1">
          {TYPES.map((t) => (
            <button type="button" key={t.id} aria-pressed={type === t.id} onClick={() => { setType(t.id); setCategory(''); setErr('') }}
              className={`min-h-11 rounded-full font-semibold ${type === t.id ? 'grad shadow-md shadow-cover/25' : 'text-muted hover:text-ink'}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}

      <label className="flex items-baseline gap-2 rounded-3xl bg-cover-wash px-5 py-2 focus-within:ring-2 focus-within:ring-cover">
        <span className="text-3xl font-semibold text-cover" aria-hidden>৳</span>
        <input data-autofocus inputMode="decimal" autoComplete="off" placeholder="0" value={amount} aria-label="Amount in taka"
          onChange={(e) => { setAmount(clean(e.target.value)); setErr('') }}
          className="money w-full min-w-0 bg-transparent text-4xl font-bold outline-none placeholder:text-cover/35" />
      </label>

      {isTransferEdit ? (
        <p className="text-sm text-muted">Changes apply to both sides of this transfer. To change the accounts, delete it and add it again.</p>
      ) : (
        <div className={type === 'transfer' ? 'grid gap-3 sm:grid-cols-2' : ''}>
          <label className="block">
            <span className="label">{type === 'transfer' ? 'From' : type === 'income' ? 'Received in' : 'Paid from'}</span>
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="field">
              {mine.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          {type === 'transfer' && (
            <label className="block">
              <span className="label">To</span>
              <select value={target?.id ?? ''} onChange={(e) => setToId(e.target.value)} className="field">
                {SPACES.map((s) => (
                  <optgroup key={s.id} label={s.label}>
                    {targets.filter((a) => a.spaceId === s.id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {type === 'transfer' && !editing && (
        <div>
          {target && target.spaceId !== space && (
            <p className="mb-3 text-sm text-muted">This moves money to {spaceLabel(target.spaceId)}. Neither book counts it as income or expense.</p>
          )}
          <label className="label" htmlFor="fee">Cashout fee, if any</label>
          <div className="flex gap-2">
            <input id="fee" inputMode="decimal" autoComplete="off" placeholder="0" value={fee} onChange={(e) => setFee(clean(e.target.value))} className="field money" />
            <button type="button" disabled={!(amt > 0)} onClick={() => setFee(((amt * 0.0185) / 100).toFixed(2))} className="btn btn-plain shrink-0 disabled:opacity-40">Use 1.85%</button>
          </div>
          {feeAmt > 0 && amt > 0 && <p className="money mt-2 text-sm text-muted">৳{fmt(amt + feeAmt)} leaves the account in total.</p>}
        </div>
      )}

      {type !== 'transfer' && (
        <fieldset>
          <legend className="label">Category</legend>
          <div className="flex flex-wrap gap-2">
            {cats.map((c) => {
              const { Icon, chip } = categoryLook(c)
              return (
                <button type="button" key={c} aria-pressed={chosen === c} onClick={() => setCategory(c)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border-2 py-1 pl-1 pr-3.5 text-[15px] font-medium ${chosen === c ? 'border-cover bg-cover-wash text-cover-deep' : 'border-line bg-white hover:border-cover/40'}`}>
                  <span className={`grid h-8 w-8 place-items-center rounded-full ${chip}`} aria-hidden><Icon size={16} /></span>{c}
                </button>
              )
            })}
          </div>
        </fieldset>
      )}

      <div className="grid grid-cols-[150px_minmax(0,1fr)] gap-3">
        <div><span className="label">Date</span><DatePicker value={date} onChange={setDate} /></div>
        <label><span className="label">Note</span><input value={note} onChange={(e) => setNote(e.target.value)} className="field" /></label>
      </div>

      {err && <p role="alert" className="text-over">{err}</p>}
      {confirming ? (
        <div className="rounded-3xl bg-desk p-4">
          <p className="mb-3">{isTransferEdit ? 'Delete both sides of this transfer and its fee?' : 'Delete this entry?'}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="btn btn-plain flex-1">Keep</button>
            <button type="button" onClick={async () => { await deleteTx(editing!); onDone() }} className="btn flex-1 bg-over text-white">Delete</button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          {editing && <button type="button" onClick={() => setConfirming(true)} className="btn btn-plain"><Trash2 size={18} aria-hidden />Delete</button>}
          <button className="btn btn-main flex-1">{editing ? 'Save changes' : `Save ${type}`}</button>
        </div>
      )}
    </form>
  )
}

export default function AddSheet({ onClose, ...p }: Omit<FormProps, 'onDone'> & { onClose: () => void }) {
  const title = !p.editing ? 'Add entry' : p.editing.type === 'transfer' ? 'Edit transfer' : `Edit ${p.editing.type}`
  return <Modal title={title} onClose={onClose}><TxForm {...p} onDone={onClose} /></Modal>
}

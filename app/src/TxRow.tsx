import { fmt, txTitle, type Tx } from './db'
import { txLook } from './icons'
import Chip from './Chip'

export default function TxRow({ t, accountName, onClick, when }: { t: Tx; accountName: string; onClick: () => void; when?: string }) {
  const color = t.type === 'income' ? 'text-gain' : t.type === 'transfer' ? 'text-muted' : 'text-ink'
  const sign = t.type === 'income' || t.dir === 'in' ? '+' : '−'
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-desk/70 md:px-5">
      <Chip look={txLook(t)} />
      <span className="min-w-0 flex-1 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:items-center md:gap-4">
        <span className="block min-w-0">
          <span className="block truncate font-semibold">{txTitle(t)}</span>
          <span className="block truncate text-sm text-muted">{accountName}{when && `, ${when}`}</span>
        </span>
        {t.note && <span className="block truncate text-sm text-muted">{t.note}</span>}
      </span>
      <span className={`money min-w-20 shrink-0 text-right text-lg font-semibold md:min-w-24 ${color}`}>{sign}{fmt(t.amount)}</span>
    </button>
  )
}

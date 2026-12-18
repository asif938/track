import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { toPaisa } from './db'

// Bottom sheet on phones, centred dialog from tablet up.
export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    // showModal focuses the first button; send focus to the field that matters instead
    d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} className="modal" aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-desk"><X size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function AmountDialog({ title, label, initial, allowNegative, onSave, onRemove, onClose }: {
  title: string; label: string; initial: number; allowNegative?: boolean
  onSave: (paisa: number) => void; onRemove?: () => void; onClose: () => void
}) {
  const [v, setV] = useState(initial ? String(initial / 100) : '')
  const bad = v.trim() === '' || !Number.isFinite(Number(v)) || (!allowNegative && Number(v) <= 0)
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (!bad) onSave(toPaisa(v)) }}>
        <label className="label" htmlFor="amount-dialog">{label}</label>
        <input id="amount-dialog" data-autofocus inputMode="decimal" autoComplete="off" className="field money" value={v}
          onChange={(e) => setV(e.target.value.replace(allowNegative ? /[^0-9.-]/g : /[^0-9.]/g, ''))} />
        <div className="mt-5 flex gap-2">
          {onRemove && <button type="button" onClick={onRemove} className="btn btn-plain">Remove</button>}
          <button disabled={bad} className="btn btn-main flex-1 disabled:opacity-40">Save</button>
        </div>
      </form>
    </Modal>
  )
}

export function ConfirmDialog({ title, body, action, onConfirm, onClose }: {
  title: string; body: string; action: string; onConfirm: () => void; onClose: () => void
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-5 text-muted">{body}</p>
      <div className="flex gap-2">
        <button onClick={onClose} className="btn btn-plain flex-1">Cancel</button>
        <button onClick={onConfirm} className="btn flex-1 bg-over text-white">{action}</button>
      </div>
    </Modal>
  )
}

import { useEffect, useState } from 'react'
import { Delete } from 'lucide-react'

// onSubmit returns an error message to show, or undefined when accepted
export default function PinPad({ title, onSubmit, onCancel, cancelLabel = 'Cancel' }: {
  title: string
  onSubmit: (pin: string) => Promise<string | void>
  onCancel?: () => void
  cancelLabel?: string
}) {
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function press(d: string) {
    if (busy) return
    const next = (pin + d).slice(0, 4)
    setPin(next); setErr('')
    if (next.length === 4) {
      setBusy(true)
      const r = await onSubmit(next)
      setBusy(false)
      if (r) { setErr(r); setPin('') }
    }
  }
  const back = () => setPin((p) => p.slice(0, -1))

  // typing works too, for laptops
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^[0-9]$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const key = 'grid h-16 w-16 place-items-center rounded-full text-2xl font-medium'
  const digit = `${key} bg-white shadow-md shadow-cover/10 hover:shadow-cover/25 active:bg-cover-wash`
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-5 p-4">
      <h2 className="text-2xl">{title}</h2>
      <div className="flex gap-3" role="img" aria-label={`${pin.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => <div key={i} className={`h-4 w-4 rounded-full border-2 border-cover ${pin.length > i ? 'bg-cover' : ''}`} />)}
      </div>
      <div role="alert" className="h-6 text-over">{err}</div>
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button type="button" key={d} onClick={() => press(d)} className={digit}>{d}</button>
        ))}
        <span />
        <button type="button" onClick={() => press('0')} className={digit}>0</button>
        <button type="button" onClick={back} className={`${key} text-muted hover:text-ink`} aria-label="Delete last digit"><Delete size={24} /></button>
      </div>
      {onCancel && <button type="button" onClick={onCancel} className="min-h-11 px-3 font-semibold text-cover hover:underline">{cancelLabel}</button>}
    </div>
  )
}

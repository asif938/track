import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { dayLabel, MON, today, ymd } from './db'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d) }
// 31 Jan + 1 month lands on the last day of Feb, not in March
const addMonths = (s: string, n: number) => {
  const d = parse(s)
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate()
  return ymd(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last)))
}

export default function DatePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId()
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(value) // day the keyboard is on; its month is the one shown
  const [months, setMonths] = useState(false)
  const moveFocus = useRef(false)

  const shown = parse(cursor)
  const y = shown.getFullYear()
  const m = shown.getMonth()
  const now = today()
  const blanks = new Date(y, m, 1).getDay()
  const count = new Date(y, m + 1, 0).getDate()

  // sit under the field, or above it when there is no room, and always inside the screen
  useEffect(() => {
    if (!open) return
    const place = () => {
      const b = btn.current?.getBoundingClientRect()
      const p = pop.current
      if (!b || !p) return
      const w = p.offsetWidth, h = p.offsetHeight
      const below = b.bottom + 8
      const top = below + h <= innerHeight - 8 ? below : b.top - 8 - h
      p.style.left = `${Math.max(8, Math.min(b.left, innerWidth - w - 8))}px`
      p.style.top = `${Math.max(8, Math.min(top, innerHeight - h - 8))}px`
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open, months])

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
  }, [cursor, open, months])

  function pick(v: string) {
    onChange(v)
    pop.current?.hidePopover()
    btn.current?.focus()
  }
  function onKey(e: KeyboardEvent) {
    const step: Record<string, () => string> = {
      ArrowLeft: () => addDays(cursor, -1), ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7), ArrowDown: () => addDays(cursor, 7),
      PageUp: () => addMonths(cursor, -1), PageDown: () => addMonths(cursor, 1),
    }
    if (!step[e.key]) return
    e.preventDefault()
    moveFocus.current = true
    setCursor(step[e.key]())
  }

  const arrow = 'grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-desk hover:text-ink'
  const by = months ? 12 : 1
  return (
    <>
      <button ref={btn} type="button" popoverTarget={id} aria-haspopup="dialog" aria-label={`Date: ${dayLabel(value)}`}
        className="field flex items-center gap-2 text-left">
        <CalendarDays size={18} className="shrink-0 text-cover" aria-hidden />
        <span className="truncate font-medium">{dayLabel(value)}</span>
      </button>

      <div ref={pop} id={id} popover="auto" role="dialog" aria-label="Choose a date" className="calendar"
        onToggle={(e) => {
          const isOpen = e.newState === 'open'
          if (isOpen) { setCursor(value); setMonths(false); moveFocus.current = true }
          setOpen(isOpen)
        }}>
        {open && (
          <>
            <div className="mb-3 flex gap-2">
              {[now, addDays(now, -1)].map((d) => (
                <button type="button" key={d} onClick={() => pick(d)}
                  className={`min-h-10 flex-1 rounded-full font-semibold ${value === d ? 'bg-cover-wash text-cover-deep' : 'bg-desk text-muted hover:text-ink'}`}>
                  {dayLabel(d)}
                </button>
              ))}
            </div>

            <div className="mb-1 flex items-center justify-between">
              <button type="button" className={arrow} onClick={() => setCursor(addMonths(cursor, -by))} aria-label={months ? 'Previous year' : 'Previous month'}><ChevronLeft size={20} /></button>
              <button type="button" onClick={() => setMonths(!months)} aria-expanded={months} className="inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-lg font-bold hover:bg-desk">
                <span aria-live="polite">{months ? y : `${FULL[m]} ${y}`}</span>
                <ChevronDown size={18} className={`text-muted transition-transform ${months ? 'rotate-180' : ''}`} aria-hidden />
              </button>
              <button type="button" className={arrow} onClick={() => setCursor(addMonths(cursor, by))} aria-label={months ? 'Next year' : 'Next month'}><ChevronRight size={20} /></button>
            </div>

            {months ? (
              <div className="grid grid-cols-3 gap-2 pt-1">
                {MON.map((name, i) => {
                  const isNow = now.startsWith(ymd(new Date(y, i, 1)).slice(0, 7))
                  return (
                    <button type="button" key={name} onClick={() => { setCursor(addMonths(cursor, i - m)); setMonths(false) }}
                      className={`min-h-12 rounded-2xl font-medium ${i === m ? 'grad' : isNow ? 'bg-cover-wash text-cover-deep' : 'hover:bg-desk'}`}>{name}</button>
                  )
                })}
              </div>
            ) : (
              <div ref={grid} onKeyDown={onKey} className="grid grid-cols-7 justify-items-center gap-y-0.5">
                {DAYS.map((d, i) => <div key={d} className={`pb-1 text-sm font-medium ${i >= 5 ? 'text-over' : 'text-muted'}`}>{d}</div>)}
                {Array.from({ length: count }, (_, i) => {
                  const d = ymd(new Date(y, m, i + 1))
                  const on = d === value
                  return (
                    <button type="button" key={d} tabIndex={d === cursor ? 0 : -1} onClick={() => pick(d)}
                      style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined}
                      aria-label={`${i + 1} ${FULL[m]} ${y}`} aria-pressed={on} aria-current={d === now ? 'date' : undefined}
                      className={`relative grid h-10 w-10 place-items-center rounded-full font-medium ${on ? 'grad shadow-md shadow-cover/30' : d === now ? 'bg-cover-wash text-cover-deep' : d > now ? 'text-muted hover:bg-desk' : 'hover:bg-desk'}`}>
                      {i + 1}
                      {d === now && <i className={`absolute bottom-1 h-1 w-1 rounded-full ${on ? 'bg-white' : 'bg-cover'}`} aria-hidden />}
                    </button>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}

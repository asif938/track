import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Cycle } from './db'

export default function CycleNav({ cycle, offset, setOffset }: { cycle: Cycle; offset: number; setOffset: (n: number) => void }) {
  const b = 'grid h-11 w-11 place-items-center rounded-full hover:bg-desk disabled:opacity-25'
  return (
    <div className="sheet flex items-center justify-between p-1 md:w-full md:max-w-72">
      <button onClick={() => setOffset(offset - 1)} className={b} aria-label="Previous period"><ChevronLeft size={20} /></button>
      <div className="font-semibold" aria-live="polite">{cycle.label}</div>
      <button onClick={() => setOffset(offset + 1)} disabled={offset >= 0} className={b} aria-label="Next period"><ChevronRight size={20} /></button>
    </div>
  )
}

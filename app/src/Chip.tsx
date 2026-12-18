import type { Look } from './icons'

export default function Chip({ look, small }: { look: Look; small?: boolean }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-2xl ${small ? 'h-9 w-9' : 'h-11 w-11'} ${look.chip}`} aria-hidden>
      <look.Icon size={small ? 18 : 21} strokeWidth={2} />
    </span>
  )
}

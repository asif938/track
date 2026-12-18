import { useState } from 'react'
import { Download, Share, SquarePlus } from 'lucide-react'
import Modal from './Modal'
import { promptInstall, useInstall } from './install'

// variant: 'icon' for the phone header, 'wide' for the sidebar and login page
export default function InstallButton({ variant }: { variant: 'icon' | 'wide' }) {
  const kind = useInstall()
  const [help, setHelp] = useState(false)
  if (kind === 'none') return null
  const onClick = () => (kind === 'prompt' ? void promptInstall() : setHelp(true))
  return (
    <>
      {variant === 'icon' ? (
        <button onClick={onClick} aria-label="Install app" className="glass grid h-12 w-12 shrink-0 place-items-center rounded-full text-cover">
          <Download size={22} strokeWidth={2} />
        </button>
      ) : (
        <button onClick={onClick} className="btn btn-plain w-full shrink-0 !px-2">
          <Download size={20} className="shrink-0" aria-hidden /><span>Install<span className="hidden lg:inline"> app</span></span>
        </button>
      )}
      {help && (
        <Modal title="Install on iPhone" onClose={() => setHelp(false)}>
          <ol className="space-y-4">
            <li className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-desk text-cover"><Share size={20} /></span>Tap the Share button in Safari’s toolbar.</li>
            <li className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-desk text-cover"><SquarePlus size={20} /></span>Choose “Add to Home Screen”, then tap Add.</li>
          </ol>
          <button onClick={() => setHelp(false)} className="btn btn-main mt-6 w-full">Got it</button>
        </Modal>
      )}
    </>
  )
}

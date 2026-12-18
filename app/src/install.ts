import { useSyncExternalStore } from 'react'

// Chrome/Edge/Samsung fire this when the app can be installed. Imported from main.tsx so it is never missed.
interface InstallPrompt extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallPrompt | null = null
let installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallPrompt; notify() })
window.addEventListener('appinstalled', () => { deferred = null; installed = true; notify() })

// iPhone/iPad Safari has no install prompt: people add it from the Share menu instead
export const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

type Install = 'none' | 'prompt' | 'ios'
const snapshot = (): Install => (installed ? 'none' : deferred ? 'prompt' : isIOS ? 'ios' : 'none')
export const useInstall = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, snapshot)

export async function promptInstall() {
  if (!deferred) return
  const p = deferred
  deferred = null // a prompt can be shown only once
  notify()
  await p.prompt()
}

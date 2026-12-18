import { newId } from './db'

// A PIN is a screen lock, not encryption: data stays readable to anyone with access to the browser profile.
async function sha(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}
export type PinName = 'app' | 'personal'
export const hasPin = (n: PinName) => !!localStorage.getItem('pin:' + n)
export const clearPin = (n: PinName) => localStorage.removeItem('pin:' + n)
export async function setPin(n: PinName, pin: string) {
  const salt = newId()
  localStorage.setItem('pin:' + n, `${salt}:${await sha(salt + pin)}`)
}
export async function checkPin(n: PinName, pin: string) {
  const [salt, h] = (localStorage.getItem('pin:' + n) ?? '').split(':')
  return !!salt && (await sha(salt + pin)) === h
}

export const pinSupported = !!crypto.subtle // missing on plain http over Wi-Fi

import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { sendReset, setNewPassword, signIn, signUp } from './sync'
import InstallButton from './InstallButton'

type Mode = 'signin' | 'signup' | 'forgot' | 'recovery'
const TITLE: Record<Mode, string> = {
  signin: 'Sign in', signup: 'Create your account', forgot: 'Reset your password', recovery: 'Choose a new password',
}

export default function LoginScreen({ recovery }: { recovery?: boolean }) {
  const [mode, setMode] = useState<Mode>(recovery ? 'recovery' : 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)

  const emailOk = /\S+@\S+\.\S+/.test(email)
  const pwOk = password.length >= 6
  const ok = mode === 'forgot' ? emailOk : mode === 'recovery' ? pwOk : emailOk && pwOk

  function go(m: Mode) { setMode(m); setMsg(null); setPassword('') }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ok || busy) return
    if (!navigator.onLine) return setMsg({ text: 'You are offline. Connect to the internet to sign in.', bad: true })
    setBusy(true); setMsg(null)
    try {
      if (mode === 'signin') await signIn(email.trim(), password)
      else if (mode === 'recovery') await setNewPassword(password)
      else if (mode === 'forgot') {
        await sendReset(email.trim())
        setMsg({ text: 'Check your email for a link to set a new password.' })
      } else if (await signUp(email.trim(), password)) {
        setMsg({ text: 'Account created. Open the link in the email we sent you, then sign in.' })
        setMode('signin'); setPassword('')
      }
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err)
      setMsg({ text: /invalid login/i.test(text) ? 'Email or password is wrong.' : text, bad: true })
    }
    setBusy(false)
  }

  return (
    <div data-space="main" className="page grid h-full overflow-y-auto md:place-items-center md:p-8">
      <div className="mx-auto grid w-full max-w-[960px] md:grid-cols-[1fr_1.05fr] md:overflow-hidden md:rounded-[34px] md:bg-white/60 md:shadow-[0_30px_80px_-30px_rgb(91_47_214/.35)]">
        {/* brand */}
        <section className="grad relative overflow-hidden px-7 pb-14 pt-[max(2.5rem,env(safe-area-inset-top))] md:px-10 md:py-12">
          <div aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <div aria-hidden className="absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-white/10" />
          <div className="relative">
            <div className="text-4xl font-extrabold leading-none md:text-5xl">Track</div>
            <div className="script mt-2 text-2xl text-white/85">spend · save · grow</div>
            <p className="mt-6 max-w-72 text-white/85 md:mt-24 md:text-lg">Your salary, side income and personal money, each in its own book, on every device you use.</p>
          </div>
        </section>

        {/* form */}
        <section className="relative -mt-8 rounded-t-[30px] bg-desk px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-7 md:mt-0 md:rounded-none md:bg-transparent md:px-10 md:py-12">
          <h1 className="text-3xl">{TITLE[mode]}</h1>
          {mode === 'forgot' && <p className="mt-1 text-muted">We will email you a link to choose a new one.</p>}
          {mode === 'recovery' && <p className="mt-1 text-muted">Then you are signed straight in.</p>}

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode !== 'recovery' && (
              <label className="block"><span className="label">Email</span>
                <input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" autoFocus /></label>
            )}
            {mode !== 'forgot' && (
              <label className="block">
                <span className="label">{mode === 'signin' ? 'Password' : 'New password (at least 6 characters)'}</span>
                <span className="relative block">
                  <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} className="field !pr-14" autoFocus={mode === 'recovery'} />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-1 grid w-12 place-items-center rounded-full text-muted hover:text-ink">
                    {show ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </span>
              </label>
            )}
            {mode === 'signin' && (
              <button type="button" onClick={() => go('forgot')} className="-mt-1 text-sm font-semibold text-cover">Forgot password?</button>
            )}

            {msg && <p role="status" className={`rounded-2xl px-4 py-3 ${msg.bad ? 'bg-over/10 text-over' : 'bg-gain/10 text-gain'}`}>{msg.text}</p>}

            <button disabled={!ok || busy} className="btn btn-main w-full disabled:opacity-45">
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Save password'}
            </button>
          </form>

          {mode !== 'recovery' && (
            <p className="mt-6 text-center text-muted">
              {mode === 'signin' ? <>New here? <button onClick={() => go('signup')} className="font-semibold text-cover">Create an account</button></>
                : <>Have an account? <button onClick={() => go('signin')} className="font-semibold text-cover">Sign in</button></>}
            </p>
          )}

          <div className="mt-8 md:hidden"><InstallButton variant="wide" /></div>
        </section>
      </div>
    </div>
  )
}

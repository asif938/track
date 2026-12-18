import { Fragment, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChartColumn, House, List, Plus, Target, WalletCards, type LucideIcon } from 'lucide-react'
import { db, getSalaryDay, seedIfEmpty, SPACES, type SpaceId, type Tx } from './db'
import { checkPin, hasPin } from './lock'
import PinPad from './PinPad'
import Home from './Home'
import TxList from './TxList'
import Reports from './Reports'
import Budget from './Budget'
import Accounts from './Accounts'
import AddSheet from './AddSheet'
import { startSync, useSyncStatus } from './sync'
import LoginScreen from './LoginScreen'
import InstallButton from './InstallButton'
import { SyncBadge } from './SyncCard'

type Tab = 'home' | 'txs' | 'reports' | 'budget' | 'accounts'
const TABS: { id: Tab; label: string; Icon: LucideIcon; group?: string }[] = [
  { id: 'home', label: 'Home', Icon: House, group: 'Overview' },
  { id: 'txs', label: 'History', Icon: List },
  { id: 'reports', label: 'Reports', Icon: ChartColumn, group: 'Planning' },
  { id: 'budget', label: 'Budget', Icon: Target },
  { id: 'accounts', label: 'Accounts', Icon: WalletCards, group: 'Setup' },
]
const AWAY_MS = 60_000

export default function App() {
  const [ready, setReady] = useState(false)
  const [space, setSpace] = useState<SpaceId>(
    () => (localStorage.getItem('space') as SpaceId) || 'main',
  )
  const [tab, setTab] = useState<Tab>('home')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Tx | null>(null)
  const [salaryDay, setSalaryDayState] = useState(getSalaryDay)
  const [appLocked, setAppLocked] = useState(() => hasPin('app'))
  const [personalOpen, setPersonalOpen] = useState(false)
  const [, setPinTick] = useState(0)
  const hiddenAt = useRef(0)

  useEffect(() => { seedIfEmpty().then(() => { setReady(true); startSync() }) }, [])
  useEffect(() => {
    localStorage.setItem('space', space)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', space === 'main' ? '#5b2fd6' : '#2a55cf')
  }, [space])

  // re-lock after being away from the app for a minute
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) { hiddenAt.current = Date.now(); return }
      if (hiddenAt.current && Date.now() - hiddenAt.current > AWAY_MS) {
        if (hasPin('app')) setAppLocked(true)
        // only drop open forms when something actually locks
        if (hasPin('app') || hasPin('personal')) { setAdding(false); setEditing(null) }
        setPersonalOpen(false)
      }
      hiddenAt.current = 0
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [])
  const txs = useLiveQuery(() => db.txs.toArray(), [], [])
  const { auth } = useSyncStatus()

  if (!ready || auth === 'loading') return null
  if (auth === 'out' || auth === 'recovery') return <LoginScreen key={auth} recovery={auth === 'recovery'} />

  if (appLocked) {
    return (
      <div className="page h-full overflow-y-auto">
        <PinPad title="Enter PIN" onSubmit={async (p) => {
          if (await checkPin('app', p)) { setAppLocked(false); return }
          return 'Wrong PIN'
        }} />
      </div>
    )
  }

  const spaceAccounts = accounts.filter((a) => a.spaceId === space)
  const spaceTxs = txs.filter((t) => t.spaceId === space)
  const personalLocked = space === 'personal' && hasPin('personal') && !personalOpen

  function setSalaryDay(d: number) {
    localStorage.setItem('salaryDay', String(d))
    setSalaryDayState(d)
  }
  function openSpace(id: SpaceId) {
    setSpace(id)
    if (id === 'main') setPersonalOpen(false)
  }

  const phoneTab = (id: Tab) => {
    const { label, Icon } = TABS.find((t) => t.id === id)!
    return (
      <button onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
        className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] ${tab === id ? 'font-semibold text-cover' : 'text-muted'}`}>
        <Icon size={22} strokeWidth={tab === id ? 2.25 : 1.75} aria-hidden />{label}
      </button>
    )
  }

  return (
    <div data-space={space} className="page relative flex h-full flex-col md:flex-row">
      {/* Tablet: icon rail. Desktop: full sidebar. */}
      <aside className="glass my-4 ml-4 hidden shrink-0 flex-col gap-5 overflow-y-auto rounded-[30px] px-2.5 py-5 md:flex md:w-[104px] lg:w-60 lg:px-4">
        <div className="px-2 text-center lg:text-left">
          <div className="text-2xl font-extrabold leading-none text-cover lg:text-3xl">Track</div>
          <div className="script mt-1 hidden text-xl text-muted lg:block">spend · save · grow</div>
        </div>
        <Books space={space} onPick={openSpace} className="flex-col" />
        <SyncBadge />
        <InstallButton variant="wide" />
        {!personalLocked && (
          <>
            <button onClick={() => setAdding(true)} className="btn btn-main w-full shrink-0 !px-2">
              <Plus size={20} className="shrink-0" aria-hidden /><span>Add<span className="hidden lg:inline"> entry</span></span>
            </button>
            <nav aria-label="Sections" className="flex flex-col gap-1">
              {TABS.map(({ id, label, Icon, group }) => (
                <Fragment key={id}>
                {group && <div className="overline-label mt-3 hidden px-4 pb-1 first:mt-0 lg:block">{group}</div>}
                <button onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-3xl text-sm font-medium lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-full lg:px-4 lg:text-base ${tab === id ? 'grad shadow-lg shadow-cover/25' : 'text-muted hover:bg-white hover:text-ink'}`}>
                  <Icon size={20} strokeWidth={2} aria-hidden />{label}
                </button>
                </Fragment>
              ))}
            </nav>
          </>
        )}
      </aside>

      <header className="flex shrink-0 items-center gap-2 px-4 pb-1 pt-[max(.75rem,env(safe-area-inset-top))] md:hidden">
        <Books space={space} onPick={openSpace} className="flex-1" />
        <InstallButton variant="icon" />
        {!personalLocked && (
          <button onClick={() => setTab('accounts')} aria-label="Accounts and settings" aria-current={tab === 'accounts' ? 'page' : undefined}
            className={`glass grid h-12 w-12 shrink-0 place-items-center rounded-full ${tab === 'accounts' ? 'text-cover' : 'text-muted'}`}>
            <WalletCards size={22} strokeWidth={1.75} />
          </button>
        )}
      </header>

      <main key={space + tab} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        {personalLocked ? (
          <PinPad title="Enter your Personal PIN" cancelLabel="Back to Main" onCancel={() => setSpace('main')}
            onSubmit={async (p) => {
              if (await checkPin('personal', p)) { setPersonalOpen(true); return }
              return 'Wrong PIN'
            }} />
        ) : (
          <div className="mx-auto max-w-[1180px] px-4 pb-32 pt-3 md:px-6 md:py-7 lg:px-8">
            {tab !== 'home' && <h1 className="mb-4 px-1 text-3xl md:mb-5 md:text-4xl">{TABS.find((t) => t.id === tab)!.label}</h1>}
            {tab === 'home' && <Home space={space} accounts={spaceAccounts} allAccounts={accounts} txs={spaceTxs} salaryDay={salaryDay} onSeeAll={() => setTab('txs')} onAccounts={() => setTab('accounts')} onEdit={setEditing} />}
            {tab === 'txs' && <TxList accounts={spaceAccounts} txs={spaceTxs} onEdit={setEditing} />}
            {tab === 'reports' && <Reports txs={spaceTxs} salaryDay={salaryDay} />}
            {tab === 'budget' && <Budget space={space} txs={spaceTxs} salaryDay={salaryDay} />}
            {tab === 'accounts' && <Accounts space={space} accounts={spaceAccounts} txs={spaceTxs} salaryDay={salaryDay} setSalaryDay={setSalaryDay} onPinChange={() => setPinTick((n) => n + 1)} />}
          </div>
        )}
      </main>

      {!personalLocked && (
        <nav aria-label="Sections" className="glass fixed inset-x-3 bottom-[max(.75rem,env(safe-area-inset-bottom))] z-10 flex items-center rounded-full px-2 md:hidden">
          {phoneTab('home')}
          {phoneTab('txs')}
          <button onClick={() => setAdding(true)} aria-label="Add entry" className="mx-1 btn-main grid h-14 w-14 shrink-0 place-items-center rounded-full active:scale-95"><Plus size={26} /></button>
          {phoneTab('reports')}
          {phoneTab('budget')}
        </nav>
      )}

      {adding && !personalLocked && <AddSheet space={space} accounts={accounts} onClose={() => setAdding(false)} />}
      {editing && !personalLocked && <AddSheet key={editing.id} space={editing.spaceId} accounts={accounts} editing={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function Books({ space, onPick, className }: { space: SpaceId; onPick: (s: SpaceId) => void; className: string }) {
  return (
    <div role="group" aria-label="Book" className={`glass flex gap-1 rounded-[26px] p-1 ${className}`}>
      {SPACES.map((s) => (
        // data-space gives each button its own book's colour
        <button key={s.id} data-space={s.id} aria-pressed={space === s.id} onClick={() => onPick(s.id)}
          className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full px-2 font-semibold ${space === s.id ? 'grad' : 'text-muted hover:text-ink'}`}>
          <i className={`h-2 w-2 rounded-full md:hidden lg:block ${space === s.id ? 'bg-white' : 'bg-cover'}`} aria-hidden />{s.label}
        </button>
      ))}
    </div>
  )
}

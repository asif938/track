import { useRef, useState } from 'react'
import { download, exportAll, importAll, toCsv, today } from './db'
import { checkPin, clearPin, hasPin, pinSupported, setPin, type PinName } from './lock'
import Modal, { ConfirmDialog } from './Modal'
import PinPad from './PinPad'

type Flow = { name: PinName; mode: 'set' | 'remove' } | null

export default function Settings({ onPinChange }: { onPinChange: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  const [pending, setPending] = useState<{ data: unknown } | null>(null)
  const [flow, setFlow] = useState<Flow>(null)
  const [first, setFirst] = useState<string | null>(null)
  const [mismatch, setMismatch] = useState(false)

  async function backup() {
    download(`track-backup-${today()}.json`, JSON.stringify(await exportAll(), null, 2), 'application/json')
    setMsg({ text: 'Backup downloaded. Keep a copy off this device, such as in Drive.' })
  }
  async function csv() {
    download(`track-${today()}.csv`, await toCsv(), 'text/csv')
    setMsg({ text: 'CSV downloaded.' })
  }
  async function pickFile(f: File) {
    try { setPending({ data: JSON.parse(await f.text()) }) }
    catch { setMsg({ text: 'That file is not a Track backup. Choose the .json file you downloaded.', bad: true }) }
  }
  async function restore() {
    const data = pending?.data
    setPending(null)
    try {
      await importAll(data)
      setMsg({ text: 'Backup restored.' })
      setTimeout(() => location.reload(), 600)
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : 'Could not read that file.', bad: true })
    }
  }
  function close() { setFlow(null); setFirst(null); setMismatch(false) }

  const pinRow = (name: PinName, label: string, hint: string) => (
    <div className="flex items-center gap-4 py-3">
      <div className="min-w-0 flex-1"><div className="font-medium">{label}</div><div className="text-sm text-muted">{hint}</div></div>
      <button disabled={!pinSupported} onClick={() => setFlow({ name, mode: hasPin(name) ? 'remove' : 'set' })} className="btn btn-plain shrink-0 disabled:opacity-40">
        {hasPin(name) ? 'Remove' : 'Set PIN'}
      </button>
    </div>
  )
  const bookName = flow?.name === 'app' ? 'app' : 'Personal'

  return (
    <>
      <section className="sheet p-5">
        <h2 className="text-lg">Backup</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Your data is stored in this browser, and in the cloud too if sync is on. A backup file is an extra copy you control.</p>
        <div className="flex flex-wrap gap-2">
          <button onClick={backup} className="btn btn-main">Download backup</button>
          <button onClick={() => fileRef.current?.click()} className="btn btn-plain">Restore</button>
          <button onClick={csv} className="btn btn-plain">Export CSV</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) pickFile(f); e.target.value = '' }} />
        {msg && <p role="status" className={`mt-3 ${msg.bad ? 'text-over' : 'text-gain'}`}>{msg.text}</p>}
      </section>

      <section className="sheet p-5">
        <h2 className="text-lg">PIN lock</h2>
        <div className="divide-y divide-line">
          {pinRow('app', 'Whole app', 'Asked on opening and after a minute away')}
          {pinRow('personal', 'Personal book', 'Asked each time you switch to Personal')}
        </div>
        <p className="mt-2 text-sm text-muted">
          {pinSupported
            ? 'A PIN hides the screen but does not encrypt your data. It cannot be recovered if you forget it, so download a backup first.'
            : 'PINs need a secure (https) address. They are not available on this one.'}
        </p>
      </section>

      {pending && (
        <ConfirmDialog title="Replace everything?" body="All accounts, entries and budgets here will be replaced by the ones in the backup." action="Replace"
          onClose={() => setPending(null)} onConfirm={restore} />
      )}
      {flow && (
        <Modal title={flow.mode === 'set' ? `Set ${bookName} PIN` : `Remove ${bookName} PIN`} onClose={close}>
          {flow.mode === 'remove' ? (
            <PinPad title="Enter the current PIN" onSubmit={async (p) => {
              if (!(await checkPin(flow.name, p))) return 'Wrong PIN'
              clearPin(flow.name); onPinChange(); close()
            }} />
          ) : (
            <PinPad key={first === null ? 'a' : 'b'} title={first !== null ? 'Enter it again' : mismatch ? 'Those did not match. Choose a PIN' : 'Choose 4 digits'}
              onSubmit={async (p) => {
                if (first === null) { setFirst(p); return }
                if (p !== first) { setFirst(null); setMismatch(true); return }
                await setPin(flow.name, p); onPinChange(); close()
              }} />
          )}
        </Modal>
      )}
    </>
  )
}

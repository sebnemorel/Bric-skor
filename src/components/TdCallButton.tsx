// Masadan "Hakemi çağır". Hakem panelinde uyarı çıkar; hakem gelince masadakiler "Hakem geldi" ile kapatır.
import { useState } from 'react'
import { callTd } from '../cloud/api'
import { useTdCalls } from '../cloud/useTdCalls'

export default function TdCallButton({ tid, table }: { tid: string | undefined; table: number }) {
  const { calls, reload } = useTdCalls(tid)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (!tid) return null
  const call = calls.find(c => c.table === table)
  const send = async (on: boolean) => {
    setBusy(true)
    setErr(null)
    try {
      await callTd(tid, table, on)
      reload()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!call) {
    return (
      <div className="space-y-1">
        <button
          type="button"
          disabled={busy}
          onClick={() => window.confirm(`Masa ${table} için hakem çağrılsın mı?`) && void send(true)}
          className="h-11 w-full rounded-2xl border-2 border-slate-300 bg-white text-sm font-semibold text-slate-700 disabled:opacity-50"
        >
          🙋 Hakemi çağır
        </button>
        {err && <p className="text-center text-xs text-red-700">{err}</p>}
      </div>
    )
  }
  const coming = call.status === 'coming'
  return (
    <div className={`space-y-2 rounded-2xl p-3 text-center ${coming ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`} role="status">
      <div className="text-lg font-bold">{coming ? '🚶 Hakem geliyor' : '🙋 Hakem çağrıldı, bekleyin'}</div>
      <button
        type="button"
        disabled={busy}
        onClick={() => void send(false)}
        className="h-10 w-full rounded-xl bg-white text-sm font-semibold text-slate-800 shadow-sm disabled:opacity-50"
      >
        Hakem geldi ✓
      </button>
      {err && <p className="text-xs text-red-700">{err}</p>}
    </div>
  )
}

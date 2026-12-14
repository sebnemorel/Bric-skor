// Hakem paneli: masalardan gelen "Hakemi çağır" uyarıları. Yeni çağrıda kısa bir ses ve titreşim.
import { useEffect, useRef, useState } from 'react'
import { tdAnswerCall } from '../cloud/api'
import { useTdCalls } from '../cloud/useTdCalls'

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.value = 880
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.65)
    o.onended = () => void ctx.close()
  } catch {
    /* ses çalınamadıysa sadece ekranda görünür */
  }
}

const ago = (now: number, at: string) => {
  const m = Math.max(0, Math.floor((now - Date.parse(at)) / 60000))
  return m === 0 ? 'az önce' : `${m} dk önce`
}

export default function TdCallsCard({ td }: { td: { id: string; adminSecret: string } }) {
  const { calls, reload, now } = useTdCalls(td.id)
  const [err, setErr] = useState<string | null>(null)
  const seen = useRef<Set<string>>(new Set())
  const first = useRef(true)

  // yeni çağrı: ses + titreşim (sayfa ilk açıldığında var olanlar için değil)
  useEffect(() => {
    const keys = calls.map(c => `${c.table}|${c.calledAt}`)
    const fresh = keys.filter(k => !seen.current.has(k))
    keys.forEach(k => seen.current.add(k))
    if (first.current) {
      first.current = false
      return
    }
    if (fresh.length > 0) {
      beep()
      try {
        navigator.vibrate?.([200, 100, 200])
      } catch {
        /* titreşim yok */
      }
    }
  }, [calls])

  // sekme başlığında çağrı sayısı
  useEffect(() => {
    const base = document.title.replace(/^🙋 \(\d+\) /, '')
    document.title = calls.length ? `🙋 (${calls.length}) ${base}` : base
    return () => {
      document.title = document.title.replace(/^🙋 \(\d+\) /, '')
    }
  }, [calls.length])

  if (calls.length === 0) return null
  const answer = async (table: number, status: 'coming' | 'done') => {
    setErr(null)
    try {
      await tdAnswerCall(td.id, td.adminSecret, table, status)
      reload()
    } catch (e) {
      setErr((e as Error).message)
    }
  }
  return (
    <section className="space-y-2 rounded-2xl border-2 border-red-300 bg-red-50 p-4 shadow-sm" role="alert">
      <h2 className="text-lg font-bold text-red-800">🙋 Hakem çağrısı</h2>
      <ul className="space-y-2">
        {calls.map(c => (
          <li key={c.table} className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-2">
            <span className="text-xl font-black">Masa {c.table}</span>
            <span className="text-sm text-slate-500">{ago(now, c.calledAt)}</span>
            {c.status === 'coming' && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">geliyorum dendi</span>}
            <span className="flex-1" />
            {c.status === 'called' && (
              <button type="button" onClick={() => void answer(c.table, 'coming')} className="h-10 rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white">
                🚶 Gidiyorum
              </button>
            )}
            <button type="button" onClick={() => void answer(c.table, 'done')} className="h-10 rounded-lg bg-slate-100 px-3 text-sm">
              Kapat
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-600">
        "Gidiyorum" isteğe bağlı (masada "Hakem geliyor" yazar). Masadakiler "Hakem geldi"ye basınca çağrı kendiliğinden kalkar;
        kimse kapatmazsa 15 dakika sonra düşer.
      </p>
      {err && <p className="text-sm text-red-700">{err}</p>}
    </section>
  )
}

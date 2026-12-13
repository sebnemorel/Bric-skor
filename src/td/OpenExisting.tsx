// Hakem paneli · başka cihazda (ör. telefonda) kurulmuş açık turnuvayı bu bilgisayarda açmak.
import { useEffect, useState } from 'react'
import { listArchive, newHakemCode, tdOpenTournament, type ArchiveEntry } from '../cloud/api'
import type { TdTournament } from './tdStorage'

const MSG: Record<string, string> = {
  wrong: 'Hakem şifresi kabul edilmedi. Çıkış yapıp tekrar giriş yapın.',
  locked: 'Çok fazla yanlış deneme: hakem girişi kilitlendi.',
  unconfigured: 'Kulüp hakem şifresi ayarlanmamış.',
  closed: 'Bu turnuva bitmiş ya da 24 saati dolmuş; sadece arşivden görülebilir.',
  wrong_pin: 'Hakem kodu / PIN yanlış.',
  pin_locked: 'Bu turnuvada çok fazla yanlış PIN denendi; kilitlendi.',
  bad_secret: 'Beklenmeyen hata, tekrar deneyin.',
}

export default function OpenExisting({ password, onOpened }: { password: string; onOpened: (t: TdTournament) => void }) {
  const [list, setList] = useState<ArchiveEntry[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [needPin, setNeedPin] = useState<string | null>(null) // PIN sorulan turnuva
  const [pin, setPin] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    listArchive()
      .then(all => setList(all.filter(e => !e.finishedAt)))
      .catch(e => setMsg((e as Error).message))
  }, [])

  const open = async (e: ArchiveEntry, pinValue: string | null) => {
    setBusy(e.id)
    setMsg(null)
    try {
      const code = newHakemCode()
      const r = await tdOpenTournament(e.id, password, code, pinValue)
      if (r.status === 'need_pin') {
        setNeedPin(e.id)
        return
      }
      if (r.status !== 'ok') {
        setMsg(MSG[r.status] ?? 'Turnuva açılamadı.')
        return
      }
      const t = r.tournament
      const secret = r.secret === 'new' ? code : (pinValue ?? '')
      onOpened({
        id: t.id,
        code: t.code,
        adminSecret: secret,
        name: t.name,
        date: t.date,
        pairCount: t.pairCount,
        boardsPerRound: t.boardsPerRound,
        movement: t.movement ?? (t.pairCount === 4 ? 'howell' : 'mitchell'),
        ...(t.movementData ? { movementData: t.movementData } : {}),
        ...(t.bye ? { bye: t.bye } : {}),
        createdAt: Date.parse(t.createdAt) || Date.now(),
        hakemCode: secret,
      })
    } catch (err) {
      setMsg((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  if (list !== null && list.length === 0 && !msg) return null
  return (
    <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-bold">Açık turnuvayı bu cihazda aç</h2>
        <p className="text-sm text-slate-500">Telefondan ya da başka bir bilgisayardan kurulmuş turnuvayı burada hakem olarak yönetin.</p>
      </div>
      {list === null && !msg && <p className="text-sm text-slate-400">Yükleniyor…</p>}
      <ul className="divide-y divide-slate-100">
        {list?.map(e => (
          <li key={e.id} className="py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{e.name}</div>
                <div className="text-sm text-slate-500">
                  {e.date} · {e.pairCount} çift · kuruluş {new Date(e.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void open(e, null)}
                className="h-10 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy === e.id ? 'Açılıyor…' : 'Bu cihazda aç'}
              </button>
            </div>
            {needPin === e.id && (
              <form
                className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-3"
                onSubmit={ev => {
                  ev.preventDefault()
                  const v = pin.trim().toUpperCase().replace(/\s/g, '')
                  void open(e, /^[A-Z0-9]{8}$/.test(v) && /[A-Z]/.test(v) ? `${v.slice(0, 4)}-${v.slice(4)}` : v)
                }}
              >
                <span className="text-sm text-amber-900">Bu turnuvanın hakem PIN'i / hakem kodu var:</span>
                <input
                  autoFocus
                  value={pin}
                  onChange={ev => setPin(ev.target.value)}
                  aria-label="Hakem PIN'i ya da hakem kodu"
                  className="h-10 w-40 rounded-xl border border-slate-300 px-3 font-mono uppercase"
                />
                <button type="submit" disabled={!pin.trim() || busy !== null} className="h-10 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white disabled:opacity-50">
                  Aç
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
      {msg && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{msg}</p>}
    </section>
  )
}

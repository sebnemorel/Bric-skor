// Hakem ekranı · eksik çift: tek sayıda çiftte kim eksik, eksik çift sonradan gelirse hangi turdan
// itibaren oynayacak. Değişiklik masa telefonlarına anında gider.
import { useState } from 'react'
import { setBye, upsertPair } from '../cloud/api'
import { createMovement, isHowell, movementOf, type ByeInfo } from '../tournament/movement'
import { pairKey, pairLabel, pairNames, type PairNames, type Side } from '../tournament/pairs'
import type { TdTournament } from './tdStorage'

export default function ByeCard({ td, names, currentRound, onBye }: {
  td: TdTournament
  names: PairNames
  currentRound: number | null
  onBye: (bye: ByeInfo) => void
}) {
  const m = movementOf(td)
  const howell = isHowell(m)
  const side: Side = howell ? 'NS' : td.bye?.side === 'NS' ? 'NS' : 'EW'
  // eksik çiftin numarası: Mitchell'de son masa, Howell'de fazladan çift
  const full = createMovement(td.pairCount, td.boardsPerRound, td.movement, null, { side, arrived: 1 })
  const pair = full.lateArrival?.pair ?? null
  const arrived = td.bye?.arrived ?? null
  const rounds = m.rounds.length

  const [open, setOpen] = useState(false)
  const [round, setRound] = useState<number>(Math.min(rounds, Math.max(1, (currentRound ?? 0) + 1)))
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (pair === null) return null
  const label = pairLabel(howell, side, pair)
  const nameText = pairNames(names, side, pair)
  const sitter = howell ? 'bir çift' : side === 'EW' ? 'bir K-G çifti' : 'bir D-B çifti'

  const save = async (next: ByeInfo, withNames: boolean) => {
    setBusy(true)
    setError(null)
    try {
      if (!(await setBye(td.id, td.adminSecret, { side: next.side ?? 'EW', arrived: next.arrived ?? null }))) {
        throw new Error('Kaydedilemedi: turnuva bitmiş ya da yetki yok.')
      }
      if (withNames && (p1.trim() || p2.trim())) await upsertPair(td.id, pairKey(side, pair), { player1: p1.trim(), player2: p2.trim() })
      onBye(next)
      setOpen(false)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border-2 border-amber-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <h2 className="text-lg font-bold">Eksik çift</h2>
          {arrived === null ? (
            <p className="text-sm text-slate-600">
              Çift sayısı tek: <b>{label}</b> yok, her tur {sitter} oturur.
            </p>
          ) : (
            <p className="text-sm text-slate-600">
              <b>{label}</b> {nameText && <>({nameText}) </>}
              <b>{arrived}. turdan</b> itibaren oynuyor. Önceki turlar onun için oturan tur sayılır.
            </p>
          )}
        </div>
        {arrived === null ? (
          <button type="button" onClick={() => setOpen(!open)} className="h-11 rounded-xl bg-amber-500 px-4 font-semibold text-white">
            ➕ Eksik çift geldi
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm(`${label} turnuvadan çıkarılsın mı? Girilmiş skorları silinmez; kalan turlarda yine oturan olur.`)) {
                void save({ side, arrived: null }, false)
              }
            }}
            className="h-11 rounded-xl border border-slate-300 bg-white px-4 font-medium"
          >
            Geri al
          </button>
        )}
      </div>

      {open && arrived === null && (
        <div className="grid gap-3 rounded-xl bg-amber-50 p-3 sm:grid-cols-[auto_1fr_1fr_auto] sm:items-end">
          <label className="block">
            <span className="text-xs text-slate-600">Hangi turdan oynayacak</span>
            <select className="mt-1 block h-11 rounded-xl border border-slate-300 bg-white px-2" value={round} onChange={e => setRound(Number(e.target.value))}>
              {Array.from({ length: rounds }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}. tur
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">1. oyuncu</span>
            <input className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3" value={p1} onChange={e => setP1(e.target.value)} />
          </label>
          <label className="block">
            <span className="text-xs text-slate-600">2. oyuncu</span>
            <input className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3" value={p2} onChange={e => setP2(e.target.value)} />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void save({ side, arrived: round }, true)}
            className="h-11 rounded-xl bg-emerald-700 px-5 font-semibold text-white disabled:opacity-40"
          >
            {label} olarak ekle
          </button>
          <p className="text-xs text-slate-600 sm:col-span-4">
            {label} {round}. turdan itibaren boş yere oturur; masa telefonları ve yön kartları kendiliğinden güncellenir. Kaçırdığı
            turlar yüzdesini düşürmez.
          </p>
        </div>
      )}
      {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
    </section>
  )
}

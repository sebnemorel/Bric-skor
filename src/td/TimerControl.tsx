// Hakem ekranı · tur süresi: ayarla, başlat, durdur, süre ekle, sonraki tur, ara, büyük ekran düğmesi.
// Süre bitince sonraki tur (varsa önce planlı ara) kendiliğinden başlar.
import { useState } from 'react'
import { setTimer } from '../cloud/api'
import {
  addMinutes,
  formatClock,
  fromCommand,
  isRunning,
  pause,
  remainingSec,
  resume,
  setBreaks,
  startBreak,
  startRound,
  urgency,
  type Break,
  type TimerCommand,
  type TimerState,
} from '../timer/timer'
import type { TdTournament } from './tdStorage'

const CLOCK = { ok: 'text-slate-900', warn: 'text-amber-600', over: 'text-red-600' } as const

export default function TimerControl({ td, rounds, suggestedMinutes, disabled, timer, now, setLocal, onBigScreen, blockStart }: {
  td: TdTournament
  rounds: number
  suggestedMinutes: number
  disabled: boolean
  /** doluysa tur başlatılamaz (ör. aynı oyuncu iki çiftte) */
  blockStart?: string | null
  timer: TimerState | null
  now: number
  setLocal: (t: TimerState | null) => void
  onBigScreen: () => void
}) {
  const [round, setRound] = useState<number | null>(null) // null: süredeki turu kullan
  const [minutes, setMinutes] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [localBreaks, setLocalBreaks] = useState<Break[]>([]) // süre başlamadan girilen aralar
  const [breakMin, setBreakMin] = useState(15)
  const [newAfter, setNewAfter] = useState(Math.max(1, Math.floor(rounds / 2)))

  const r = round ?? timer?.round ?? 1
  const min = minutes ?? timer?.roundMinutes ?? suggestedMinutes
  const sec = timer ? remainingSec(timer, now) : min * 60
  const running = timer ? isRunning(timer) : false
  const started = timer !== null
  const inBreak = timer?.phase === 'break'
  const breaks = timer ? timer.breaks : localBreaks
  const changeBreaks = (b: Break[]) => {
    const sorted = [...b].sort((x, y) => x.after - y.after)
    if (timer) void send(setBreaks(timer, now, sorted))
    else setLocalBreaks(sorted)
  }

  const send = async (cmd: TimerCommand) => {
    const c = { ...cmd, lastRound: rounds } // eski kayıtlarda son tur yoksa da otomatik geçiş çalışsın
    setError(null)
    const before = timer
    // hemen göster, sunucu onaylayınca canlı güncelleme de gelir
    setLocal(fromCommand(c, Date.now()))
    setRound(null)
    try {
      if (!(await setTimer(td.id, td.adminSecret, c))) throw new Error('Süre ayarlanamadı: turnuva bitmiş ya da yetki yok.')
    } catch (e) {
      setLocal(before)
      setError((e as Error).message)
    }
  }

  const btn = 'h-11 rounded-xl px-4 font-semibold disabled:opacity-40'
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      {blockStart && !disabled && <p className="mb-3 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">⛔ Tur başlatılamaz: {blockStart}</p>}
      <div className="flex flex-wrap items-center gap-6">
        <div>
          <div className="text-sm text-slate-500">
            {!started ? 'Tur süresi' : inBreak ? `☕ Ara · ${timer!.round}. turdan sonra` : `Tur ${timer!.round}${rounds > 1 ? ` / ${rounds}` : ''}`}
            {started && !running && ' · durduruldu'}
          </div>
          <div className={`font-mono text-6xl font-black tabular-nums ${running ? CLOCK[urgency(sec)] : 'text-slate-400'}`}>
            {formatClock(sec)}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {rounds > 1 && (
            <label className="block">
              <span className="text-xs text-slate-500">Tur</span>
              <select
                className="mt-1 block h-11 rounded-xl border border-slate-300 px-2"
                value={r}
                disabled={disabled}
                onChange={e => setRound(Number(e.target.value))}
              >
                {Array.from({ length: rounds }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1}. tur
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block">
            <span className="text-xs text-slate-500">Süre (dk)</span>
            <input
              type="number"
              min={1}
              max={240}
              className="mt-1 block h-11 w-20 rounded-xl border border-slate-300 px-2 text-center"
              value={min}
              disabled={disabled}
              onChange={e => setMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 1)))}
            />
          </label>
          <button
            type="button"
            disabled={disabled || Boolean(blockStart)}
            className={`${btn} bg-emerald-700 text-white`}
            onClick={() => void send(startRound(r, min, breaks, rounds))}
          >
            ▶ {started && !inBreak && r === timer!.round ? 'Turu baştan başlat' : `${r}. turu başlat`}
          </button>
        </div>

        {started && (
          <div className="flex flex-wrap gap-2">
            {running ? (
              <button type="button" disabled={disabled} className={`${btn} bg-slate-800 text-white`} onClick={() => void send(pause(timer!, Date.now()))}>
                ⏸ Durdur
              </button>
            ) : (
              <button type="button" disabled={disabled} className={`${btn} bg-slate-800 text-white`} onClick={() => void send(resume(timer!, Date.now()))}>
                ▶ Devam
              </button>
            )}
            <button type="button" disabled={disabled} className={`${btn} bg-slate-100`} onClick={() => void send(addMinutes(timer!, Date.now(), 1))}>
              +1 dk
            </button>
            <button type="button" disabled={disabled} className={`${btn} bg-slate-100`} onClick={() => void send(addMinutes(timer!, Date.now(), -1))}>
              −1 dk
            </button>
            {timer!.round < rounds && (
              <button
                type="button"
                disabled={disabled || Boolean(blockStart)}
                className={`${btn} bg-emerald-50 text-emerald-800`}
                onClick={() => void send(startRound(timer!.round + 1, min, breaks, rounds))}
              >
                ⏭ {timer!.round + 1}. turu şimdi başlat
              </button>
            )}
            {!inBreak && timer!.round < rounds && (
              <span className="flex items-center gap-1">
                <button type="button" disabled={disabled} className={`${btn} bg-amber-100 text-amber-900`} onClick={() => void send(startBreak(timer!, Date.now(), breakMin))}>
                  ☕ Şimdi ara ver
                </button>
                <input
                  type="number"
                  min={1}
                  max={240}
                  aria-label="Ara süresi (dk)"
                  className="h-11 w-16 rounded-xl border border-slate-300 px-1 text-center"
                  value={breakMin}
                  disabled={disabled}
                  onChange={e => setBreakMin(Math.max(1, Math.min(240, Number(e.target.value) || 1)))}
                />
                <span className="text-sm text-slate-500">dk</span>
              </span>
            )}
          </div>
        )}

        <button type="button" className={`${btn} ml-auto border border-slate-300 bg-white`} onClick={onBigScreen}>
          📺 Büyük ekran
        </button>
      </div>
      {rounds > 1 && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <div className="text-sm font-semibold text-slate-700">Planlı aralar</div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {breaks.length === 0 && <span className="text-sm text-slate-400">Ara yok</span>}
            {breaks.map(b => (
              <span key={b.after} className="flex items-center gap-1 rounded-full bg-amber-50 py-1 pr-1 pl-3 text-sm text-amber-900">
                {b.after}. turdan sonra {b.minutes} dk
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`${b.after}. turdan sonraki arayı sil`}
                  className="h-7 w-7 rounded-full hover:bg-amber-100"
                  onClick={() => changeBreaks(breaks.filter(x => x.after !== b.after))}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <select
              aria-label="Hangi turdan sonra"
              className="h-10 rounded-xl border border-slate-300 px-2"
              value={newAfter}
              disabled={disabled}
              onChange={e => setNewAfter(Number(e.target.value))}
            >
              {Array.from({ length: rounds - 1 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}. turdan sonra
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={240}
              aria-label="Planlı ara süresi (dk)"
              className="h-10 w-16 rounded-xl border border-slate-300 px-1 text-center"
              value={breakMin}
              disabled={disabled}
              onChange={e => setBreakMin(Math.max(1, Math.min(240, Number(e.target.value) || 1)))}
            />
            <span className="text-slate-500">dk</span>
            <button
              type="button"
              disabled={disabled}
              className="h-10 rounded-xl bg-amber-100 px-3 font-semibold text-amber-900 disabled:opacity-40"
              onClick={() => changeBreaks([...breaks.filter(x => x.after !== newAfter), { after: newAfter, minutes: breakMin }])}
            >
              + Ara ekle
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      <p className="mt-2 text-xs text-slate-500">
        Süre bitince sonraki tur kendiliğinden başlar (planlı ara varsa önce ara). Kalan süre masa telefonlarında ve büyük ekranda görünür.
      </p>
    </section>
  )
}

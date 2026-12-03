// Büyük ekran: salondaki ekrana/projeksiyona yansıtılan tur süresi + canlı sıralama.
// Liste ekrana sığmazsa sayfa sayfa kendiliğinden döner.
import { useEffect, useState } from 'react'
import { nameSide, pairLabel, pairNames, type PairNames, type Side } from '../tournament/pairs'
import { signedImps, type ScoringMode, type Standing } from '../tournament/standings'
import { formatClock, isRunning, remainingSec, urgency, type TimerState } from '../timer/timer'

const COLOR = { ok: 'text-white', warn: 'text-amber-300', over: 'text-red-500' } as const
export type BigView = 'both' | 'clock' | 'standings'
const PAGE_SECONDS = 12

export interface BigList {
  title: string
  side: Side
  list: Standing[]
}

function useAutoPage(pages: number) {
  const [page, setPage] = useState(0)
  useEffect(() => {
    if (pages <= 1) return
    const id = window.setInterval(() => setPage(p => (p + 1) % pages), PAGE_SECONDS * 1000)
    return () => window.clearInterval(id)
  }, [pages])
  return pages <= 1 ? 0 : page % pages
}

function Column({ col, rows, page, howell, names, mode }: {
  col: BigList
  rows: number
  page: number
  howell: boolean
  names: PairNames
  mode: ScoringMode
}) {
  const pages = Math.max(1, Math.ceil(col.list.length / rows))
  const p = page % pages
  const shown = col.list.slice(p * rows, p * rows + rows)
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-[1vh] flex items-baseline justify-between text-[2.2vh] font-semibold text-slate-400">
        <span>{col.title}</span>
        {pages > 1 && (
          <span>
            {p + 1}/{pages}
          </span>
        )}
      </div>
      <table className="w-full">
        <tbody>
          {shown.map(s => {
            const scored = s.top > 0 || s.boards > 0
            return (
              <tr key={s.pair} className="border-t border-white/10 text-[3.2vh] leading-tight">
                <td className="w-[2.6em] py-[0.6vh] font-black text-emerald-300 tabular-nums">{scored ? s.place : '–'}</td>
                <td className="truncate py-[0.6vh]">
                  <span className="font-bold">{pairLabel(howell, col.side, s.pair)}</span>{' '}
                  <span className="text-slate-300">{pairNames(names, nameSide(howell, col.side), s.pair)}</span>
                </td>
                <td className="w-[5em] py-[0.6vh] text-right font-bold tabular-nums">
                  {!scored ? '' : mode === 'imp' ? signedImps(s.imps) : `%${s.percent.toFixed(1)}`}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default function BigScreen({ name, timer, now, rounds, lists, howell, names, mode, progress, onClose }: {
  name: string
  timer: TimerState | null
  now: number
  rounds: number
  lists: BigList[]
  howell: boolean
  names: PairNames
  mode: ScoringMode
  progress: { done: number; total: number }
  onClose: () => void
}) {
  const [view, setView] = useState<BigView>('both')

  useEffect(() => {
    const el = document.documentElement
    if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {})
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === '1') setView('both')
      if (e.key === '2') setView('clock')
      if (e.key === '3') setView('standings')
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    }
  }, [onClose])

  const rows = view === 'standings' ? 16 : 10
  const pages = Math.max(1, ...lists.map(c => Math.ceil(c.list.length / rows)))
  const page = useAutoPage(pages)

  const sec = timer ? remainingSec(timer, now) : 0
  const u = urgency(sec)
  const running = timer ? isRunning(timer) : false
  const roundText = timer ? `Tur ${timer.round}${rounds > 1 ? ` / ${rounds}` : ''}` : ''
  const clockColor = running ? COLOR[u] : 'text-slate-500'

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 p-[3vh] text-white select-none">
      {view === 'clock' ? (
        <div className="flex flex-1 flex-col items-center justify-center">
          <div className="text-[3vw] font-semibold text-slate-400">{name}</div>
          {timer ? (
            <>
              <div className="text-[5vw] font-bold text-slate-300">{roundText}</div>
              <div className={`font-mono text-[24vw] leading-none font-black tabular-nums ${clockColor}`}>{formatClock(sec)}</div>
              <div className="mt-4 h-[5vw] text-[3.5vw] font-semibold">
                {!running ? <span className="text-slate-400">⏸ Durduruldu</span> : u === 'over' ? <span className="text-red-500">Süre doldu</span> : null}
              </div>
            </>
          ) : (
            <div className="text-[5vw] text-slate-400">Süre henüz başlatılmadı</div>
          )}
        </div>
      ) : (
        <>
          <header className="flex items-center gap-[3vw] border-b border-white/10 pb-[2vh]">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[4vh] font-bold">{name}</div>
              <div className="text-[2.4vh] text-slate-400">
                Canlı sıralama · {mode === 'imp' ? 'IMP' : 'Yüzde'} · {progress.done}/{progress.total} skor girildi
              </div>
            </div>
            {view === 'both' &&
              (timer ? (
                <div className="text-right">
                  <div className="text-[2.6vh] font-semibold text-slate-400">
                    {roundText}
                    {!running && ' · durduruldu'}
                  </div>
                  <div className={`font-mono text-[11vh] leading-none font-black tabular-nums ${clockColor}`}>{formatClock(sec)}</div>
                </div>
              ) : (
                <div className="text-[2.6vh] text-slate-500">Süre başlatılmadı</div>
              ))}
          </header>
          <div className="flex min-h-0 flex-1 gap-[4vw] pt-[2vh]">
            {lists.map(c => (
              <Column key={c.title} col={c} rows={rows} page={page} howell={howell} names={names} mode={mode} />
            ))}
          </div>
        </>
      )}

      <div className="absolute right-[2vh] bottom-[2vh] flex gap-2 opacity-40 transition hover:opacity-100">
        {(
          [
            ['both', 'Saat + sıralama'],
            ['clock', 'Sadece saat'],
            ['standings', 'Sadece sıralama'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setView(id)}
            className={`rounded-full px-4 py-2 text-sm ${view === id ? 'bg-white text-slate-900' : 'bg-white/10 text-slate-300'}`}
          >
            {label}
          </button>
        ))}
        <button type="button" onClick={onClose} className="rounded-full bg-white/10 px-4 py-2 text-sm text-slate-300">
          Kapat (Esc)
        </button>
      </div>
    </div>
  )
}

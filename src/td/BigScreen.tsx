// Büyük ekran: salondaki ekrana/projeksiyona yansıtılan tur süresi + canlı sıralama.
// Ayrı bir pencerede açılır (/hakem?ekran=1); hakem bu sırada panelde çalışmaya devam eder.
// Liste ekrana sığmazsa sayfa sayfa kendiliğinden döner.
import { useEffect, useState } from 'react'
import { isHowell, movementOf, pairNumbers } from '../tournament/movement'
import { nameSide, pairLabel, pairNames, type PairNames, type Side } from '../tournament/pairs'
import { combinedStandings, computeStandings, signedImps, type ScoringMode, type Standing } from '../tournament/standings'
import { formatClock, isRunning, remainingSec, urgency } from '../timer/timer'
import { useTimer } from '../timer/useTimer'
import { progressCount } from './progress'
import type { TdTournament } from './tdStorage'
import { useTdLive } from './useTdLive'
import { useBye } from '../cloud/useBye'

const COLOR = { ok: 'text-slate-900', warn: 'text-amber-600', over: 'text-red-600' } as const
type BigView = 'both' | 'clock' | 'standings'
const PAGE_SECONDS = 12
const GROUP = 5 // Magic Contest gibi beşerli gruplar

function useAutoPage(pages: number) {
  const [page, setPage] = useState(0)
  useEffect(() => {
    if (pages <= 1) return
    const id = window.setInterval(() => setPage(p => (p + 1) % pages), PAGE_SECONDS * 1000)
    return () => window.clearInterval(id)
  }, [pages])
  return pages <= 1 ? 0 : page % pages
}

interface BigList {
  title: string
  side: Side
  list: Standing[]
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
      <div className="mb-[1vh] flex items-baseline justify-between border-b-2 border-slate-800 pb-[0.5vh] text-[2.6vh] font-bold">
        <span>{col.title}</span>
        {pages > 1 && (
          <span className="text-slate-400">
            {p + 1}/{pages}
          </span>
        )}
      </div>
      <table className="w-full table-fixed">
        <colgroup>
          <col className="w-[2.8em]" />
          <col className="w-[4.2em]" />
          <col />
        </colgroup>
        <tbody>
          {shown.map((s, i) => {
            const scored = s.boards > 0
            const gap = i > 0 && (p * rows + i) % GROUP === 0
            return (
              <tr key={s.pair} className={`text-[2.9vh] leading-tight ${gap ? 'border-t-[2vh] border-white' : ''}`}>
                <td className="py-[0.35vh] font-black text-emerald-700 tabular-nums">{scored ? s.place : '–'}</td>
                <td className="py-[0.35vh] text-right font-bold tabular-nums">
                  {!scored ? '' : mode === 'imp' ? signedImps(s.imps) : s.percent.toFixed(1)}
                </td>
                <td className="truncate py-[0.35vh] pl-[1.2em]">
                  <span className="text-slate-500">{pairLabel(howell, col.side, s.pair)}</span>{' '}
                  <span className="font-semibold">{pairNames(names, nameSide(howell, col.side), s.pair)}</span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default function BigScreen({ td, initialMode }: { td: TdTournament; initialMode: ScoringMode }) {
  const [bye, setByeState] = useState(td.bye)
  useBye(td.id, setByeState) // geç gelen çift eklenince sıralamada da görünsün
  const m = movementOf({ ...td, bye })
  const howell = isHowell(m)
  const { results, names, live } = useTdLive(td.id)
  const { timer, now } = useTimer(td.id)
  const [view, setView] = useState<BigView>('both')
  const [mode, setMode] = useState<ScoringMode>(initialMode)

  useEffect(() => {
    document.title = `Büyük ekran · ${td.name}`
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') setView('both')
      if (e.key === '2') setView('clock')
      if (e.key === '3') setView('standings')
      if (e.key === 'y' || e.key === 'Y') setMode('mp')
      if (e.key === 'i' || e.key === 'I') setMode('imp')
      if (e.key === 'f' || e.key === 'F') toggleFull()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [td.name])

  const { ns, ew } = pairNumbers(m)
  const st = howell ? combinedStandings(results, ns, mode) : computeStandings(results, ns, ew, mode)
  const lists: BigList[] = howell
    ? [{ title: 'Genel sıralama', side: 'NS', list: st.ns }]
    : [
        { title: 'Kuzey-Güney', side: 'NS', list: st.ns },
        { title: 'Doğu-Batı', side: 'EW', list: st.ew },
      ]
  const { done, total } = progressCount(m, results)

  const rows = view === 'standings' ? 15 : 12
  const pages = Math.max(1, ...lists.map(c => Math.ceil(c.list.length / rows)))
  const page = useAutoPage(pages)

  const sec = timer ? remainingSec(timer, now) : 0
  const u = urgency(sec)
  const running = timer ? isRunning(timer) : false
  const roundText = timer ? `Tur ${timer.round}${m.rounds.length > 1 ? ` / ${m.rounds.length}` : ''}` : ''
  const clockColor = running ? COLOR[u] : 'text-slate-400'

  return (
    <div className="fixed inset-0 flex flex-col bg-white p-[3vh] text-slate-900 select-none">
      {view === 'clock' ? (
        <div className="flex flex-1 flex-col items-center justify-center">
          <div className="text-[3vw] font-semibold text-slate-500">{td.name}</div>
          {timer ? (
            <>
              <div className="text-[5vw] font-bold text-slate-600">{roundText}</div>
              <div className={`font-mono text-[24vw] leading-none font-black tabular-nums ${clockColor}`}>{formatClock(sec)}</div>
              <div className="mt-4 h-[5vw] text-[3.5vw] font-semibold">
                {!running ? <span className="text-slate-400">⏸ Durduruldu</span> : u === 'over' ? <span className="text-red-600">Süre doldu</span> : null}
              </div>
            </>
          ) : (
            <div className="text-[5vw] text-slate-400">Süre henüz başlatılmadı</div>
          )}
        </div>
      ) : (
        <>
          <header className="flex items-center gap-[3vw] border-b border-slate-200 pb-[1.5vh]">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[4vh] font-bold">{td.name}</div>
              <div className="text-[2.3vh] text-slate-500">
                {td.date} · {mode === 'imp' ? 'IMP' : 'Yüzde'} · {done}/{total} skor girildi
                {!live && ' · bağlanıyor…'}
              </div>
            </div>
            {view === 'both' &&
              (timer ? (
                <div className="text-right">
                  <div className="text-[2.6vh] font-semibold text-slate-500">
                    {roundText}
                    {!running && ' · durduruldu'}
                  </div>
                  <div className={`font-mono text-[10vh] leading-none font-black tabular-nums ${clockColor}`}>{formatClock(sec)}</div>
                </div>
              ) : (
                <div className="text-[2.6vh] text-slate-400">Süre başlatılmadı</div>
              ))}
          </header>
          <div className="flex min-h-0 flex-1 gap-[4vw] pt-[2vh]">
            {lists.map(c => (
              <Column key={c.title} col={c} rows={rows} page={page} howell={howell} names={names} mode={mode} />
            ))}
          </div>
        </>
      )}

      <div className="absolute right-[2vh] bottom-[2vh] flex flex-wrap justify-end gap-2 opacity-25 transition hover:opacity-100">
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
            className={`rounded-full px-4 py-2 text-sm ${view === id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            {label}
          </button>
        ))}
        <button type="button" onClick={() => setMode(mode === 'imp' ? 'mp' : 'imp')} className="rounded-full bg-slate-100 px-4 py-2 text-sm text-slate-700">
          {mode === 'imp' ? 'Yüzdeye geç' : "IMP'ye geç"}
        </button>
        <button type="button" onClick={toggleFull} className="rounded-full bg-emerald-700 px-4 py-2 text-sm text-white">
          ⛶ Tam ekran
        </button>
      </div>
    </div>
  )
}

function toggleFull() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  else void document.documentElement.requestFullscreen?.().catch(() => {})
}

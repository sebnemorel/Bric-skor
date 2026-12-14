// Hakem ekranı · canlı kontrol: tur süresi, masa ilerlemesi, sıralama, skor düzeltme, bitirme.
import { useEffect, useRef, useState } from 'react'
import { adminWriteResult, clearMcBoards, finishTournament, upsertPair, type Player } from '../cloud/api'
import MasterEditor from '../components/MasterEditor'
import { isHowell, sharedNumbers, type Movement, movementOf } from '../tournament/movement'
import { officialStandings } from '../tournament/standingsFor'
import { useMcBoards } from '../cloud/useMcBoards'
import { mcDifferences } from '../mc/mcPages'
import SourceBadge from '../components/SourceBadge'
import McResultsCard from './McResultsCard'
import { useMcAutoFix } from './useMcAutoFix'
import { nameSide, pairLabel, pairNames, type PairNames, type Side } from '../tournament/pairs'
import { formatResult, isArtificial, resultKey, type Results } from '../tournament/results'
import { progressCount } from './progress'
import ScoringToggle from '../components/ScoringToggle'
import { signedImps, type ScoringMode, type Standing } from '../tournament/standings'
import { useTimer } from '../timer/useTimer'
import TimerControl from './TimerControl'
import TdCallsCard from './TdCallsCard'
import HandsCard from './HandsCard'
import { FIX_DAYS, hasBye, openBigScreen, type TdTournament } from './tdStorage'
import ByeCard from './ByeCard'
import { sameBye, useBye } from '../cloud/useBye'
import type { ByeInfo } from '../tournament/movement'
import { useTdLive } from './useTdLive'
import { buildLookup, loadVize, namesFromLicenses } from './vize'
import { resultLink } from '../cloud/resultLink'
import PairNamesCard from './PairNamesCard'
import { tournamentDuplicates } from './duplicates'

const MINUTES_PER_BOARD = 7.5

function signed(n: number) {
  return n > 0 ? `+${n}` : `${n}`
}

function ProgressGrid({ m, results, currentRound, openBoard }: {
  m: Movement
  results: Results
  currentRound: number | null
  openBoard: (b: number) => void
}) {
  const single = m.rounds.length === 1
  const tables = Array.from({ length: m.tables }, (_, i) => i + 1)
  const boards = single ? m.rounds[0][0].boards : []
  return (
    <section className="overflow-x-auto rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-lg font-bold">Masalar</h2>
      <table className="border-separate border-spacing-1 text-center text-sm">
        <thead>
          <tr className="text-xs text-slate-500">
            <th className="w-16" />
            {single
              ? boards.map(b => (
                  <th key={b}>
                    <button type="button" onClick={() => openBoard(b)} className="h-7 w-8 rounded font-semibold hover:bg-emerald-50" title={`Board ${b} sonuçları`}>
                      {b}
                    </button>
                  </th>
                ))
              : m.rounds.map((_, i) => (
                  <th key={i} className={`min-w-20 rounded px-2 py-1 ${currentRound === i + 1 ? 'bg-emerald-100 text-emerald-900' : ''}`}>
                    {i + 1}. tur
                  </th>
                ))}
          </tr>
        </thead>
        <tbody>
          {tables.map(t => (
            <tr key={t}>
              <th className="pr-2 text-left font-semibold whitespace-nowrap">Masa {t}</th>
              {single
                ? boards.map(b => {
                    const a = m.rounds[0][t - 1]
                    const r = a.ew === null ? undefined : results[resultKey(b, a.ns)]
                    return (
                      <td
                        key={b}
                        title={r ? `Board ${b}: ${formatResult(r)} (K-G ${signed(r.nsScore)})` : `Board ${b}: girilmedi`}
                        className={`h-8 w-8 rounded ${a.ew === null ? 'bg-slate-50' : r ? 'bg-emerald-500 text-white' : 'bg-slate-100'}`}
                      >
                        {r ? '✓' : ''}
                      </td>
                    )
                  })
                : m.rounds.map((tablesInRound, i) => {
                    const a = tablesInRound[t - 1]
                    if (a.ew === null) return <td key={i} className="rounded bg-slate-50 text-xs text-slate-400">bye</td>
                    const done = a.boards.filter(b => results[resultKey(b, a.ns)]).length
                    const all = a.boards.length
                    return (
                      <td
                        key={i}
                        title={`Boardlar ${a.boards.join(', ')} · K-G ${a.ns} – D-B ${a.ew}`}
                        className={`h-9 rounded font-semibold ${
                          done === all ? 'bg-emerald-500 text-white' : done > 0 ? 'bg-amber-200 text-amber-900' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {done}/{all}
                      </td>
                    )
                  })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function StandingList({ title, list, side, howell, names, mode }: {
  title: string
  list: Standing[]
  side: Side
  howell: boolean
  names: PairNames
  mode: ScoringMode
}) {
  return (
    <div>
      <h3 className="mb-1 text-sm font-semibold text-slate-500">{title}</h3>
      <table className="w-full text-sm">
        <tbody>
          {list.map(s => (
            <tr key={s.pair} className="border-t border-slate-100">
              <td className="w-8 py-1.5 font-bold">{s.top > 0 ? s.place : '–'}</td>
              <td className="py-1.5">
                <span className="font-semibold">{pairLabel(howell, side, s.pair)}</span>{' '}
                <span className="text-slate-600">{pairNames(names, nameSide(howell, side), s.pair)}</span>
              </td>
              <td className="py-1.5 text-right font-semibold tabular-nums">{s.top === 0 ? (
                  ''
                ) : mode === 'imp' ? (
                  `${signedImps(s.imps)} IMP`
                ) : (
                  <>
                    <span className="mr-2 font-normal text-slate-500">
                      {s.mp}/{s.top} MP
                    </span>
                    %{s.percent.toFixed(1)}
                  </>
                )}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function LiveTab({ td, players, onFinished, onBye }: {
  td: TdTournament
  players: Player[]
  onFinished: () => void
  onBye: (bye: ByeInfo) => void
}) {
  const m = movementOf(td)
  const howell = isHowell(m)
  const shared = sharedNumbers(m) // numaralar tekil: isimler 'NS-n' altında
  const { results, setResults, names, live, error } = useTdLive(td.id)

  // Masadan sadece lisans numarası girildiyse isimleri bu bilgisayarın vize listesinden yaz
  const filled = useRef(new Set<string>())
  const vizeLoaded = Boolean(loadVize())
  const waiting = Object.values(names).filter(p => (p.mp1 && !p.player1.trim()) || (p.mp2 && !p.player2.trim())).length
  useEffect(() => {
    if (td.finished) return
    const find = buildLookup(players, loadVize()?.map ?? null)
    for (const { key, info } of namesFromLicenses(names, find)) {
      const sig = `${key}|${info.mp1 ?? ''}|${info.mp2 ?? ''}`
      if (filled.current.has(sig)) continue
      filled.current.add(sig)
      upsertPair(td.id, key, info).catch(() => filled.current.delete(sig))
    }
  }, [names, players, td.id, td.finished])
  const { timer, now, setLocal } = useTimer(td.id)
  const mc = useMcBoards(td.id)
  const [appCalc, setAppCalc] = useState(false) // MC verisi varken uygulamanın hesabını görmek için
  // başka bir hakem cihazı eksik çifti değiştirdiyse burada da güncelle
  useBye(td.id, b => {
    if (!sameBye(td.bye, b)) onBye(b)
  })
  const [editBoard, setEditBoard] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [mode, setMode] = useState<ScoringMode>(td.movementData?.scoring === 'imp' ? 'imp' : 'mp') // varsayılan: MP (kulüpte genelde MP oynanıyor)
  const finished = Boolean(td.finished)
  // bittikten sonra da hakem 7 gün boyunca skor düzeltebilir (telefonlar kilitli)
  const [canFix] = useState(() => Date.now() - td.createdAt < FIX_DAYS * 864e5)
  // MC'li turnuvada MC'de değişen skor uygulamaya da yazılır (MC resmî)
  const mcLog = useMcAutoFix(td, m, results, setResults, mc, canFix)

  if (editBoard !== null) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        {!finished && <TdCallsCard td={td} />}
        <MasterEditor
          name={td.name}
          m={m}
          results={results}
          initialBoard={editBoard}
          backLabel="Canlı ekran"
          mode={mode}
          save={(board, ns, r) => adminWriteResult(td.id, td.adminSecret, board, ns, r)}
          onResults={setResults}
          back={() => setEditBoard(null)}
        />
      </div>
    )
  }

  const { done, total } = progressCount(m, results)
  const st = officialStandings(m, results, mode, appCalc ? [] : mc)
  const mcPages = mc.filter(p => p.board >= 1 && p.board <= m.totalBoards)
  const diffs = mcDifferences(mcPages, (b, ns) => {
    const r = results[resultKey(b, ns)]
    return r && (isArtificial(r) || r.adj) ? undefined : (r?.nsScore ?? null)
  })
  const diffBoards = new Set(diffs.filter(d => d.app !== null).map(d => d.board))
  const allBoards = [...new Set(m.rounds.flat().flatMap(a => a.boards))].sort((x, y) => x - y)
  const suggested = Math.round(td.boardsPerRound * MINUTES_PER_BOARD)
  const dups = tournamentDuplicates(m, names)

  return (
    <div className="space-y-6">
      {!finished && <TdCallsCard td={td} />}
      <TimerControl
        onBigScreen={() => openBigScreen(mode)}
        td={td}
        rounds={m.rounds.length}
        suggestedMinutes={suggested}
        disabled={finished}
        blockStart={dups.length > 0 ? `aynı oyuncu birden fazla çiftte (${dups.map(d => `${d.name}: ${d.pairs.join(', ')}`).join('; ')}). Aşağıdaki "Çiftler ve isimler"den düzeltin.` : null}
        timer={timer}
        now={now}
        setLocal={setLocal}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-4 shadow-sm">
            <div>
              <div className="text-sm text-slate-500">Girilen skor</div>
              <div className="text-2xl font-bold">
                {done} <span className="text-slate-400">/ {total}</span>
              </div>
            </div>
            <div className="h-3 min-w-40 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${total ? (100 * done) / total : 0}%` }} />
            </div>
            <span className="flex items-center gap-2 text-sm text-slate-600">
              <span className={`h-2.5 w-2.5 rounded-full ${live ? 'bg-emerald-500' : 'bg-amber-400'}`} />
              {live ? 'Canlı' : 'Bağlanıyor…'}
            </span>
            <button
              type="button"
              title={resultLink(td.id)}
              onClick={() => {
                void navigator.clipboard?.writeText(`${td.name} sonuçları: ${resultLink(td.id)}`).then(() => {
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2500)
                })
              }}
              className="h-11 rounded-xl border border-emerald-700 px-4 font-semibold text-emerald-800"
            >
              {copied ? '✓ Kopyalandı' : '🔗 Sonuç linki'}
            </button>
            {finished ? (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium">🏁 Bitirildi · telefonlar kilitli</span>
            ) : (
              <button
                type="button"
                disabled={busy}
                className="h-11 rounded-xl bg-slate-800 px-4 font-semibold text-white disabled:opacity-40"
                onClick={async () => {
                  const missing = total - done
                  const warn = missing > 0 ? `\n\nDikkat: ${missing} skor henüz girilmedi.` : ''
                  if (!window.confirm(`Turnuva bitirilsin mi? Skorlar kilitlenir ve turnuva arşive geçer.${warn}`)) return
                  setBusy(true)
                  setMsg(null)
                  try {
                    if (!(await finishTournament(td.id, td.adminSecret))) throw new Error('Bitirilemedi: yetki yok.')
                    onFinished()
                  } catch (e) {
                    setMsg((e as Error).message)
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                🏁 Turnuvayı bitir
              </button>
            )}
          </section>
          {(error || msg) && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error ?? msg}</p>}
          {waiting > 0 && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              {waiting} çiftte masadan girilen lisans numarası için isim bekleniyor.{' '}
              {vizeLoaded
                ? 'Numara vize listesinde yoksa ismi aşağıdaki "Çiftler ve isimler" bölümünden elle yazın.'
                : 'Bu bilgisayarda vize listesi yok: Oyuncular sekmesinden yükleyin.'}
            </p>
          )}

          {(!finished || canFix) && <PairNamesCard tid={td.id} secret={td.adminSecret} m={m} names={names} players={players} finished={finished} mc={Boolean(td.mc)} />}

          {hasBye(td) && !finished && <ByeCard td={td} names={names} currentRound={timer?.round ?? null} onBye={onBye} />}

          {td.mc && mcPages.length === 0 && done > 0 && (
            <p className="rounded-2xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900">
              🎩 Magic Contest puanları henüz gelmedi. Magic Contest'te <b>bir kez</b> (sonra hep açık kalır):{' '}
              <b>Result menu → Current standing → Create current standing → OK</b>. Köprü açıksa puanlar birkaç saniyede gelir.
            </p>
          )}

          <HandsCard td={td} m={m} resultsCount={Object.keys(results).length} />

          {mcPages.length > 0 && (
            <McResultsCard
              pages={mcPages}
              diffs={diffs}
              log={mcLog}
              appCalc={appCalc}
              setAppCalc={setAppCalc}
              openBoard={b => canFix && setEditBoard(b)}
              clear={async () => {
                if (!window.confirm("Magic Contest'ten gelen sonuçlar silinsin mi? Sıralama yine uygulamanın hesabıyla gösterilir. (Köprü açıksa MC'de sıralamayı yeniden yazdırınca tekrar gelir.)")) return
                await clearMcBoards(td.id, td.adminSecret).catch(e => setMsg((e as Error).message))
              }}
            />
          )}

          <ProgressGrid m={m} results={results} currentRound={timer?.round ?? null} openBoard={b => canFix && setEditBoard(b)} />

          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold">Board sonuçları ve düzeltme</h2>
            <p className="mb-3 text-sm text-slate-500">
              {!finished
                ? 'Bir boarda tıkla: bütün masaların sonuçlarını gör, gerekirse düzelt ya da sil.'
                : canFix
                  ? 'Turnuva bitti, telefonlar kilitli. Hakem kuruluştan sonraki 7 gün boyunca buradan düzeltebilir; düzeltince sonuç linki ve çıktılar da güncellenir.'
                  : 'Turnuva 7 günden eski: skorlar sadece Arşiv\'den kulüp yöneticisi parolasıyla düzeltilebilir.'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {allBoards.map(b => {
                const n = Object.values(results).filter(r => r.board === b).length
                const diff = diffBoards.has(b)
                return (
                  <button
                    key={b}
                    type="button"
                    disabled={!canFix}
                    onClick={() => setEditBoard(b)}
                    className={`h-10 min-w-10 rounded-lg px-2 font-semibold disabled:opacity-50 ${diff ? 'bg-red-100 text-red-800 ring-2 ring-red-300 hover:bg-red-200' : 'bg-slate-100 hover:bg-emerald-100'}`}
                    title={diff ? `${n} sonuç · Magic Contest'te farklı` : `${n} sonuç`}
                  >
                    {b}
                  </button>
                )
              })}
            </div>
          </section>
        </div>

        <section className="h-fit space-y-4 rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Canlı sıralama</h2>
            <ScoringToggle mode={mode} onChange={setMode} />
          </div>
          {mode === 'mp' && (mcPages.length > 0 || st.source.kind === 'mc') && <SourceBadge source={st.source} />}
          {howell ? (
            <StandingList title="Bütün çiftler" list={st.ns} side="NS" howell names={names} mode={mode} />
          ) : (
            <>
              <StandingList title="Kuzey-Güney" list={st.ns} side="NS" howell={shared} names={names} mode={mode} />
              <StandingList title="Doğu-Batı" list={st.ew} side="EW" howell={shared} names={names} mode={mode} />
            </>
          )}
        </section>
      </div>
    </div>
  )
}

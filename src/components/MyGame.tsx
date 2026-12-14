// "Benim turnuvam": oyuncunun kişisel sayfası — sonucum, performansım ve skor kartım (Bridgemate uygulamasındaki gibi).
import { useEffect, useMemo, useState } from 'react'
import { cloudEnabled, myClaim } from '../cloud/api'
import { useMcBoards } from '../cloud/useMcBoards'
import { sharedNumbers, type Movement } from '../tournament/movement'
import { myGame, type MyBoard, type Role } from '../tournament/myGame'
import { pairSeat, parseSlot, type MyPair } from '../tournament/myPair'
import { nameSide, pairLabel, pairNames, type Side } from '../tournament/pairs'
import { isArtificial, leadLabel } from '../tournament/results'
import type { Seat } from '../scoring/score'
import type { ScoredResult } from '../tournament/standings'
import type { Tournament } from '../tournament/storage'
import { BoardDiagram } from './BoardHeader'
import SourceBadge from './SourceBadge'
import { BackButton, Card } from './ui'
import { useHands } from '../cloud/useHands'
import HandDiagram from './HandDiagram'
import DDAnalysis from './DDAnalysis'
import PlayBoard from './PlayBoard'

const ROLE: Record<Role, string> = {
  declarer: 'Deklaran',
  dummy: 'Yer (partner deklaran)',
  defender: 'Defans',
  'decl-side': 'Deklaran taraf',
}
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`)
const pct = (n: number | null) => (n === null ? '–' : `%${n.toFixed(2)}`)
const tone = (p: number | null) =>
  p === null ? 'text-slate-400' : p >= 60 ? 'text-emerald-700' : p <= 40 ? 'text-red-700' : 'text-slate-800'

export default function MyGame({ tournament, m, me, back, standings }: {
  tournament: Tournament
  m: Movement
  me: MyPair
  back: () => void
  /** Sıralama sekmesinin içeriği (sekmeler kaybolmasın diye burada gösterilir) */
  standings: React.ReactNode
}) {
  const shared = sharedNumbers(m)
  // hangi oyuncuyum? (1: Kuzey/Doğu, 2: Güney/Batı) — telefonun bağlı olduğu oyuncu
  const [claim, setClaim] = useState<{ code?: string; idx: 1 | 2 | null }>({ idx: null })
  const code = tournament.cloud?.code
  useEffect(() => {
    if (!code || !cloudEnabled) return
    let off = false
    void myClaim(code).then(slot => {
      const p = slot ? parseSlot(slot) : null
      if (!off && p && p.pair.number === me.number && (shared || p.pair.side === me.side)) setClaim({ code, idx: p.idx })
    })
    return () => {
      off = true
    }
  }, [code, me.number, me.side, shared])
  const idx = claim.code === code ? claim.idx : null
  const mc = useMcBoards(tournament.cloud?.id)
  const hands = useHands(tournament.cloud?.id, Object.keys(tournament.results).length)
  const g = useMemo(() => myGame(m, tournament.results, me, idx, mc), [m, tournament.results, me, idx, mc])

  const names = tournament.names
  const label = (side: Side, n: number) => pairLabel(shared, nameSide(shared, side), n)
  const who = (side: Side, n: number) => pairNames(names, nameSide(shared, side), n)
  const myNames = who(me.side, me.number)
  const meName = idx ? names?.[`${nameSide(shared, me.side)}-${me.number}`]?.[idx === 1 ? 'player1' : 'player2'] : undefined

  const [tab, setTab] = useState<'genel' | 'yon' | 'skor' | 'sira'>('genel')
  const [boardView, setBoardView] = useState<number | null>(null)
  const [order, setOrder] = useState<'tur' | 'board'>('tur')

  // o boardu bizim masada kim hangi elle oynadı (isim girildiyse)
  const player = (side: Side, n: number, i: 1 | 2) =>
    names?.[`${nameSide(shared, side)}-${n}`]?.[i === 1 ? 'player1' : 'player2']?.trim() || undefined
  const seatNames = (b: MyBoard): Partial<Record<Seat, string>> => {
    const opp: Side = b.dir === 'NS' ? 'EW' : 'NS'
    const [a1, a2, o1, o2] = [player(me.side, me.number, 1), player(me.side, me.number, 2), player(opp, b.opponent, 1), player(opp, b.opponent, 2)]
    return b.dir === 'NS' ? { N: a1, S: a2, E: o1, W: o2 } : { E: a1, W: a2, N: o1, S: o2 }
  }

  if (boardView !== null) {
    return (
      <BoardPage
        g={g}
        board={boardView}
        hands={hands}
        label={label}
        seatNames={seatNames}
        onBoard={setBoardView}
        back={() => setBoardView(null)}
      />
    )
  }

  // turlara göre: rakip, yön, boardlar ve turun ortalaması
  let cumSum = 0
  let cumN = 0
  const rounds = [...new Set(g.boards.map(b => b.round))].map(r => {
    const bs = g.boards.filter(b => b.round === r)
    const scored = bs.filter(b => b.percent !== null)
    for (const b of scored) cumSum += b.percent!
    cumN += scored.length
    return {
      round: r,
      boards: bs,
      table: bs[0].table,
      dir: bs[0].dir,
      opponent: bs[0].opponent,
      avg: scored.length ? scored.reduce((a, b) => a + b.percent!, 0) / scored.length : null,
      /** kümülatif ortalama: bu tur dahil o ana kadarki bütün puanlanmış boardlar */
      cum: cumN ? cumSum / cumN : null,
    }
  })
  // oturduğumuz (bye) turlar
  const byeRounds = m.rounds.map((_, i) => i + 1).filter(r => pairSeat(m, r, me)?.opponent === null)
  const oppNames = (dir: Side, n: number) => who(dir === 'NS' ? 'EW' : 'NS', n)

  return (
    <div className="space-y-4">
      <BackButton onClick={back}>Masama dön</BackButton>

      <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-200 p-1 text-sm font-semibold">
        {(
          [
            ['genel', 'Genel bakış'],
            ['yon', 'Yön kartı'],
            ['skor', 'Skor kağıdı'],
            ['sira', 'Sıralama'],
          ] as const
        ).map(([id, t]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`h-11 rounded-lg leading-tight ${tab === id ? 'bg-white shadow-sm' : 'text-slate-600'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'genel' && (
        <>
      <Card className="space-y-1">
            <div className="text-sm text-slate-500">{tournament.name}</div>
            <div className="text-lg font-bold leading-tight">{meName || myNames || label(me.side, me.number)}</div>
            {(meName || myNames) && (
              <div className="text-sm text-slate-500">
                {label(me.side, me.number)}
                {meName && myNames ? ` · ${myNames}` : ''}
              </div>
            )}
              </Card>

              <section className="grid grid-cols-3 gap-2 text-center">
            {[
              [g.rounds, 'Tur'],
              [g.boardsToPlay, 'Oynanacak board'],
              [g.boardsPlayed, 'Oynanan board'],
            ].map(([n, t]) => (
              <div key={t} className="rounded-2xl bg-white p-3 shadow-sm">
                <div className="text-3xl font-black leading-none">{n}</div>
                <div className="mt-1 text-xs text-slate-500">{t}</div>
              </div>
            ))}
              </section>

              <Card className="space-y-2">
            <div className="text-sm font-medium text-slate-500">Sonucum</div>
            {g.standing ? (
              <div className="flex items-end justify-between">
                <div className="text-4xl font-black">%{g.standing.percent.toFixed(2)}</div>
                <button type="button" onClick={() => setTab('sira')} className="text-right">
                  <div className="text-4xl font-black leading-none">
                    {g.standing.place}
                    <span className="text-lg font-bold">.</span>
                  </div>
                  <div className="text-xs text-slate-500">{g.of} çift içinde · sıralama ›</div>
                </button>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Boardlarınız başka masalarda da oynanınca yüzde ve sıra burada görünür.</p>
            )}
            {g.source.kind === 'mc' && <SourceBadge source={g.source} />}
              </Card>

              <Card className="space-y-2">
            <div className="text-sm font-medium text-slate-500">Performansım</div>
            <table className="w-full text-left">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="py-1 font-medium">Oynadığım</th>
                  <th className="py-1 text-center font-medium">Board</th>
                  <th className="py-1 text-right font-medium">Ortalama</th>
                </tr>
              </thead>
              <tbody>
                {g.roles.map(r => (
                  <tr key={r.role} className="border-t border-slate-100">
                    <td className="py-2">{ROLE[r.role]}</td>
                    <td className="py-2 text-center">{r.boards}</td>
                    <td className={`py-2 text-right font-semibold ${tone(r.average)}`}>{pct(r.average)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {idx === null && (
              <p className="text-xs text-slate-500">
                Deklaran ve yer ayrımı için telefonun bir oyuncuya bağlı olması gerekir (başta isminizi seçtiğiniz ekran).
              </p>
            )}
              </Card>

        </>
      )}

      {tab === 'yon' && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          {m.rounds.map((_, i) => {
            const r = i + 1
            const s = pairSeat(m, r, me)
            const live = rounds.find(x => x.round === r)
            return (
              <div key={r} className="flex items-center gap-3 border-t border-slate-100 px-4 py-3 first:border-t-0">
                <div className="w-14 text-center">
                  <div className="text-xs text-slate-500">Tur</div>
                  <div className="text-2xl font-black leading-none">{r}</div>
                </div>
                {!s || s.opponent === null ? (
                  <div className="text-slate-500">Bye (bu tur oynamıyorsunuz)</div>
                ) : (
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">
                      Masa {s.table} · {s.dir === 'NS' ? 'K-G' : 'D-B'}
                    </div>
                    <div className="truncate text-sm text-slate-600">
                      {label(s.dir === 'NS' ? 'EW' : 'NS', s.opponent)}
                      {oppNames(s.dir, s.opponent) ? ` · ${oppNames(s.dir, s.opponent)}` : ''}
                    </div>
                    <div className="text-xs text-slate-500">Boardlar {s.a.boards.join(', ')}</div>
                  </div>
                )}
                {live && live.avg !== null && <div className={`font-bold ${tone(live.avg)}`}>%{Math.round(live.avg)}</div>}
              </div>
            )
          })}
        </section>
      )}

      {tab === 'sira' && standings}

      {tab === 'skor' && (
        <>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1 text-sm font-semibold shadow-sm">
            {(
              [
                ['tur', 'Tur’a göre'],
                ['board', 'Board’a göre'],
              ] as const
            ).map(([id, t]) => (
              <button
                key={id}
                type="button"
                onClick={() => setOrder(id)}
                className={`h-9 rounded-lg ${order === id ? 'bg-emerald-700 text-white' : 'text-slate-600'}`}
              >
                {t}
              </button>
            ))}
          </div>
          {order === 'tur' ? (
            <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
              {[...rounds.map(rd => ({ r: rd.round, rd })), ...byeRounds.map(r => ({ r, rd: null }))]
                .sort((a, b) => a.r - b.r)
                .map(({ r, rd }) =>
                  rd === null ? (
                    <div key={`bye-${r}`} className="bg-slate-100 px-4 py-2 text-slate-600">
                      <span className="font-bold text-slate-800">Tur {r}</span> · Bye (bu tur oynamıyorsunuz)
                    </div>
                  ) : (
                    <div key={r}>
                      <div className="bg-slate-100 px-4 py-2">
                        <div className="font-bold">
                          Tur {r} · {rd.dir === 'NS' ? 'K-G' : 'D-B'} · rakip {label(rd.dir === 'NS' ? 'EW' : 'NS', rd.opponent)}
                        </div>
                        {oppNames(rd.dir, rd.opponent) && <div className="text-sm text-slate-600">{oppNames(rd.dir, rd.opponent)}</div>}
                        <div className="flex justify-between text-sm text-slate-500">
                          <span>Tur ort.: {rd.avg === null ? '–' : `%${rd.avg.toFixed(1)}`}</span>
                          <span>
                            Küm. ort.: <b className={tone(rd.cum)}>{rd.cum === null ? '–' : `%${rd.cum.toFixed(1)}`}</b>
                          </span>
                        </div>
                      </div>
                      {rd.boards.map(b => (
                        <SheetRow key={b.board} b={b} onOpen={() => setBoardView(b.board)} />
                      ))}
                    </div>
                  ),
                )}
            </section>
          ) : (
            <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
              {[...g.boards]
                .sort((a, b) => a.board - b.board)
                .map(b => (
                  <SheetRow key={b.board} b={b} showRound onOpen={() => setBoardView(b.board)} />
                ))}
            </section>
          )}
          <p className="px-1 text-xs text-slate-500">
            Küm. ort.: o tura kadar oynadığınız bütün boardların ortalaması. Bir satıra dokunursanız o boardun sonuçları, eli ve analizi açılır.
          </p>
        </>
      )}
    </div>
  )
}

const SEAT_TR = { N: 'K', E: 'D', S: 'G', W: 'B' } as const
const STRAIN_SYM = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'SA' } as const

function resultText(r: ScoredResult) {
  if (r.passed || !r.contract || r.tricks === undefined || isArtificial(r)) return ''
  const d = r.tricks - (r.contract.level + 6)
  return d === 0 ? '=' : d > 0 ? `+${d}` : `${d}`
}

function ContractChip({ r }: { r: ScoredResult }) {
  if (isArtificial(r))
    return (
      <span title="Hakem kararı: yapay skor" className="w-fit rounded-md bg-violet-100 px-2 py-1 text-sm font-semibold text-violet-800">
        {r.adj?.ns}/{r.adj?.ew}
      </span>
    )
  if (r.passed || !r.contract) return <span className="rounded-md bg-slate-100 px-2 py-1 text-sm">Pas</span>
  const red = r.contract.strain === 'H' || r.contract.strain === 'D'
  return (
    <span className={`w-fit rounded-md bg-slate-100 px-2 py-1 font-semibold ${red ? 'text-red-600' : ''}`}>
      {r.contract.level} {STRAIN_SYM[r.contract.strain]}
      {r.contract.doubling ? <span className="ml-0.5 text-sm">{r.contract.doubling.toLowerCase()}</span> : null}
    </span>
  )
}

function SheetRow({ b, onOpen, showRound }: { b: MyBoard; onOpen: () => void; showRound?: boolean }) {
  const r = b.result
  const mine = r && !isArtificial(r) ? (b.dir === 'NS' ? r.nsScore : -r.nsScore) : null
  return (
    <button
      type="button"
      disabled={!r}
      onClick={onOpen}
      className="grid w-full grid-cols-[2.5rem_5.5rem_2rem_2.5rem_1fr_3rem_1rem] items-center gap-1 border-t border-slate-100 px-3 py-3 text-left disabled:text-slate-400"
    >
      <span className="font-bold leading-none">
        {b.board}
        {showRound && <span className="block text-[10px] font-normal text-slate-500">{b.round}. tur</span>}
      </span>
      {r ? <ContractChip r={r} /> : <span className="text-sm">oynanmadı</span>}
      <span className="text-center">{r && !r.passed && r.declarer && !isArtificial(r) ? SEAT_TR[r.declarer] : ''}</span>
      <span className="text-center">{r ? resultText(r) : ''}</span>
      <span className="text-right font-medium">{mine === null ? '' : signed(mine)}</span>
      <span className={`text-right font-semibold ${tone(b.percent)}`}>{b.percent === null ? (r ? '…' : '') : `%${Math.round(b.percent)}`}</span>
      <span className="text-slate-400">{r ? '›' : ''}</span>
    </button>
  )
}

function LeadText({ lead }: { lead?: string }) {
  const t = leadLabel(lead)
  if (!t) return <span className="text-slate-300">–</span>
  return <span className={lead![0] === 'H' || lead![0] === 'D' ? 'text-red-600' : ''}>{t}</span>
}

/** Bridgemate'teki board sayfası: üstte boardlar, sekmeler Sonuçlar / El dökümü / Analiz, altta Geri / İleri. */
function BoardPage({ g, board, hands, label, seatNames, onBoard, back }: {
  g: ReturnType<typeof myGame>
  board: number
  hands: Map<number, string>
  label: (side: Side, n: number) => string
  seatNames: (b: MyBoard) => Partial<Record<Seat, string>>
  onBoard: (b: number) => void
  back: () => void
}) {
  const [tab, setTab] = useState<'sonuc' | 'el' | 'analiz' | 'oyna'>('sonuc')
  const played = g.boards.filter(b => b.result).sort((a, b) => a.board - b.board)
  const me = g.boards.find(b => b.board === board)
  if (!me || !me.result) return null
  const dir = me.dir
  const at = played.findIndex(b => b.board === board)
  const prev = played[at - 1]
  const next = played[at + 1]
  const p = (mp: number, top: number) => (top > 0 ? Math.round((mp / top) * 100) : null)
  // her masa ayrı satır; K-G skoruna göre büyükten küçüğe, yapay skorlar en altta
  const rows = [...me.all].sort((a, b) => Number(isArtificial(a)) - Number(isArtificial(b)) || b.nsScore - a.nsScore)
  const ours = (x: ScoredResult) => x.ns === me.result!.ns && x.ew === me.result!.ew && x.table === me.result!.table

  return (
    <div className="space-y-3">
      <BackButton onClick={back}>Turnuva</BackButton>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {played.map(b => (
          <button
            key={b.board}
            type="button"
            onClick={() => onBoard(b.board)}
            className={`h-12 min-w-12 shrink-0 rounded-full border-2 text-lg font-bold ${b.board === board ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white'}`}
          >
            {b.board}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <BoardDiagram board={board} size="sm" />
        <div>
          <div className="text-xl font-bold">Board {board}</div>
          <div className="text-sm text-slate-500">
            {me.round}. tur · Masa {me.table} · {dir === 'NS' ? 'K-G' : 'D-B'} · rakip {label(dir === 'NS' ? 'EW' : 'NS', me.opponent)}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-200 p-1 text-sm font-semibold">
        {(
          [
            ['sonuc', 'Sonuçlar'],
            ['el', 'El dökümü'],
            ['analiz', 'Analiz'],
            ['oyna', 'Oyna'],
          ] as const
        ).map(([id, t]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`h-10 rounded-lg ${tab === id ? 'bg-white shadow-sm' : 'text-slate-600'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'sonuc' && (
        <section className="overflow-hidden rounded-2xl bg-white text-sm shadow-sm">
          <div className="grid grid-cols-[2.8rem_1fr_2.4rem_3.3rem_2.5rem_2.5rem] gap-1 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
            <span>Çiftler</span>
            <span>Kontrat</span>
            <span className="text-center">Atak</span>
            <span className="text-right">K-G</span>
            <span className="text-right">%K-G</span>
            <span className="text-right">%D-B</span>
          </div>
          {rows.map(x => (
            <div
              key={`${x.table}-${x.ns}-${x.ew}`}
              className={`grid grid-cols-[2.8rem_1fr_2.4rem_3.3rem_2.5rem_2.5rem] items-center gap-1 border-t border-slate-100 px-3 py-2.5 ${ours(x) ? 'bg-amber-100 font-semibold' : ''}`}
            >
              <span className="text-slate-600">
                {x.ns}-{x.ew}
              </span>
              <span className="flex items-center gap-1">
                <ContractChip r={x} />
                {!isArtificial(x) && !x.passed && x.declarer && (
                  <span>
                    {SEAT_TR[x.declarer]} {resultText(x)}
                  </span>
                )}
              </span>
              <span className="text-center">{isArtificial(x) || x.passed ? '' : <LeadText lead={x.lead} />}</span>
              <span className="text-right">{isArtificial(x) ? '' : signed(x.nsScore)}</span>
              <span className={`text-right ${dir === 'NS' ? 'font-bold' : ''}`}>{p(x.nsMP, x.top) ?? '…'}</span>
              <span className={`text-right ${dir === 'EW' ? 'font-bold' : ''}`}>{p(x.ewMP, x.top) ?? '…'}</span>
            </div>
          ))}
          <p className="px-4 py-2 text-xs text-slate-500">
            Çiftler: K-G çift no – D-B çift no. Skorlar K-G açısından; sizin satırınız sarı. A+/A gibi satırlar hakemin verdiği yapay skordur.
          </p>
        </section>
      )}

      {tab === 'el' &&
        (hands.get(board) ? (
          <HandDiagram board={board} deal={hands.get(board)!} names={seatNames(me)} />
        ) : (
          <Card className="py-8 text-center text-slate-600">
            Bu boardun eli henüz yok. Eller, boardu bütün masalar bitirince görünür (hakem dağıtım dosyasını yüklediyse).
          </Card>
        ))}

      {tab === 'analiz' &&
        (hands.get(board) ? (
          <Card>
            <DDAnalysis board={board} deal={hands.get(board)!} />
          </Card>
        ) : (
          <Card className="py-8 text-center text-slate-600">Analiz, boardun eli açılınca görünür (bütün masalar bitirince).</Card>
        ))}

      {tab === 'oyna' &&
        (hands.get(board) ? (
          <PlayBoard
            key={board}
            deal={hands.get(board)!}
            names={seatNames(me)}
            declarer={!me.result.passed && !isArtificial(me.result) ? me.result.declarer : undefined}
            strain={!me.result.passed && !isArtificial(me.result) ? me.result.contract?.strain : undefined}
          />
        ) : (
          <Card className="py-8 text-center text-slate-600">Eli oynamak için boardun elinin açılması gerekir (bütün masalar bitirince).</Card>
        ))}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!prev}
          onClick={() => prev && onBoard(prev.board)}
          className="h-12 rounded-xl border border-slate-300 bg-white font-semibold disabled:opacity-40"
        >
          ‹ Geri{prev ? ` (Board ${prev.board})` : ''}
        </button>
        <button
          type="button"
          disabled={!next}
          onClick={() => next && onBoard(next.board)}
          className="h-12 rounded-xl border border-slate-300 bg-white font-semibold disabled:opacity-40"
        >
          İleri{next ? ` (Board ${next.board})` : ''} ›
        </button>
      </div>
    </div>
  )
}

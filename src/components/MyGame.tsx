// "Benim turnuvam": oyuncunun kişisel sayfası — sonucum, performansım ve skor kartım (Bridgemate uygulamasındaki gibi).
import { useEffect, useMemo, useState } from 'react'
import { cloudEnabled, myClaim } from '../cloud/api'
import { useMcBoards } from '../cloud/useMcBoards'
import { sharedNumbers, type Movement } from '../tournament/movement'
import { myGame, type Role } from '../tournament/myGame'
import { pairSeat, parseSlot, type MyPair } from '../tournament/myPair'
import { nameSide, pairLabel, pairNames, type Side } from '../tournament/pairs'
import { formatWithLead, isArtificial, leadLabel } from '../tournament/results'
import type { ScoredResult } from '../tournament/standings'
import type { Tournament } from '../tournament/storage'
import { BoardDiagram } from './BoardHeader'
import SourceBadge from './SourceBadge'
import { BackButton, Card } from './ui'
import { useHands } from '../cloud/useHands'
import HandDiagram from './HandDiagram'
import DDAnalysis from './DDAnalysis'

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

export default function MyGame({ tournament, m, me, back, openStandings }: {
  tournament: Tournament
  m: Movement
  me: MyPair
  back: () => void
  openStandings: () => void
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

  const [tab, setTab] = useState<'genel' | 'yon' | 'skor'>('genel')
  const [boardView, setBoardView] = useState<number | null>(null)

  if (boardView !== null) {
    return (
      <BoardPage
        g={g}
        board={boardView}
        hands={hands}
        label={label}
        onBoard={setBoardView}
        back={() => setBoardView(null)}
      />
    )
  }

  // turlara göre: rakip, yön, boardlar ve turun ortalaması
  const rounds = [...new Set(g.boards.map(b => b.round))].map(r => {
    const bs = g.boards.filter(b => b.round === r)
    const scored = bs.filter(b => b.percent !== null)
    return {
      round: r,
      boards: bs,
      table: bs[0].table,
      dir: bs[0].dir,
      opponent: bs[0].opponent,
      avg: scored.length ? scored.reduce((a, b) => a + b.percent!, 0) / scored.length : null,
    }
  })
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
            onClick={() => (id === 'sira' ? openStandings() : setTab(id))}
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
                <button type="button" onClick={openStandings} className="text-right">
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
                  <div className="text-slate-500">Oturuyorsunuz</div>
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

      {tab === 'skor' && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          {rounds.map(rd => (
            <div key={rd.round}>
              <div className="bg-slate-100 px-4 py-2">
                <div className="font-bold">
                  Tur {rd.round} · {rd.dir === 'NS' ? 'K-G' : 'D-B'} · rakip {label(rd.dir === 'NS' ? 'EW' : 'NS', rd.opponent)}
                </div>
                {oppNames(rd.dir, rd.opponent) && <div className="text-sm text-slate-600">{oppNames(rd.dir, rd.opponent)}</div>}
                <div className="text-sm text-slate-500">
                  Bu turun ortalaması: {rd.avg === null ? '–' : `%${Math.round(rd.avg)}`}
                </div>
              </div>
              {rd.boards.map(b => {
                const r = b.result
                const mine = r && !isArtificial(r) ? (b.dir === 'NS' ? r.nsScore : -r.nsScore) : null
                return (
                  <button
                    key={b.board}
                    type="button"
                    disabled={!r}
                    onClick={() => setBoardView(b.board)}
                    className="grid w-full grid-cols-[2.5rem_5.5rem_2rem_2.5rem_1fr_3rem_1rem] items-center gap-1 border-t border-slate-100 px-3 py-3 text-left disabled:text-slate-400"
                  >
                    <span className="font-bold">{b.board}</span>
                    {r ? <ContractChip r={r} /> : <span className="text-sm">oynanmadı</span>}
                    <span className="text-center">{r && !r.passed && r.declarer ? SEAT_TR[r.declarer] : ''}</span>
                    <span className="text-center">{r ? resultText(r) : ''}</span>
                    <span className="text-right font-medium">{mine === null ? '' : signed(mine)}</span>
                    <span className={`text-right font-semibold ${tone(b.percent)}`}>{b.percent === null ? (r ? '…' : '') : `%${Math.round(b.percent)}`}</span>
                    <span className="text-slate-400">{r ? '›' : ''}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </section>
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
  if (isArtificial(r)) return <span className="rounded-md bg-slate-100 px-2 py-1 text-sm">Yapay</span>
  if (r.passed || !r.contract) return <span className="rounded-md bg-slate-100 px-2 py-1 text-sm">Pas</span>
  const red = r.contract.strain === 'H' || r.contract.strain === 'D'
  return (
    <span className={`w-fit rounded-md bg-slate-100 px-2 py-1 font-semibold ${red ? 'text-red-600' : ''}`}>
      {r.contract.level} {STRAIN_SYM[r.contract.strain]}
      {r.contract.doubling ? <span className="ml-0.5 text-sm">{r.contract.doubling.toLowerCase()}</span> : null}
    </span>
  )
}

/** Bridgemate'teki board sayfası: üstte boardlar, sekmeler Sonuçlar / El dökümü / Analiz. */
function BoardPage({ g, board, hands, label, onBoard, back }: {
  g: ReturnType<typeof myGame>
  board: number
  hands: Map<number, string>
  label: (side: Side, n: number) => string
  onBoard: (b: number) => void
  back: () => void
}) {
  const [tab, setTab] = useState<'sonuc' | 'el' | 'analiz'>('sonuc')
  const [leads, setLeads] = useState(false)
  const played = g.boards.filter(b => b.result)
  const me = g.boards.find(b => b.board === board)
  if (!me || !me.result) return null
  const dir = me.dir
  const rows = me.all.map(x => {
    const score = isArtificial(x) ? null : dir === 'NS' ? x.nsScore : -x.nsScore
    const mp = dir === 'NS' ? x.nsMP : x.ewMP
    return { x, score, pct: x.top > 0 ? Math.round((mp / x.top) * 100) : null, ours: x.ns === me.result!.ns && x.ew === me.result!.ew }
  })
  // aynı sonuçlar birleştirilir ("2x"); atak kartı gösterilirken birleştirilmez
  const groups: { key: string; rows: typeof rows }[] = []
  for (const r of rows) {
    const key = leads ? `${r.x.ns}` : `${formatWithLead({ ...r.x, lead: undefined })}|${r.score}`
    const gr = groups.find(gg => gg.key === key)
    if (gr) gr.rows.push(r)
    else groups.push({ key, rows: [r] })
  }
  groups.sort((a, b) => (b.rows[0].pct ?? -1) - (a.rows[0].pct ?? -1) || (b.rows[0].score ?? 0) - (a.rows[0].score ?? 0))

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
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200 p-1 text-sm font-semibold">
        {(
          [
            ['sonuc', 'Sonuçlar'],
            ['el', 'El dökümü'],
            ['analiz', 'Analiz'],
          ] as const
        ).map(([id, t]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`h-10 rounded-lg ${tab === id ? 'bg-white shadow-sm' : 'text-slate-600'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'sonuc' && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <div className="flex items-center justify-between px-4 py-2 text-sm">
            <span className="text-slate-500">Atak kartı:</span>
            <button type="button" onClick={() => setLeads(l => !l)} className="rounded-lg border border-slate-300 px-3 py-1 font-medium">
              {leads ? 'Gizle' : 'Göster'}
            </button>
          </div>
          {groups.map(gr => {
            const r = gr.rows[0]
            const ours = gr.rows.some(x => x.ours)
            return (
              <div
                key={gr.key}
                className={`grid grid-cols-[2rem_5.5rem_2rem_2.5rem_1fr_3rem] items-center gap-1 border-t border-slate-100 px-3 py-3 ${ours ? 'bg-amber-100 font-semibold' : ''}`}
              >
                <span className="text-slate-600">{gr.rows.length}x</span>
                <ContractChip r={r.x} />
                <span className="text-center">{!r.x.passed && r.x.declarer ? SEAT_TR[r.x.declarer] : ''}</span>
                <span className="text-center">{resultText(r.x)}</span>
                <span className="text-right">
                  {r.score === null ? '' : signed(r.score)}
                  {leads && r.x.lead && <span className="ml-2 text-sm font-normal text-slate-500">{leadLabel(r.x.lead)}</span>}
                </span>
                <span className="text-right">{r.pct === null ? '…' : `%${r.pct}`}</span>
              </div>
            )
          })}
          <p className="px-4 py-2 text-xs text-slate-500">Skorlar ve yüzdeler sizin oturduğunuz yön ({dir === 'NS' ? 'K-G' : 'D-B'}) için.</p>
        </section>
      )}

      {tab === 'el' &&
        (hands.get(board) ? (
          <HandDiagram board={board} deal={hands.get(board)!} />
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
    </div>
  )
}

// "Benim turnuvam": oyuncunun kişisel sayfası — sonucum, performansım ve skor kartım (Bridgemate uygulamasındaki gibi).
import { useEffect, useMemo, useState } from 'react'
import { cloudEnabled, myClaim } from '../cloud/api'
import { useMcBoards } from '../cloud/useMcBoards'
import { sharedNumbers, type Movement } from '../tournament/movement'
import { myGame, type Role } from '../tournament/myGame'
import { parseSlot, type MyPair } from '../tournament/myPair'
import { nameSide, pairLabel, pairNames, type Side } from '../tournament/pairs'
import { formatWithLead, isArtificial } from '../tournament/results'
import type { Tournament } from '../tournament/storage'
import { BoardDiagram } from './BoardHeader'
import SourceBadge from './SourceBadge'
import { BackButton, Card } from './ui'
import { useHands } from '../cloud/useHands'
import HandDiagram from './HandDiagram'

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
  const [open, setOpen] = useState<number | null>(null)

  const names = tournament.names
  const label = (side: Side, n: number) => pairLabel(shared, nameSide(shared, side), n)
  const who = (side: Side, n: number) => pairNames(names, nameSide(shared, side), n)
  const myNames = who(me.side, me.number)
  const meName = idx ? names?.[`${nameSide(shared, me.side)}-${me.number}`]?.[idx === 1 ? 'player1' : 'player2'] : undefined

  return (
    <div className="space-y-4">
      <BackButton onClick={back}>Masama dön</BackButton>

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

      <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="px-4 pt-3 text-sm font-medium text-slate-500">Skor kartım</div>
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-slate-500">
            <tr>
              <th className="px-3 py-2 font-medium">Board</th>
              <th className="py-2 font-medium">Rakip</th>
              <th className="py-2 font-medium">Kontrat</th>
              <th className="py-2 text-right font-medium">Skor</th>
              <th className="px-3 py-2 text-right font-medium">%</th>
            </tr>
          </thead>
          <tbody>
            {g.boards.map(b => {
              const r = b.result
              const mine = r && !isArtificial(r) ? (b.dir === 'NS' ? r.nsScore : -r.nsScore) : null
              const opp = b.dir === 'NS' ? 'EW' : 'NS'
              const isOpen = open === b.board && r
              return (
                <FragmentRows key={b.board}>
                  <tr
                    onClick={() => r && setOpen(isOpen ? null : b.board)}
                    className={`border-t border-slate-100 ${r ? 'cursor-pointer hover:bg-emerald-50' : 'text-slate-400'} ${isOpen ? 'bg-emerald-50' : ''}`}
                  >
                    <td className="px-3 py-2">
                      <div className="font-bold">{b.board}</div>
                      <div className="text-xs text-slate-500">{b.round}. tur</div>
                    </td>
                    <td className="py-2">
                      <div className="leading-tight">{label(opp, b.opponent)}</div>
                      <div className="text-xs text-slate-500">{b.dir === 'NS' ? 'K-G oynadık' : 'D-B oynadık'}</div>
                    </td>
                    <td className="py-2">{r ? formatWithLead(r) : 'oynanmadı'}</td>
                    <td className="py-2 text-right font-medium">{mine === null ? '' : signed(mine)}</td>
                    <td className={`px-3 py-2 text-right font-bold ${tone(b.percent)}`}>{b.percent === null ? (r ? '…' : '') : b.percent.toFixed(0)}</td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-emerald-50/50">
                      <td colSpan={5} className="px-3 pb-3">
                        <div className="mb-2 flex items-center gap-3 pt-1">
                          <BoardDiagram board={b.board} size="sm" />
                          <span className="font-bold">Board {b.board} · bütün masalar</span>
                        </div>
                        <table className="w-full text-left text-sm">
                          <thead className="text-xs text-slate-500">
                            <tr>
                              <th className="py-1 font-medium">K-G</th>
                              <th className="py-1 font-medium">D-B</th>
                              <th className="py-1 font-medium">Kontrat</th>
                              <th className="py-1 text-right font-medium">K-G skoru</th>
                              <th className="py-1 text-right font-medium">MP</th>
                            </tr>
                          </thead>
                          <tbody>
                            {b.all.map(x => {
                              const ours = x.ns === r.ns && x.ew === r.ew
                              return (
                                <tr key={x.ns} className={`border-t border-slate-200 ${ours ? 'font-bold' : ''}`}>
                                  <td className="py-1.5">{x.ns}</td>
                                  <td className="py-1.5">{x.ew}</td>
                                  <td className="py-1.5">{formatWithLead(x)}</td>
                                  <td className="py-1.5 text-right">{isArtificial(x) ? '' : signed(x.nsScore)}</td>
                                  <td className="py-1.5 text-right text-slate-600">
                                    {x.top > 0 ? `${x.nsMP}–${x.ewMP}` : '–'}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                        {b.top === 0 && <p className="mt-1 text-xs text-slate-500">Bu board henüz başka masada girilmedi.</p>}
                        {hands.get(b.board) ? (
                          <div className="mt-2">
                            <HandDiagram board={b.board} deal={hands.get(b.board)!} />
                          </div>
                        ) : (
                          <p className="mt-1 text-xs text-slate-500">El, bu boardu bütün masalar bitirince görünür.</p>
                        )}
                      </td>
                    </tr>
                  )}
                </FragmentRows>
              )
            })}
          </tbody>
        </table>
        <p className="px-4 py-3 text-xs text-slate-500">
          Bir boarda dokununca o boardun bütün masalardaki sonuçları açılır. Turnuva sürerken sadece oynadığınız boardların
          sonuçları görünür.
        </p>
      </section>
    </div>
  )
}

function FragmentRows({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}

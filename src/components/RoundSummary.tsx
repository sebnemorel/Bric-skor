// Tur akışı: "Bu turda 2 board kaldı" ve turun son boardu onaylanınca tur özeti + sonraki masa (Bridgemate'teki gibi).
import { useMemo } from 'react'
import type { Movement } from '../tournament/movement'
import { pairSeat, type MyPair } from '../tournament/myPair'
import { formatWithLead, isArtificial, resultKey, type Results } from '../tournament/results'
import { standingsFor } from '../tournament/standingsFor'
import { Card } from './ui'

const DIR = { NS: 'Kuzey-Güney', EW: 'Doğu-Batı' } as const
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`)

/** Turun board listesinin üstündeki satır. */
export function RemainingBoards({ boards, ns, results }: { boards: number[]; ns: number; results: Results }) {
  const left = boards.filter(b => !results[resultKey(b, ns)]).length
  if (boards.length === 0) return null
  return left === 0 ? (
    <div className="rounded-xl bg-emerald-50 px-3 py-2 text-center text-sm font-semibold text-emerald-800">✓ Bu turun bütün boardları girildi</div>
  ) : (
    <div className="rounded-xl bg-slate-100 px-3 py-2 text-center text-sm font-semibold text-slate-700">
      Bu turda <span className="text-lg text-slate-900">{left}</span> board kaldı
      {left < boards.length && <span className="font-normal text-slate-500"> · {boards.length - left} girildi</span>}
    </div>
  )
}

/** Turun son boardu girilince: o masadaki skorlar ve sonraki tur nereye. */
export function RoundSummary({ m, results, round, table, me, myTable }: {
  m: Movement
  results: Results
  round: number
  table: number
  /** oyuncu telefonu: sonraki masa bu çiftin */
  me?: MyPair
  /** masa telefonu */
  myTable?: number
}) {
  const a = m.rounds[round - 1][table - 1]
  const st = useMemo(() => standingsFor(m, results, 'mp'), [m, results])
  const myDir = me ? pairSeat(m, round, me)?.dir : undefined
  const isLast = round >= m.rounds.length
  const nextSeat = me && !isLast ? pairSeat(m, round + 1, me) : null
  const nextHere = !me && myTable && !isLast ? m.rounds[round][myTable - 1] : null

  return (
    <Card className="space-y-3">
      <div className="text-center">
        <div className="text-sm text-slate-500">Tur {round} bitti · Masa {table}</div>
        <div className="text-xl font-bold">Tur özeti</div>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-slate-500">
          <tr>
            <th className="py-1 font-medium">Board</th>
            <th className="py-1 font-medium">Kontrat</th>
            <th className="py-1 text-right font-medium">K-G</th>
            <th className="py-1 text-right font-medium">{myDir ? '%' : 'K-G %'}</th>
          </tr>
        </thead>
        <tbody>
          {a.boards.map(b => {
            const r = results[resultKey(b, a.ns)]
            const row = st.boards.get(b)?.find(x => x.ns === a.ns)
            const mp = row && row.top > 0 ? (myDir === 'EW' ? row.ewMP : row.nsMP) : null
            const pct = mp !== null && row ? Math.round((mp / row.top) * 100) : null
            return (
              <tr key={b} className="border-t border-slate-100">
                <td className="py-2 font-bold">{b}</td>
                <td className="py-2">{r ? formatWithLead(r) : <span className="text-slate-400">girilmedi</span>}</td>
                <td className="py-2 text-right">{r && !isArtificial(r) ? signed(r.nsScore) : ''}</td>
                <td className={`py-2 text-right font-semibold ${pct === null ? 'text-slate-400' : pct >= 60 ? 'text-emerald-700' : pct <= 40 ? 'text-red-700' : ''}`}>
                  {pct === null ? '…' : pct}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {a.boards.some(b => !(st.boards.get(b)?.find(x => x.ns === a.ns)?.top ?? 0)) && (
        <p className="text-xs text-slate-500">"…": bu board henüz başka masada girilmedi; yüzde girildikçe gelir.</p>
      )}

      {isLast ? (
        <div className="rounded-xl bg-amber-50 p-3 text-center font-semibold text-amber-900">🏁 Bu son turdu. Teşekkürler!</div>
      ) : nextSeat ? (
        nextSeat.opponent === null ? (
          <div className="rounded-xl bg-slate-100 p-3 text-center font-semibold">Tur {round + 1}: oturuyorsunuz</div>
        ) : (
          <div className="rounded-xl bg-emerald-700 p-4 text-center text-white">
            <div className="text-sm opacity-90">Tur {round + 1} · sonraki masanız</div>
            <div className="text-4xl font-black leading-tight">Masa {nextSeat.table}</div>
            <div className="text-lg font-semibold">{DIR[nextSeat.dir]}</div>
          </div>
        )
      ) : nextHere && nextHere.ew !== null ? (
        <div className="rounded-xl bg-emerald-700 p-4 text-center text-white">
          <div className="text-sm opacity-90">Tur {round + 1} · bu masaya gelecekler</div>
          <div className="text-2xl font-black leading-tight">
            K-G {nextHere.ns} · D-B {nextHere.ew}
          </div>
        </div>
      ) : null}
    </Card>
  )
}

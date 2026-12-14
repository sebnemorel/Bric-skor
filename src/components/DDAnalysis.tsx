// Analiz: yapılabilecek kontratlar (double dummy) ve optimum skor — Bridgemate'teki gibi.
import { useEffect, useState } from 'react'
import { analyze, parLabel, STRAINS, type Analysis } from '../hands/analysis'
import type { Seat } from '../scoring/score'

const HEAD: Record<string, { t: string; red?: boolean }> = { S: { t: '♠' }, H: { t: '♥', red: true }, D: { t: '♦', red: true }, C: { t: '♣' }, NT: { t: 'SA' } }
const ROWS: { s: Seat; t: string }[] = [
  { s: 'N', t: 'Kuzey' },
  { s: 'S', t: 'Güney' },
  { s: 'E', t: 'Doğu' },
  { s: 'W', t: 'Batı' },
]

export default function DDAnalysis({ board, deal }: { board: number; deal: string }) {
  const [state, setState] = useState<{ key: string; a?: Analysis; err?: string }>({ key: '' })
  const key = `${board}|${deal}`
  useEffect(() => {
    let off = false
    // ekran önce çizilsin, sonra hesap (telefonda ~1 sn sürebilir)
    const t = window.setTimeout(() => {
      analyze(board, deal)
        .then(a => !off && setState({ key, a }))
        .catch(() => !off && setState({ key, err: 'Analiz yapılamadı.' }))
    }, 50)
    return () => {
      off = true
      window.clearTimeout(t)
    }
  }, [board, deal, key])
  const cur = state.key === key ? state : { key }
  if (cur.err) return <p className="py-6 text-center text-sm text-red-700">{cur.err}</p>
  if (!cur.a) return <p className="py-6 text-center text-sm text-slate-500">⏳ Hesaplanıyor…</p>
  const a = cur.a
  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-emerald-50 p-3 text-center">
        <div className="text-xs font-medium text-emerald-800">Optimum skor</div>
        <div className="text-lg font-bold">{a.parContracts.length ? a.parContracts.map(parLabel).join(' / ') : 'Pas'}</div>
        <div className="text-sm text-slate-600">K-G: {a.parScore > 0 ? `+${a.parScore}` : a.parScore}</div>
      </div>
      <table className="w-full text-center">
        <thead>
          <tr className="text-lg">
            <th className="w-20" />
            {STRAINS.map(x => (
              <th key={x} className={`py-1 font-bold ${HEAD[x].red ? 'text-red-600' : ''}`}>
                {HEAD[x].t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(r => (
            <tr key={r.s} className="border-t border-slate-100 text-lg">
              <td className="py-2 text-left text-sm text-slate-600">{r.t}</td>
              {STRAINS.map(x => {
                const n = a.tricks[r.s][x]
                return (
                  <td key={x} className={`py-2 font-semibold ${n >= 7 ? '' : 'text-slate-300'}`}>
                    {n >= 7 ? n - 6 : '–'}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-slate-500">
        Tablo, dört el açık oynansa (double dummy) her yönün her renkte hangi seviyeye kadar kontrat yapabileceğini gösterir.
        "–": 7 levée alınamıyor.
      </p>
    </div>
  )
}

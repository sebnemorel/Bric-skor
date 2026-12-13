import { describe, expect, it } from 'vitest'
import { computeStandings } from './standings'
import type { Results } from './results'

// Magic Contest 4.18 ile karşılaştırma (13 Aralık, "deneme3": 4 masa Mitchell, 12 board, MP).
// [board, masa, tur, K-G, D-B, K-G skoru, MC'nin K-G MP'si, MC'nin D-B MP'si] — MC "Text file" raporundan.
const MC: [number, number, number, number, number, number, number, number][] = [
  [1, 2, 4, 2, 13, 980, 6, 0],
  [1, 3, 2, 3, 12, 450, 4, 2],
  [1, 1, 1, 1, 11, 420, 1, 5],
  [1, 4, 1, 4, 14, 420, 1, 5],
  [2, 3, 2, 3, 12, 650, 6, 0],
  [2, 4, 1, 4, 14, 620, 4, 2],
  [2, 2, 4, 2, 13, -110, 2, 4],
  [2, 1, 1, 1, 11, -420, 0, 6],
  [3, 2, 4, 2, 13, 920, 6, 0],
  [3, 1, 1, 1, 11, 420, 4, 2],
  [3, 3, 2, 3, 12, 130, 2, 4],
  [3, 4, 1, 4, 14, 90, 0, 6],
  [4, 3, 3, 3, 11, 850, 6, 0],
  [4, 1, 2, 1, 14, 620, 3, 3],
  [4, 2, 1, 2, 12, 620, 3, 3],
  [4, 4, 2, 4, 13, 140, 0, 6],
  [5, 2, 1, 2, 12, 710, 6, 0],
  [5, 3, 3, 3, 11, 70, 4, 2],
  [5, 1, 2, 1, 14, -590, 2, 4],
  [5, 4, 2, 4, 13, -1520, 0, 6],
  [6, 2, 1, 2, 12, 1770, 6, 0],
  [6, 1, 2, 1, 14, 420, 3, 3],
  [6, 3, 3, 3, 11, 420, 3, 3],
  [6, 4, 2, 4, 13, -140, 0, 6],
  [7, 1, 3, 1, 13, 2490, 6, 0],
  [7, 3, 4, 3, 14, 790, 4, 2],
  [7, 4, 3, 4, 12, -90, 2, 4],
  [7, 2, 2, 2, 11, -790, 0, 6],
  [8, 1, 3, 1, 13, 1210, 4, 2],
  [8, 2, 2, 2, 11, 1210, 4, 2],
  [8, 3, 4, 3, 14, 1210, 4, 2],
  [8, 4, 3, 4, 12, 110, 0, 6],
  [9, 3, 4, 3, 14, 1770, 6, 0],
  [9, 1, 3, 1, 13, 1210, 4, 2],
  [9, 4, 3, 4, 12, 110, 2, 4],
  [9, 2, 2, 2, 11, 90, 0, 6],
  [10, 1, 4, 1, 12, 110, 5, 1],
  [10, 4, 4, 4, 11, 110, 5, 1],
  [10, 3, 1, 3, 13, 70, 2, 4],
  [10, 2, 3, 2, 14, -2210, 0, 6],
  [11, 1, 4, 1, 12, 650, 6, 0],
  [11, 4, 4, 4, 11, 110, 4, 2],
  [11, 3, 1, 3, 13, 70, 2, 4],
  [11, 2, 3, 2, 14, -450, 0, 6],
  [12, 1, 4, 1, 12, 2470, 6, 0],
  [12, 4, 4, 4, 11, 110, 4, 2],
  [12, 3, 1, 3, 13, 70, 2, 4],
  [12, 2, 3, 2, 14, -140, 0, 6],
]

describe("Magic Contest ile aynı puanlar", () => {
  const results: Results = {}
  for (const [board, table, round, ns, ew, nsScore] of MC)
    results[`${board}-${ns}`] = { board, table, round, ns, ew, nsScore, passed: false, enteredAt: 0 }
  const st = computeStandings(results, [1, 2, 3, 4], [11, 12, 13, 14], 'mp')

  it('her boardda MP', () => {
    for (const [board, , , ns, , , mpNs, mpEw] of MC) {
      const r = st.boards.get(board)!.find(x => x.ns === ns)!
      expect([board, ns, r.nsMP, r.ewMP]).toEqual([board, ns, mpNs, mpEw])
    }
  })

  it('sıralama ve yüzde', () => {
    const pick = (l: typeof st.ns) => l.map(s => [s.pair, s.mp, s.percent])
    expect(pick(st.ns)).toEqual([[3, 45, 62.5], [1, 44, 61.11], [2, 33, 45.83], [4, 22, 30.56]])
    expect(pick(st.ew)).toEqual([[14, 45, 62.5], [13, 38, 52.78], [11, 37, 51.39], [12, 24, 33.33]])
  })
})

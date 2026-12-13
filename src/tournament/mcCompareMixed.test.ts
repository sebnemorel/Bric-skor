import { describe, expect, it } from 'vitest'
import { customMovement, pairNumbers, type CustomMovementData } from './movement'
import type { Results } from './results'
import { standingsFor } from './standingsFor'
import { scoreForNS, type Contract, type Seat } from '../scoring/score'

// Magic Contest 4.18 "Expanded Complete Mitchell" (13 Aralık, 2026-12-13deneme4.bws): 3 masa, 6 çift, çiftler yön değiştiriyor.
// Hareket ve sonuçlar .bws dosyasından (RoundData, ReceivedData). MC sıralaması (magiccontest.htm):
// N-S 28 %58,3 · 23 %47,9 — E-W 37 %77,1 · 21 %43,8 · 18 %37,5 · 17 %35,4
const data: CustomMovementData = {
  oneWinner: false,
  rounds: [
    [{ t: 1, ns: 1, ew: 4, b: [1, 2, 3] }, { t: 2, ns: 2, ew: 5, b: [7, 8, 9] }, { t: 3, ns: 3, ew: 6, b: [10, 11, 12] }],
    [{ t: 1, ns: 1, ew: 3, b: [4, 5, 6] }, { t: 2, ns: 2, ew: 4, b: [10, 11, 12] }, { t: 3, ns: 6, ew: 5, b: [1, 2, 3] }],
    [{ t: 1, ns: 1, ew: 6, b: [7, 8, 9] }, { t: 2, ns: 2, ew: 3, b: [1, 2, 3] }, { t: 3, ns: 5, ew: 4, b: [4, 5, 6] }],
    [{ t: 1, ns: 1, ew: 5, b: [10, 11, 12] }, { t: 2, ns: 2, ew: 6, b: [4, 5, 6] }, { t: 3, ns: 4, ew: 3, b: [7, 8, 9] }],
  ],
}
// [board, masa, tur, K-G, D-B, kontrat, deklaran, sonuç]
const RECEIVED: [number, number, number, number, number, string, string, string][] = [
  [1, 1, 1, 1, 4, "3 D", "N", "="], [1, 2, 3, 2, 3, "1 C", "W", "="], [1, 3, 2, 6, 5, "2 S xx", "S", "="], [2, 1, 1, 1, 4, "3 D", "S", "="], [2, 2, 3, 2, 3, "3 D", "E", "="], [2, 3, 2, 6, 5, "2 C", "S", "="], [3, 1, 1, 1, 4, "1 S", "S", "="], [3, 2, 3, 2, 3, "7 C", "E", "="], [3, 3, 2, 6, 5, "5 S", "S", "="], [4, 1, 2, 1, 3, "PASS", "", ""], [4, 2, 4, 2, 6, "1 C", "S", "="], [4, 3, 3, 5, 4, "5 D", "E", "="], [5, 1, 2, 1, 3, "4 S", "S", "="], [5, 2, 4, 2, 6, "1 C", "S", "="], [5, 3, 3, 5, 4, "5 D", "W", "="], [6, 1, 2, 1, 3, "PASS", "", ""], [6, 2, 4, 2, 6, "2 D", "S", "="], [6, 3, 3, 5, 4, "3 D", "S", "="], [7, 1, 3, 1, 6, "7 S", "S", "="], [7, 2, 1, 2, 5, "6 H x", "E", "="], [7, 3, 4, 4, 3, "6 S xx", "W", "="], [8, 1, 3, 1, 6, "PASS", "", ""], [8, 2, 1, 2, 5, "3 D x", "N", "="], [8, 3, 4, 4, 3, "3 D xx", "E", "="], [9, 1, 3, 1, 6, "4 S", "S", "="], [9, 2, 1, 2, 5, "2 C", "S", "="], [9, 3, 4, 4, 3, "2 D", "E", "="], [10, 1, 4, 1, 5, "5 H", "S", "="], [10, 2, 2, 2, 4, "PASS", "", ""], [10, 3, 1, 3, 6, "PASS", "", ""], [11, 1, 4, 1, 5, "6 S", "W", "="], [11, 2, 2, 2, 4, "3 D", "N", "="], [11, 3, 1, 3, 6, "2 C", "S", "="], [12, 1, 4, 1, 5, "1 S xx", "W", "="], [12, 2, 2, 2, 4, "1 C xx", "W", "="], [12, 3, 1, 3, 6, "PASS", "", ""],
]

describe('Magic Contest ile aynı: yön değiştiren Mitchell', () => {
  const m = customMovement(data)
  const results: Results = {}
  for (const [board, table, round, ns, ew, c, dec, res] of RECEIVED) {
    let nsScore = 0
    if (c !== 'PASS') {
      const [lv, strain, x = ''] = c.split(' ')
      const contract = { level: Number(lv), strain, doubling: x.toUpperCase() } as Contract
      const tricks = Number(lv) + 6 + (res === '=' ? 0 : Number(res))
      nsScore = scoreForNS(board, dec as Seat, contract, tricks)
    }
    results[`${board}-${ns}`] = { board, table, round, ns, ew, nsScore, passed: c === 'PASS', enteredAt: 0 }
  }

  it('6 çift; K-G 1-2, D-B 3-6', () => {
    expect(m.pairCount).toBe(6)
    expect(pairNumbers(m)).toEqual({ ns: [1, 2], ew: [3, 4, 5, 6] })
  })

  it('sıralama Magic Contest ile birebir', () => {
    const st = standingsFor(m, results, 'mp')
    expect(st.ns.map(s => [s.pair, s.mp, s.percent])).toEqual([[1, 28, 58.33], [2, 23, 47.92]])
    expect(st.ew.map(s => [s.pair, s.mp, s.percent])).toEqual([[3, 37, 77.08], [6, 21, 43.75], [5, 18, 37.5], [4, 17, 35.42]])
  })
})

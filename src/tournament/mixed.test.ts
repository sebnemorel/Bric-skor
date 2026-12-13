import { describe, expect, it } from 'vitest'
import { customMovement, homeSides, mixedSides, pairNumbers, sharedNumbers, type CustomMovementData } from './movement'
import type { Results } from './results'
import { standingsFor } from './standingsFor'

// Magic Contest "Expanded Complete Mitchell" benzeri: 3 masa, 6 çift. 1 ve 2 hep K-G;
// 3-6 dönüyor ve her biri bir turda 3. masada K-G oturuyor (13 Aralık, deneme4).
const data: CustomMovementData = {
  oneWinner: false,
  rounds: [
    [{ t: 1, ns: 1, ew: 4, b: [1, 2, 3] }, { t: 2, ns: 2, ew: 5, b: [4, 5, 6] }, { t: 3, ns: 3, ew: 6, b: [7, 8, 9] }],
    [{ t: 1, ns: 1, ew: 3, b: [4, 5, 6] }, { t: 2, ns: 2, ew: 6, b: [7, 8, 9] }, { t: 3, ns: 4, ew: 5, b: [10, 11, 12] }],
    [{ t: 1, ns: 1, ew: 6, b: [7, 8, 9] }, { t: 2, ns: 2, ew: 4, b: [10, 11, 12] }, { t: 3, ns: 5, ew: 3, b: [1, 2, 3] }],
    [{ t: 1, ns: 1, ew: 5, b: [10, 11, 12] }, { t: 2, ns: 2, ew: 3, b: [1, 2, 3] }, { t: 3, ns: 6, ew: 4, b: [4, 5, 6] }],
  ],
}

describe('yön değiştiren Mitchell (Complete Mitchell)', () => {
  const m = customMovement(data)

  it('tanınır; normal Mitchell ve Howell karışmaz', () => {
    expect(mixedSides(data.rounds.flat(), false)).toBe(true)
    expect(mixedSides(data.rounds.flat(), true)).toBe(false)
    // normal Mitchell: K-G n ile D-B n karşılaşır (farklı çiftler)
    expect(mixedSides([{ ns: 1, ew: 1, b: [1] }, { ns: 2, ew: 2, b: [2] }, { ns: 1, ew: 2, b: [3] }], false)).toBe(false)
    expect(sharedNumbers(m)).toBe(true)
  })

  it('çiftler en çok oturdukları yöne göre gruplanır; 6 çift', () => {
    expect(homeSides(data.rounds.flat()).get(3)).toBe('EW')
    expect(pairNumbers(m)).toEqual({ ns: [1, 2], ew: [3, 4, 5, 6] })
    expect(m.pairCount).toBe(6)
  })

  it('bir çiftin iki yöndeki puanları toplanır (Magic Contest gibi)', () => {
    const results: Results = {}
    const add = (board: number, round: number, table: number, ns: number, ew: number, nsScore: number) => {
      results[`${board}-${ns}`] = { board, round, table, ns, ew, nsScore, passed: false, enteredAt: 0 }
    }
    // board 1: 1-4 (+420), 5-3 (+170), 2-3? hayır: 4. turda 2-3 (−50)
    add(1, 1, 1, 1, 4, 420)
    add(1, 3, 3, 5, 3, 170)
    add(1, 4, 2, 2, 3, -50)
    // board 7: 3-6 (+620; 3 burada K-G), 2-6 (+170), 1-6 (−100)
    add(7, 1, 3, 3, 6, 620)
    add(7, 2, 2, 2, 6, 170)
    add(7, 3, 1, 1, 6, -100)
    const st = standingsFor(m, results, 'mp')
    expect(st.ns.map(s => s.pair)).toEqual([1, 2])
    expect(st.ew.map(s => s.pair).sort()).toEqual([3, 4, 5, 6])
    const three = st.ew.find(s => s.pair === 3)!
    // board 1'de D-B olarak iki kez: 5-3'te D-B 2 puan (170 ortada), 2-3'te D-B 4 puan (−50 en iyisi D-B için)
    // board 7'de K-G olarak: +620 en iyi → 4 puan. Toplam 10 / 12
    expect([three.mp, three.top, three.boards]).toEqual([10, 12, 3])
  })
})

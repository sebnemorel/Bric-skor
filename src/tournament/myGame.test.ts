import { describe, expect, it } from 'vitest'
import { customMovement, type CustomMovementData } from './movement'
import type { Results } from './results'
import { scoreForNS, type Contract, type Seat } from '../scoring/score'
import { boardsSeenBy, myGame, roleOf, seatOf } from './myGame'

// 13 Aralık deneme4 (Magic Contest, 3 masa, yön değiştiren Mitchell) — sonuçlar mcCompareMixed.test.ts'deki gibi
const data: CustomMovementData = {
  oneWinner: false,
  rounds: [
    [{ t: 1, ns: 1, ew: 4, b: [1, 2, 3] }, { t: 2, ns: 2, ew: 5, b: [7, 8, 9] }, { t: 3, ns: 3, ew: 6, b: [10, 11, 12] }],
    [{ t: 1, ns: 1, ew: 3, b: [4, 5, 6] }, { t: 2, ns: 2, ew: 4, b: [10, 11, 12] }, { t: 3, ns: 6, ew: 5, b: [1, 2, 3] }],
    [{ t: 1, ns: 1, ew: 6, b: [7, 8, 9] }, { t: 2, ns: 2, ew: 3, b: [1, 2, 3] }, { t: 3, ns: 5, ew: 4, b: [4, 5, 6] }],
    [{ t: 1, ns: 1, ew: 5, b: [10, 11, 12] }, { t: 2, ns: 2, ew: 6, b: [4, 5, 6] }, { t: 3, ns: 4, ew: 3, b: [7, 8, 9] }],
  ],
}
const RECEIVED: [number, number, number, number, number, string, string][] = [
  [1, 1, 1, 1, 4, '3 D', 'N'], [1, 2, 3, 2, 3, '1 C', 'W'], [1, 3, 2, 6, 5, '2 S XX', 'S'], [2, 1, 1, 1, 4, '3 D', 'S'], [2, 2, 3, 2, 3, '3 D', 'E'], [2, 3, 2, 6, 5, '2 C', 'S'], [3, 1, 1, 1, 4, '1 S', 'S'], [3, 2, 3, 2, 3, '7 C', 'E'], [3, 3, 2, 6, 5, '5 S', 'S'], [4, 1, 2, 1, 3, 'PASS', ''], [4, 2, 4, 2, 6, '1 C', 'S'], [4, 3, 3, 5, 4, '5 D', 'E'], [5, 1, 2, 1, 3, '4 S', 'S'], [5, 2, 4, 2, 6, '1 C', 'S'], [5, 3, 3, 5, 4, '5 D', 'W'], [6, 1, 2, 1, 3, 'PASS', ''], [6, 2, 4, 2, 6, '2 D', 'S'], [6, 3, 3, 5, 4, '3 D', 'S'], [7, 1, 3, 1, 6, '7 S', 'S'], [7, 2, 1, 2, 5, '6 H X', 'E'], [7, 3, 4, 4, 3, '6 S XX', 'W'], [8, 1, 3, 1, 6, 'PASS', ''], [8, 2, 1, 2, 5, '3 D X', 'N'], [8, 3, 4, 4, 3, '3 D XX', 'E'], [9, 1, 3, 1, 6, '4 S', 'S'], [9, 2, 1, 2, 5, '2 C', 'S'], [9, 3, 4, 4, 3, '2 D', 'E'], [10, 1, 4, 1, 5, '5 H', 'S'], [10, 2, 2, 2, 4, 'PASS', ''], [10, 3, 1, 3, 6, 'PASS', ''], [11, 1, 4, 1, 5, '6 S', 'W'], [11, 2, 2, 2, 4, '3 D', 'N'], [11, 3, 1, 3, 6, '2 C', 'S'], [12, 1, 4, 1, 5, '1 S XX', 'W'], [12, 2, 2, 2, 4, '1 C XX', 'W'], [12, 3, 1, 3, 6, 'PASS', ''],
]
const m = customMovement(data)
const results: Results = {}
for (const [board, table, round, ns, ew, c, dec] of RECEIVED) {
  const passed = c === 'PASS'
  const [lv, strain, x = ''] = c.split(' ')
  const contract = passed ? undefined : ({ level: Number(lv), strain, doubling: x } as Contract)
  const nsScore = contract ? scoreForNS(board, dec as Seat, contract, contract.level + 6) : 0
  results[`${board}-${ns}`] = { board, table, round, ns, ew, nsScore, passed, contract, declarer: passed ? undefined : (dec as Seat), tricks: contract ? contract.level + 6 : undefined, enteredAt: 0 }
}

describe('Benim turnuvam', () => {
  it('koltuklar: 1. oyuncu K/D, 2. oyuncu G/B', () => {
    expect([seatOf('NS', 1), seatOf('NS', 2), seatOf('EW', 1), seatOf('EW', 2)]).toEqual(['N', 'S', 'E', 'W'])
  })

  it('çift 1 (hep K-G): 12 board, MC ile aynı %58,33 ve 1. sıra', () => {
    const g = myGame(m, results, { side: 'NS', number: 1 }, 1)
    expect([g.rounds, g.boardsToPlay, g.boardsPlayed]).toEqual([4, 12, 12])
    expect([g.standing?.place, g.standing?.percent, g.of]).toEqual(['1', 58.33, 2])
    // board 1: 1-4, 3♦ N = → 1. oyuncu (Kuzey) deklaran, 2/4 MP
    expect(g.boards[0]).toMatchObject({ board: 1, round: 1, table: 1, dir: 'NS', opponent: 4, mp: 2, top: 4, percent: 50, role: 'declarer' })
    // board 2: 3♦ S = → Güney deklaran, Kuzey yer
    expect(g.boards[1].role).toBe('dummy')
    // board 11: 6♠ W → defans
    expect(g.boards.find(b => b.board === 11)!.role).toBe('defender')
    // pas: rol yok
    expect(g.boards.find(b => b.board === 4)!.role).toBeNull()
    const sum = g.roles.reduce((a, r) => a + r.boards, 0)
    expect(sum).toBe(12 - 3) // 3 pas
    expect(g.roles.map(r => r.role)).toEqual(['declarer', 'dummy', 'defender'])
  })

  it('yön değiştiren çift 6 (K-G ve D-B): sıralamada 2.; oyuncu bilinmiyorsa deklaran taraf / defans', () => {
    const g = myGame(m, results, { side: 'NS', number: 6 }, null)
    expect([g.standing?.place, g.standing?.percent, g.of]).toEqual(['2', 43.75, 4])
    expect(g.boards.map(b => b.dir)).toEqual(['EW', 'EW', 'EW', 'NS', 'NS', 'NS', 'EW', 'EW', 'EW', 'EW', 'EW', 'EW'])
    expect(g.roles.map(r => r.role)).toEqual(['decl-side', 'defender'])
    expect(roleOf(g.boards.find(b => b.board === 1)!.result!, 'NS', 2)).toBe('declarer') // 2♠XX S, Güney = 2. oyuncu
  })

  it('turnuva sürerken sadece oynanan boardlar görülür', () => {
    const half: Results = Object.fromEntries(Object.entries(results).filter(([, r]) => r.round <= 2))
    expect([...boardsSeenBy(m, half, { side: 'NS', number: 1 })].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6])
    expect([...boardsSeenBy(m, half, { side: 'NS', number: 3 })].sort((a, b) => a - b)).toEqual([4, 5, 6, 10, 11, 12])
  })
})

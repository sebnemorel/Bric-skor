// Akşam simülasyonu: 6–22 çift, bütün hareketler, eksik/geç gelen çift, hakem kararları — rastgele skorlarla uçtan uca hesap ve çıktılar.
import { describe, expect, it } from 'vitest'
import { buildMovement, movementOptions } from './tournament/options'
import { createMovement, isHowell, pairNumbers, type Movement } from './tournament/movement'
import { makeArtificial, makeResult, resultKey, type ContractEntry, type Results } from './tournament/results'
import { combinedStandings, computeStandings } from './tournament/standings'
import { resultSheets, resultText } from './td/exportResults'
import { guideCard, pairCard } from './td/prints'
import { toReceived } from './mc/received'
import { progressCount } from './td/progress'
import type { TdTournament } from './td/tdStorage'
import type { Seat, Strain } from './scoring/score'

let seed = 7
const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
const STR: Strain[] = ['C', 'D', 'H', 'S', 'NT']
const SEATS: Seat[] = ['N', 'E', 'S', 'W']

function fill(m: Movement, adjEvery = 0): Results {
  const res: Results = {}
  let k = 0
  m.rounds.forEach((rd, i) => {
    for (const a of rd) {
      if (a.ew === null) continue
      for (const b of a.boards) {
        const key = resultKey(b, a.ns)
        expect(res[key], `çift kayıt ${key}`).toBeUndefined()
        k++
        if (adjEvery && k % adjEvery === 0) { res[key] = makeArtificial(a, i + 1, b, { ns: 'A+', ew: 'A-' }); continue }
        const level = 1 + rnd(7)
        res[key] = makeResult(a, i + 1, b, rnd(15) === 0 ? { passed: true, contract: { level: 1, strain: 'C', doubling: '' }, declarer: 'N', result: 0 }
          : { passed: false, contract: { level, strain: STR[rnd(5)], doubling: rnd(8) === 0 ? 'X' : '' }, declarer: SEATS[rnd(4)], result: Math.max(-(level + 6), Math.min(7 - level, rnd(5) - 2)) } as ContractEntry)
      }
    }
  })
  return res
}

function check(label: string, m: Movement, t: TdTournament, adjEvery: number) {
  const res = fill(m, adjEvery)
  const { ns, ew } = pairNumbers(m)
  const howell = isHowell(m)
  const { done, total } = progressCount(m, res)
  expect(done, label).toBe(total)
  for (const mode of ['mp', 'imp'] as const) {
    const st = howell ? combinedStandings(res, ns, mode) : computeStandings(res, ns, ew, mode)
    for (const s of [...st.ns, ...st.ew]) {
      expect(Number.isFinite(s.percent) && Number.isFinite(s.imps), `${label} ${s.pair}`).toBe(true)
      if (m.rounds.length > 1 && !m.lateArrival) expect(s.boards, `${label} çift ${s.pair} board yok`).toBeGreaterThan(0)
      expect(s.percent).toBeGreaterThanOrEqual(0)
      expect(s.percent).toBeLessThanOrEqual(100)
    }
    for (const list of st.boards.values())
      for (const r of list) if (!r.adj) expect(r.nsMP + r.ewMP, label).toBeCloseTo(r.top, 1)
    const sheets = resultSheets(t, res, {}, mode)
    expect(sheets.length).toBe(2)
    const txt = resultText(t, res, {}, mode)
    expect(txt).not.toMatch(/NaN|undefined/)
    for (const p of ns) pairCard(m, p, 'NS', st.boards, res, mode)
    for (const p of ew) pairCard(m, p, 'EW', st.boards, res, mode)
  }
  for (let tb = 1; tb <= m.tables; tb++) guideCard(m, tb)
  for (const r of Object.values(res)) if (!r.adj) toReceived(r, 1)
}

const td = (pairCount: number, _bpr: number, b: ReturnType<typeof buildMovement>): TdTournament => ({
  id: 'x', code: 'ABCDEF', adminSecret: 's', name: 'Sim', date: '10.12.2026', pairCount, boardsPerRound: b.boardsPerRound,
  movement: b.movement, movementData: b.movementData, bye: b.bye ?? undefined, createdAt: 0,
})

describe('akşam simülasyonu', () => {
  for (let pairs = 6; pairs <= 22; pairs++) {
    for (const bpr of [2, 3, 4]) {
      it(`${pairs} çift, turda ${bpr} board`, () => {
        for (const opt of movementOptions(pairs)) {
          for (const side of ['NS', 'EW'] as const) {
            for (const rounds of [opt.maxRounds, Math.max(1, opt.maxRounds - 2)]) {
              const b = buildMovement(opt, pairs, bpr, rounds, side, 12)
              check(`${opt.id}/${side}/${rounds}`, b.m, td(pairs, bpr, b), 9)
              if (b.bye && pairs % 2 === 1 && b.movement !== 'custom') {
                for (const arrived of [2, 3]) {
                  const m = createMovement(pairs, bpr, b.movement, null, { ...b.bye, arrived })
                  if (m.rounds.length >= arrived) check(`${opt.id}/geç ${arrived}`, m, td(pairs, bpr, b), 0)
                }
              }
            }
          }
        }
      })
    }
  }
})

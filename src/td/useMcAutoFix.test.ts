import { describe, expect, it } from 'vitest'
import { customMovement, type CustomMovementData } from '../tournament/movement'
import { resultKey, type BoardResult, type Results } from '../tournament/results'
import type { McBoardPage } from '../mc/mcPages'
import { mcFixes, pageTime } from './useMcAutoFix'

const data: CustomMovementData = {
  oneWinner: false,
  rounds: [
    [{ t: 1, ns: 1, ew: 4, b: [1, 2, 3] }, { t: 2, ns: 2, ew: 5, b: [7, 8, 9] }, { t: 3, ns: 3, ew: 6, b: [10, 11, 12] }],
    [{ t: 1, ns: 1, ew: 3, b: [4, 5, 6] }, { t: 2, ns: 2, ew: 4, b: [10, 11, 12] }, { t: 3, ns: 6, ew: 5, b: [1, 2, 3] }],
    [{ t: 1, ns: 1, ew: 6, b: [7, 8, 9] }, { t: 2, ns: 2, ew: 3, b: [1, 2, 3] }, { t: 3, ns: 5, ew: 4, b: [4, 5, 6] }],
    [{ t: 1, ns: 1, ew: 5, b: [10, 11, 12] }, { t: 2, ns: 2, ew: 6, b: [4, 5, 6] }, { t: 3, ns: 4, ew: 3, b: [7, 8, 9] }],
  ],
}
const m = customMovement(data)
const td = (ns: number, ew: number, c: string, d: string, res: string, sc: number) =>
  `<tr><td>${ns}</td><td>${ew}</td><td>${c}</td><td>${d}</td><td>${res}</td><td>${sc}</td><td>0</td><td>4</td></tr>`
const page: McBoardPage = {
  board: 1,
  date: '2026-12-13',
  name: 'Deneme4',
  created: '2026-12-13 18:56:10',
  scoring: 'MatchPoints;MP1',
  html: `<table>${td(1, 4, "&nbsp;3<img src='hearts-larger.gif'>x", 'N', '-1', -100)}${td(2, 3, "&nbsp;1<img src='clubs-larger.gif'>", 'W', '=', -70)}</table>`,
}
const before = pageTime(page) - 60_000
const app = (over: Partial<BoardResult>): BoardResult => ({
  board: 1, round: 1, table: 1, ns: 1, ew: 4, passed: false,
  contract: { level: 3, strain: 'D', doubling: '' }, declarer: 'N', tricks: 9, nsScore: 110, enteredAt: before, confirmed: true, ...over,
})

describe("Magic Contest'ten otomatik düzeltme", () => {
  it("MC'de değişen skor yazılır, MC'de elle girilen skor eklenir", () => {
    const results: Results = { [resultKey(1, 1)]: app({}) }
    const fx = mcFixes(m, results, [page])
    expect(fx.map(f => [f.r.board, f.r.ns, f.r.nsScore, f.r.tricks, f.r.contract?.strain, f.r.contract?.doubling])).toEqual([
      [1, 1, -100, 8, 'H', 'X'],
      [1, 2, -70, 7, 'C', ''],
    ])
  })
  it('hakem uygulamada MC sayfasından sonra düzelttiyse ya da hakem kararıysa dokunulmaz', () => {
    expect(mcFixes(m, { [resultKey(1, 1)]: app({ enteredAt: pageTime(page) + 5000 }) }, [page]).map(f => f.r.ns)).toEqual([2])
    expect(mcFixes(m, { [resultKey(1, 1)]: app({ adj: { ns: 'A', ew: 'A' } }) }, [page]).map(f => f.r.ns)).toEqual([2])
  })
  it('aynıysa bir şey yapılmaz', () => {
    const same = app({ contract: { level: 3, strain: 'H', doubling: 'X' }, tricks: 8, nsScore: -100 })
    const r2 = app({ ns: 2, ew: 3, round: 3, table: 2, contract: { level: 1, strain: 'C', doubling: '' }, declarer: 'W', tricks: 7, nsScore: -70 })
    expect(mcFixes(m, { [resultKey(1, 1)]: same, [resultKey(1, 2)]: r2 }, [page])).toEqual([])
  })
})

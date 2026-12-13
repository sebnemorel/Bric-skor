import { describe, expect, it } from 'vitest'
import { customMovement, type CustomMovementData } from '../tournament/movement'
import { mcDifferences, mcRowToResult, mcStandings, parseMcTable, type McBoardPage } from './mcPages'
import pagesJson from './mcPages.deneme4.json'

// Magic Contest 4.18 "Current standing" board sayfaları (13 Aralık, Deneme4: 3 masa, 6 çift, Expanded Complete Mitchell).
// Sayfalardan yalnızca sonuç tabloları alındı. MC'nin sıralaması: N-S 28 · 23 — E-W 37 · 21 · 18 · 17
const pages: McBoardPage[] = (pagesJson as { board: number; html: string }[]).map(p => ({
  ...p,
  date: '2026-12-13',
  name: 'Deneme4',
  created: '2026-12-13 18:15:03',
  scoring: 'MatchPoints;MP1',
}))

const data: CustomMovementData = {
  oneWinner: false,
  rounds: [
    [{ t: 1, ns: 1, ew: 4, b: [1, 2, 3] }, { t: 2, ns: 2, ew: 5, b: [7, 8, 9] }, { t: 3, ns: 3, ew: 6, b: [10, 11, 12] }],
    [{ t: 1, ns: 1, ew: 3, b: [4, 5, 6] }, { t: 2, ns: 2, ew: 4, b: [10, 11, 12] }, { t: 3, ns: 6, ew: 5, b: [1, 2, 3] }],
    [{ t: 1, ns: 1, ew: 6, b: [7, 8, 9] }, { t: 2, ns: 2, ew: 3, b: [1, 2, 3] }, { t: 3, ns: 5, ew: 4, b: [4, 5, 6] }],
    [{ t: 1, ns: 1, ew: 5, b: [10, 11, 12] }, { t: 2, ns: 2, ew: 6, b: [4, 5, 6] }, { t: 3, ns: 4, ew: 3, b: [7, 8, 9] }],
  ],
}

describe('Magic Contest board sayfaları', () => {
  it('tablo satırları okunur (kontrat, deklaran, skor, MP)', () => {
    const b1 = parseMcTable(pages.find(p => p.board === 1)!.html)
    expect(b1).toEqual([
      { ns: 6, ew: 5, contract: '2♠XX', declarer: 'S', result: '=', score: 640, mpNs: 4, mpEw: 0 },
      { ns: 1, ew: 4, contract: '3♦', declarer: 'N', result: '=', score: 110, mpNs: 2, mpEw: 2 },
      { ns: 2, ew: 3, contract: '1♣', declarer: 'W', result: '=', score: -70, mpNs: 0, mpEw: 4 },
    ])
    expect(parseMcTable(pages.find(p => p.board === 4)!.html)[1]).toMatchObject({ ns: 1, ew: 3, contract: 'Pas', score: 0 })
  })

  it("sıralama MC'nin kendi sıralamasıyla aynı", () => {
    const st = mcStandings(customMovement(data), pages)
    expect(st.ns.map(s => [s.pair, s.mp, s.top, s.percent])).toEqual([[1, 28, 48, 58.33], [2, 23, 48, 47.92]])
    expect(st.ew.map(s => [s.pair, s.mp, s.percent])).toEqual([[3, 37, 77.08], [6, 21, 43.75], [5, 18, 37.5], [4, 17, 35.42]])
  })

  it('uygulamadan farklı skorlar bulunur', () => {
    const diffs = mcDifferences(pages, (board, ns) => (board === 1 && ns === 1 ? 140 : board === 1 && ns === 6 ? null : (parseMcTable(pages.find(p => p.board === board)!.html).find(r => r.ns === ns)?.score ?? null)))
    expect(diffs.map(d => [d.board, d.ns, d.app, d.mc.score])).toEqual([[1, 1, 140, 110], [1, 6, null, 640]])
  })

  it("MC satırları uygulamanın skoruna çevrilir (otomatik düzeltme için)", () => {
    const m = customMovement(data)
    let n = 0
    for (const p of pages)
      for (const row of parseMcTable(p.html)) {
        const r = mcRowToResult(m, p.board, row)
        expect(r, `board ${p.board} ${row.ns}-${row.ew}`).not.toBeNull()
        expect(r!.nsScore).toBe(row.score)
        n++
      }
    expect(n).toBe(36)
    const b1 = mcRowToResult(m, 1, parseMcTable(pages[0].html)[0])!
    expect(b1).toMatchObject({ round: 2, table: 3, ns: 6, ew: 5, contract: { level: 2, strain: 'S', doubling: 'XX' }, declarer: 'S', tricks: 8 })
    // bugünkü düzeltme: 3♥X N −1 → −100 (yeşil board 1)
    expect(mcRowToResult(m, 1, { ns: 1, ew: 4, contract: '3♥X', declarer: 'N', result: '-1', score: -100, mpNs: 0, mpEw: 4 })).toMatchObject({ tricks: 8, nsScore: -100 })
    // harekette olmayan masa ya da tutmayan skor → yazılmaz
    expect(mcRowToResult(m, 1, { ns: 1, ew: 5, contract: '3♦', declarer: 'N', result: '=', score: 110, mpNs: 2, mpEw: 2 })).toBeNull()
    expect(mcRowToResult(m, 1, { ns: 1, ew: 4, contract: '3♦', declarer: 'N', result: '=', score: 999, mpNs: 2, mpEw: 2 })).toBeNull()
  })
})

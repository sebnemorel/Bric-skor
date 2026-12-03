import { describe, expect, it } from 'vitest'
import { createMovement } from '../tournament/movement'
import { makeResult, resultKey, type ContractEntry, type Results } from '../tournament/results'
import { computeStandings } from '../tournament/standings'
import { boardMetaText, boardRange, contractText, guideCard, pairCard, tricksText } from './prints'

describe('çıktı yardımcıları', () => {
  it('board aralığı ve board bilgisi', () => {
    expect(boardRange([3, 1, 2])).toBe('1–3')
    expect(boardRange([1, 5])).toBe('1, 5')
    expect(boardMetaText(1)).toBe('Dağıtan K · Zon: Kimse')
    expect(boardMetaText(4)).toBe('Dağıtan B · Zon: Herkes')
  })

  it('Mitchell masa yön kartı: D-B bir üst masaya, boardlar bir alt masaya gider', () => {
    const m = createMovement(10, 2, 'mitchell') // 5 masa
    const card = guideCard(m, 2)
    expect(card).toHaveLength(m.rounds.length)
    const r1 = card[0]
    expect(r1.ns).toBe(2)
    expect(r1.ewNext).toBe(3)
    expect(r1.nsNext).toBe(2)
    expect(r1.boardsNext).toBe(1)
    expect(card[card.length - 1].ewNext).toBeNull() // son tur
  })

  it('çift skor kartı: oynanan boardlar ve puanlar', () => {
    const m = createMovement(10, 2, 'mitchell')
    const results: Results = {}
    const a1 = m.rounds[0][0] // masa 1, tur 1
    const b = a1.boards[0]
    const entry: ContractEntry = { passed: false, contract: { level: 4, strain: 'S', doubling: '' }, declarer: 'S', result: 0 }
    results[resultKey(b, a1.ns)] = makeResult(a1, 1, b, entry)
    // aynı boardu sonraki turda oynayan başka bir masa
    const later = m.rounds[1].find(o => o.boards.includes(b))!
    results[resultKey(b, later.ns)] = makeResult(later, 2, b, { ...entry, result: -1 })
    const st = computeStandings(results, [1, 2, 3, 4, 5], [1, 2, 3, 4, 5], 'mp')
    const rows = pairCard(m, a1.ns, 'NS', st.boards, results, 'mp')
    const row = rows.find(r => r.board === b)!
    expect(row.round).toBe(1)
    expect(row.opponent).toBe(a1.ew)
    expect(contractText(row.result!)).toBe('4♠')
    expect(tricksText(row.result!)).toBe('=')
    expect(row.points).toBe('2/2')
    const ewRows = pairCard(m, later.ew!, 'EW', st.boards, results, 'mp')
    expect(ewRows.find(r => r.board === b)!.points).toBe('2/2') // batırttı
  })
})

describe('eksik K-G çiftli yön kartı', () => {
  it('boş masada oturan D-B çifti bir sonraki masaya gider', () => {
    const m = createMovement(9, 2, 'mitchell', null, { side: 'NS' })
    const card = guideCard(m, 5)
    expect(card[0].ew).toBeNull()
    expect(card[0].idleEW).toBe(5)
    expect(card[0].ewNext).toBe(1)
  })
})

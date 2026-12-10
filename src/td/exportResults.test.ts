import { describe, expect, it } from 'vitest'
import { createMovement } from '../tournament/movement'
import { makeResult, resultKey, type ContractEntry, type Results } from '../tournament/results'
import { isoDate, resultFileName, resultSheets, resultText } from './exportResults'
import type { TdTournament } from './tdStorage'

describe('sonuç dosyası', () => {
  it('tarihli dosya adı', () => {
    expect(isoDate('10.12.2026')).toBe('2026-12-10')
    expect(isoDate('3.1.2027')).toBe('2027-01-03')
    expect(resultFileName({ name: 'Sea Life: Perşembe/1', date: '10.12.2026' })).toBe('2026-12-10_Sea_Life_Perşembe1_sonuclar')
    expect(resultFileName({ name: '  ', date: '10.12.2026' }, 'frekans')).toBe('2026-12-10_turnuva_frekans')
  })

  it('Excel sayfaları: sıralama ve board sonuçları', () => {
    const t: TdTournament = { id: 'x', code: 'ABC', name: 'Deneme', date: '10.12.2026', pairCount: 10, boardsPerRound: 2, movement: 'mitchell', adminSecret: 's', createdAt: 0 }
    const m = createMovement(10, 2, 'mitchell')
    const results: Results = {}
    const e: ContractEntry = { passed: false, contract: { level: 3, strain: 'NT', doubling: '' }, declarer: 'N', result: 0 }
    const a = m.rounds[0][0]
    const later = m.rounds[1].find(o => o.boards.includes(a.boards[0]))!
    results[resultKey(a.boards[0], a.ns)] = makeResult(a, 1, a.boards[0], e)
    results[resultKey(a.boards[0], later.ns)] = makeResult(later, 2, a.boards[0], { ...e, result: 1 })
    const names = { 'NS-1': { player1: 'Ahmet', player2: 'Mehmet', mp1: '070598', categories: ['Senyör' as const] } }
    const [rank, boards] = resultSheets(t, results, names, 'mp')
    expect(rank.rows[0][0]).toBe('Deneme — Sonuçlar')
    const ns1 = rank.rows.find(r => r[1] === 'K-G 1')!
    expect(ns1[2]).toBe('Ahmet')
    expect(ns1[4]).toBe('070598')
    expect(rank.rows.some(r => String(r[0]).startsWith('Senyör'))).toBe(true)
    expect(boards.rows).toHaveLength(3) // başlık + 2 sonuç
    expect(boards.rows[1][3]).toBe('3SA')
    const txt = resultText(t, results, names, 'mp').split('\r\n')
    expect(txt[0]).toBe('Deneme')
    expect(txt).toContain('Kuzey-Güney (N-S)')
    expect(txt.find(l => l.includes('K-G 1'))).toMatch(/^\s+\d=?\s+\d+,\d\s+K-G 1\s+Ahmet - Mehmet$/)
  })
})

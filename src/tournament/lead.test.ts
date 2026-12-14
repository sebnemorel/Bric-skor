import { describe, expect, it } from 'vitest'
import type { TableAssignment } from './movement'
import { fromRow, toRow } from '../cloud/sync'
import { formatWithLead, isLead, LEADER, leadLabel, makeResult, resultToEntry } from './results'

const a = { table: 1, ns: 1, ew: 4, boards: [11], boardSet: 1 } as unknown as TableAssignment

describe('İlk atak', () => {
  it('Bridgemate biçimi', () => {
    expect(['SA', 'H10', 'C2', 'DK'].every(isLead)).toBe(true)
    expect(['S1', 'X2', 'HT', 'S', ''].some(isLead)).toBe(false)
    expect(leadLabel('H10')).toBe('♥10')
    expect(LEADER.E).toBe('S') // Doğu oynarsa Güney atar
  })

  it('skorla birlikte kaydedilir, sunucuya gider ve geri gelir', () => {
    const r = makeResult(a, 1, 11, { passed: false, contract: { level: 4, strain: 'H', doubling: 'X' }, declarer: 'E', result: 0, lead: 'SA' }, 1)
    expect(r.lead).toBe('SA')
    expect(formatWithLead(r)).toBe('4♥X E = · ♠A')
    expect(resultToEntry(r).lead).toBe('SA')
    const row = toRow('t', r, 'd')
    expect(row.lead).toBe('SA')
    expect(fromRow(row).lead).toBe('SA')
  })

  it('pas ve ataksız eski skorlar', () => {
    const pass = makeResult(a, 1, 11, { passed: true, contract: { level: 1, strain: 'C', doubling: '' }, declarer: 'N', result: 0, lead: 'SA' }, 1)
    expect(pass.lead).toBeUndefined()
    const old = makeResult(a, 1, 11, { passed: false, contract: { level: 3, strain: 'NT', doubling: '' }, declarer: 'N', result: 0 }, 1)
    expect('lead' in toRow('t', old, 'd')).toBe(false) // eski sunucuyla uyumlu: sütun gönderilmez
    expect(formatWithLead(old)).toBe('3NT N =')
  })
})

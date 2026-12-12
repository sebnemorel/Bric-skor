import { describe, expect, it } from 'vitest'
import { createMovement } from './movement'
import { findPlayers, pairCurrentRound, pairSeat } from './myPair'
import { makeResult, resultKey, DEFAULT_ENTRY, type Results } from './results'

describe('oyuncu modu', () => {
  const m = createMovement(8, 3, 'mitchell')
  it('Mitchell: K-G masada kalır, D-B her tur başka masaya gider', () => {
    expect(pairSeat(m, 1, { side: 'NS', number: 2 })!.table).toBe(2)
    expect(pairSeat(m, 3, { side: 'NS', number: 2 })!.table).toBe(2)
    const t1 = pairSeat(m, 1, { side: 'EW', number: 1 })!
    const t2 = pairSeat(m, 2, { side: 'EW', number: 1 })!
    expect(t1.dir).toBe('EW')
    expect(t1.table).not.toBe(t2.table)
    expect(t1.opponent).toBe(t1.a.ns)
  })

  it('Howell: aynı çift bazen K-G bazen D-B oturur', () => {
    const h = createMovement(8, 2, 'howell')
    const dirs = new Set(h.rounds.map((_, i) => pairSeat(h, i + 1, { side: 'NS', number: 3 })?.dir))
    expect(dirs.size).toBe(2)
  })

  it('şu anki tur: skoru eksik ilk tur', () => {
    const p = { side: 'EW' as const, number: 1 }
    const res: Results = {}
    expect(pairCurrentRound(m, res, p)).toBe(1)
    const s = pairSeat(m, 1, p)!
    for (const b of s.a.boards) res[resultKey(b, s.a.ns)] = makeResult(s.a, 1, b, DEFAULT_ENTRY)
    expect(pairCurrentRound(m, res, p)).toBe(2)
  })

  it('lisans no ya da isimle bulunur, listede olmayan bulunamaz', () => {
    const names = {
      'NS-1': { player1: 'Şebnem Orel', player2: 'Ergün Ekici', mp1: '070598' },
      'EW-3': { player1: 'Mesut Akman', player2: 'Şaban Taş', mp2: '12345' },
    }
    expect(findPlayers(m, names, '70598').map(x => x.pair)).toEqual([{ side: 'NS', number: 1 }])
    expect(findPlayers(m, names, '070598')[0].player).toBe('Şebnem Orel')
    expect(findPlayers(m, names, 'saban')[0].pair).toEqual({ side: 'EW', number: 3 })
    expect(findPlayers(m, names, 'ŞEB')[0].names).toBe('Şebnem Orel – Ergün Ekici')
    expect(findPlayers(m, names, 'ab')).toEqual([])
    expect(findPlayers(m, names, '99999')).toEqual([])
    expect(findPlayers(m, names, 'Ahmet')).toEqual([])
  })
})

describe('listeden seçme', () => {
  it('bütün oyuncular ada göre sıralı, eşiyle', async () => {
    const { allPlayers } = await import('./myPair')
    const m = createMovement(8, 3, 'mitchell')
    const list = allPlayers(m, {
      'NS-1': { player1: 'Şebnem Orel', player2: 'Ergün Ekici' },
      'EW-2': { player1: 'Mesut Akman', player2: '' },
    })
    expect(list.map(x => x.player)).toEqual(['Ergün Ekici', 'Mesut Akman', 'Şebnem Orel'])
    expect(list[0].partner).toBe('Şebnem Orel')
    expect(list[1].partner).toBeUndefined()
  })
})

describe('oyuncu yeri', () => {
  it('slot yazılır ve okunur', async () => {
    const { slotOf, parseSlot } = await import('./myPair')
    expect(slotOf({ side: 'EW', number: 12 }, 2)).toBe('EW-12-2')
    expect(parseSlot('EW-12-2')).toEqual({ pair: { side: 'EW', number: 12 }, idx: 2 })
    expect(parseSlot('XX-1-1')).toBeNull()
  })
})

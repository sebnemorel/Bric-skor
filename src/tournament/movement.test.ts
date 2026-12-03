import { describe, expect, it } from 'vitest'
import { availableKinds, createMovement, howell, mitchell, pairNumbers, type Movement } from './movement'

/** Bir hareketin briç kurallarına uyup uymadığını kontrol eder. */
function checkRules(m: Movement) {
  for (const round of m.rounds) {
    // Her turda her board seti en fazla bir masada
    const sets = round.map(a => a.boardSet)
    expect(new Set(sets).size).toBe(sets.length)
    // Her turda her D-B çifti en fazla bir masada
    const ews = round.map(a => a.ew).filter(e => e !== null)
    expect(new Set(ews).size).toBe(ews.length)
  }

  for (let ew = 1; ew <= m.tables; ew++) {
    if (ew === m.missingEW) continue
    const seats = m.rounds.map(r => r.find(a => a.ew === ew))
    // Her D-B çifti her tur oynar
    expect(seats.every(Boolean)).toBe(true)
    // Aynı K-G çiftiyle iki kez karşılaşmaz
    const opponents = seats.map(a => a!.ns)
    expect(new Set(opponents).size).toBe(opponents.length)
    // Aynı board setini iki kez oynamaz
    const played = seats.map(a => a!.boardSet)
    expect(new Set(played).size).toBe(played.length)
  }
}

describe('Mitchell hareketi', () => {
  it('tek masa sayısı: düz Mitchell', () => {
    const m = mitchell(14, 3) // 7 masa
    expect(m.type).toBe('mitchell')
    expect(m.tables).toBe(7)
    expect(m.rounds).toHaveLength(7)
    expect(m.totalBoards).toBe(21)
    checkRules(m)
  })

  it('çift masa sayısı: skip Mitchell, bir tur eksik', () => {
    const m = mitchell(16, 3) // 8 masa
    expect(m.type).toBe('skip-mitchell')
    expect(m.rounds).toHaveLength(7)
    checkRules(m)
  })

  it('ilk tur: herkes kendi numaralı masasında', () => {
    const m = mitchell(10, 4)
    expect(m.rounds[0][0]).toEqual({ table: 1, ns: 1, ew: 1, boardSet: 1, boards: [1, 2, 3, 4] })
    expect(m.rounds[0][2]).toEqual({ table: 3, ns: 3, ew: 3, boardSet: 3, boards: [9, 10, 11, 12] })
  })

  it('D-B yukarı, boardlar aşağı gider', () => {
    const m = mitchell(10, 2) // 5 masa
    // 2. turda D-B 1, Masa 2'de
    expect(m.rounds[1][1].ew).toBe(1)
    // 2. turda Masa 1'de, ilk tur Masa 2'de olan set var
    expect(m.rounds[1][0].boardSet).toBe(2)
    // son masadaki D-B çifti Masa 1'e döner
    expect(m.rounds[1][0].ew).toBe(5)
  })

  it('tek çift sayısında bir D-B çifti eksik (oturur)', () => {
    const m = mitchell(11, 3) // 6 masa, D-B 6 yok
    expect(m.missingEW).toBe(6)
    m.rounds.forEach(round => {
      expect(round.filter(a => a.ew === null)).toHaveLength(1)
    })
    checkRules(m)
  })

  it('her boyutta kurallara uyar', () => {
    for (let pairs = 5; pairs <= 40; pairs++) {
      for (const bpr of [2, 3, 4]) checkRules(mitchell(pairs, bpr))
    }
  })

  it('geçersiz girdiler', () => {
    expect(() => mitchell(4, 3)).toThrow() // Mitchell en az 5 çift
    expect(() => mitchell(10, 0)).toThrow()
    expect(() => mitchell(10.5, 3)).toThrow()
  })
})

describe('Howell (4 çift, 2 masa)', () => {
  const m = createMovement(4, 6)

  it('4 çift için Howell seçilir', () => {
    expect(m.type).toBe('howell')
    expect(m.tables).toBe(2)
    expect(m.rounds).toHaveLength(3)
    expect(m.totalBoards).toBe(18)
    expect(createMovement(5, 3).type).toBe('mitchell')
  })

  it('her turda 4 çiftin hepsi bir kez oynar', () => {
    for (const round of m.rounds) {
      const pairs = round.flatMap(a => [a.ns, a.ew])
      expect([...pairs].sort()).toEqual([1, 2, 3, 4])
    }
  })

  it('herkes herkesle tam bir kez karşılaşır', () => {
    const meetings = new Set<string>()
    for (const round of m.rounds)
      for (const a of round) meetings.add([a.ns, a.ew!].sort().join('-'))
    expect([...meetings].sort()).toEqual(['1-2', '1-3', '1-4', '2-3', '2-4', '3-4'])
  })

  it('iki masa aynı turda aynı boardları oynar; her board iki kez oynanır', () => {
    for (const round of m.rounds) expect(round[0].boards).toEqual(round[1].boards)
    const count = new Map<number, number>()
    for (const round of m.rounds) for (const a of round) for (const b of a.boards) count.set(b, (count.get(b) ?? 0) + 1)
    expect(count.size).toBe(18)
    expect([...count.values()].every(c => c === 2)).toBe(true)
  })

  it('her çift her boardu tam bir kez oynar', () => {
    for (let p = 1; p <= 4; p++) {
      const boards = m.rounds.flatMap(r => r.filter(a => a.ns === p || a.ew === p).flatMap(a => a.boards))
      expect(new Set(boards).size).toBe(18)
      expect(boards).toHaveLength(18)
    }
  })

  it('1 numaralı çift hep 1. masada', () => {
    for (const round of m.rounds) expect([round[0].ns, round[0].ew]).toContain(1)
  })

  it('geçersiz girdiler', () => {
    expect(() => createMovement(3, 3)).toThrow()
    expect(() => howell(21, 3)).toThrow() // Howell en fazla 20 çift
    expect(() => howell(3, 3)).toThrow()
  })
})

describe('Sabit masalar', () => {
  it('çiftler masada sabit, her masa bütün boardları oynar, tek tur', async () => {
    const { stationary } = await import('./movement')
    const m = stationary(4, 12)
    expect(m.type).toBe('stationary')
    expect(m.tables).toBe(2)
    expect(m.rounds).toHaveLength(1)
    expect(m.totalBoards).toBe(12)
    for (const a of m.rounds[0]) {
      expect(a.ns).toBe(a.table)
      expect(a.ew).toBe(a.table)
      expect(a.boards).toEqual(Array.from({ length: 12 }, (_, i) => i + 1))
    }
  })

  it('geçersiz: tek çift sayısı, çok board', async () => {
    const { stationary } = await import('./movement')
    expect(() => stationary(5, 12)).toThrow()
    expect(() => stationary(2, 12)).toThrow()
    expect(() => stationary(6, 37)).toThrow()
  })

  it('hareket seçenekleri çift sayısına göre', async () => {
    expect(availableKinds(4)).toEqual(['stationary', 'howell'])
    expect(availableKinds(5)).toEqual(['howell', 'mitchell'])
    expect(availableKinds(8)).toEqual(['stationary', 'howell', 'mitchell'])
    expect(availableKinds(24)).toEqual(['stationary', 'mitchell'])
  })

  it('eski turnuvalar (tür yok) eskisi gibi seçilir', () => {
    expect(createMovement(4, 6).type).toBe('howell')
    expect(createMovement(10, 3).type).toBe('mitchell')
    expect(createMovement(4, 12, 'stationary').type).toBe('stationary')
  })
})

describe('büyük Howell', () => {
  for (let pairs = 5; pairs <= 20; pairs++) {
    it(`${pairs} çift: herkes herkesle bir kez, her çift her seti bir kez oynar`, () => {
      const m = createMovement(pairs, 2, 'howell')
      const n = Math.ceil(pairs / 2)
      expect(m.tables).toBe(n)
      expect(m.rounds).toHaveLength(2 * n - 1)
      const met = new Set<string>()
      const setsOf = new Map<number, number[]>()
      const nsCount = new Map<number, number>()
      for (const round of m.rounds) {
        const seen = new Set<number>()
        for (const a of round) {
          for (const p of [a.ns, a.ew]) {
            if (p === null) continue
            expect(p).toBeGreaterThanOrEqual(1)
            expect(p).toBeLessThanOrEqual(pairs)
            expect(seen.has(p)).toBe(false) // bir çift turda bir kez
            seen.add(p)
          }
          if (a.ew === null) continue
          const key = [a.ns, a.ew].sort((x, y) => x - y).join('-')
          expect(met.has(key)).toBe(false) // iki çift en fazla bir kez karşılaşır
          met.add(key)
          for (const p of [a.ns, a.ew]) setsOf.set(p, [...(setsOf.get(p) ?? []), a.boardSet])
          nsCount.set(a.ns, (nsCount.get(a.ns) ?? 0) + 1)
        }
      }
      expect(met.size).toBe((pairs * (pairs - 1)) / 2) // herkes herkesle
      for (const [, sets] of setsOf) expect(new Set(sets).size).toBe(sets.length) // set tekrarı yok
      // yön dengesi: her çift K-G ve D-B'de hemen hemen eşit oturur
      for (let p = 1; p <= pairs; p++) {
        const played = setsOf.get(p)!.length
        expect(Math.abs(2 * (nsCount.get(p) ?? 0) - played)).toBeLessThanOrEqual(1)
      }
    })
  }

  it('8+ çiftte aynı turda iki masa aynı seti oynamaz (10 çift hariç)', () => {
    for (const pairs of [8, 12, 14, 16, 18, 20]) {
      const m = createMovement(pairs, 2, 'howell')
      for (const round of m.rounds) expect(new Set(round.map(a => a.boardSet)).size).toBe(round.length)
    }
  })

  it('Howell seçeneği 4–20 çiftte çıkar', () => {
    expect(availableKinds(4)).toContain('howell')
    expect(availableKinds(13)).toContain('howell')
    expect(availableKinds(20)).toContain('howell')
    expect(availableKinds(21)).not.toContain('howell')
  })
})

describe('eksik çift ve geç gelen çift', () => {
  it('Mitchell, K-G tarafı eksik: son masada D-B çifti oturur', () => {
    const m = createMovement(9, 2, 'mitchell', null, { side: 'NS' }) // 5 masa
    expect(m.missingNS).toBe(5)
    expect(m.missingEW).toBeNull()
    for (const round of m.rounds) {
      const last = round[4]
      expect(last.ew).toBeNull()
      expect(last.idleEW).toBeGreaterThan(0)
      expect(round.filter(a => a.ew === null)).toHaveLength(1)
    }
    // her D-B çifti bir kez oturur
    expect(new Set(m.rounds.map(r => r[4].idleEW)).size).toBe(5)
    expect(pairNumbers(m)).toEqual({ ns: [1, 2, 3, 4], ew: [1, 2, 3, 4, 5] })
  })

  it('Mitchell, D-B eksik çift 2. turda geldi: 1. turda oturma, sonra oynar', () => {
    const m = createMovement(9, 2, 'mitchell', null, { arrived: 2 })
    expect(m.missingEW).toBeNull()
    expect(m.lateArrival).toEqual({ side: 'EW', pair: 5, round: 2 })
    expect(m.rounds[0].filter(a => a.ew === null)).toHaveLength(1)
    for (const round of m.rounds.slice(1)) expect(round.every(a => a.ew !== null)).toBe(true)
    expect(pairNumbers(m).ew).toEqual([1, 2, 3, 4, 5])
  })

  it('Mitchell, K-G eksik çift 3. turda geldi', () => {
    const m = createMovement(9, 2, 'mitchell', null, { side: 'NS', arrived: 3 })
    expect(m.rounds[1][4].ew).toBeNull()
    expect(m.rounds[2][4].ew).not.toBeNull()
    expect(pairNumbers(m).ns).toEqual([1, 2, 3, 4, 5])
  })

  it('Howell 7 çift, eksik çift (8) 2. turda geldi', () => {
    const m = createMovement(7, 2, 'howell', null, { arrived: 2 })
    expect(m.rounds[0].filter(a => a.ew === null)).toHaveLength(1)
    for (const round of m.rounds.slice(1)) {
      expect(round.every(a => a.ew !== null)).toBe(true)
      expect(round.flatMap(a => [a.ns, a.ew])).toContain(8)
    }
    expect(pairNumbers(m).ns).toHaveLength(8)
  })

  it('bilgi verilmezse eski davranış (D-B eksik)', () => {
    const m = createMovement(9, 2, 'mitchell')
    expect(m.missingEW).toBe(5)
    expect(m.lateArrival).toBeNull()
  })
})

describe('kısaltılmış hareket (kurulumda tur sayısı azaltılınca)', () => {
  it('K-G eksik Mitchell kısaltılınca boş masada oyun yok, eksik K-G listede yok', () => {
    const full = createMovement(9, 3, 'mitchell', null, { side: 'NS' })
    const data = { oneWinner: false, rounds: full.rounds.slice(0, 3).map(r => r.map(a => ({ t: a.table, ns: a.ns, ew: a.ew, b: a.boards }))) }
    const m = createMovement(9, 3, 'custom', data)
    expect(m.rounds).toHaveLength(3)
    expect(m.rounds.every(r => r[4].ew === null)).toBe(true)
    expect(pairNumbers(m).ns).toEqual([1, 2, 3, 4])
  })
})

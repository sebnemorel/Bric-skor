import { describe, expect, it } from 'vitest'
import { customMovement, isHowell, mitchell, pairNumbers } from '../tournament/movement'
import { parseBws, rowBoards, type Row } from './bws'

/** Bizim Mitchell'imizi .bws RoundData satırlarına çevirir (Magic Contest'in yazacağı gibi). */
function mitchellRows(pairs: number, bpr: number, section = 1): Row[] {
  const m = mitchell(pairs, bpr)
  return m.rounds.flatMap((round, r) =>
    round.map(a => ({
      Section: section,
      Table: a.table,
      Round: r + 1,
      NSPair: a.ns,
      EWPair: a.ew ?? 0,
      LowBoard: a.boards[0],
      HighBoard: a.boards[a.boards.length - 1],
      CustomBoards: '',
    })),
  )
}

describe('.bws okuma', () => {
  it('board aralığı ve CustomBoards', () => {
    expect(rowBoards({ LowBoard: 4, HighBoard: 6, CustomBoards: '' })).toEqual([4, 5, 6])
    expect(rowBoards({ lowboard: 1, highboard: 1, customboards: '1,2,5' })).toEqual([1, 2, 5])
  })

  it('9 masa Mitchell (27 board) aynen alınır, iki kazanan', () => {
    const [s] = parseBws({
      Section: [{ ID: 1, Letter: 'A', Tables: 9, ScoringType: 2, Winners: 0 }],
      RoundData: mitchellRows(18, 3),
      PlayerNumbers: [
        { Section: 1, Table: 5, Direction: 'E', Number: '1234', Name: 'Mesut Akman', Round: 0 },
        { Section: 1, Table: 5, Direction: 'W', Number: '1235', Name: 'Ayşe Yılmaz', Round: 0 },
        { Section: 1, Table: 1, Direction: 'N', Number: '', Name: 'Ali', Round: 0 },
      ],
    })
    expect(s.errors).toEqual([])
    expect(s.data.oneWinner).toBe(false)
    expect(s.data.scoring).toBe('imp')
    expect([s.tables, s.rounds, s.boards.length, s.pairCount]).toEqual([9, 9, 27, 18])
    expect(s.names['EW-5']).toEqual({ player1: 'Mesut Akman', player2: 'Ayşe Yılmaz', mp1: '1234', mp2: '1235' })
    expect(s.names['NS-1']).toEqual({ player1: 'Ali', player2: '' })

    // uygulamanın hareketi: 2. turda D-B 5 Masa 6'da
    const m = customMovement(s.data)
    expect(isHowell(m)).toBe(false)
    expect(m.rounds[1][5]).toMatchObject({ table: 6, ew: 5 })
    expect(pairNumbers(m).ew).toHaveLength(9)
  })

  it('Howell: tek kazanan algılanır, oturan masa', () => {
    const rows: Row[] = [
      { Section: 1, Table: 1, Round: 1, NSPair: 5, EWPair: 1, LowBoard: 1, HighBoard: 2 },
      { Section: 1, Table: 2, Round: 1, NSPair: 2, EWPair: 4, LowBoard: 3, HighBoard: 4 },
      { Section: 1, Table: 1, Round: 2, NSPair: 2, EWPair: 5, LowBoard: 5, HighBoard: 6 },
      { Section: 1, Table: 2, Round: 2, NSPair: 3, EWPair: 0, LowBoard: 1, HighBoard: 2 },
    ]
    const [s] = parseBws({ Section: [{ ID: 1, Letter: 'A', Winners: 0 }], RoundData: rows, PlayerNumbers: [] })
    expect(s.data.oneWinner).toBe(true)
    const m = customMovement(s.data)
    expect(isHowell(m)).toBe(true)
    expect(m.rounds[1][1]).toMatchObject({ ns: 3, ew: null }) // oturan çift
    expect(pairNumbers(m).ns).toEqual([1, 2, 4, 5])
  })

  it('birden fazla bölüm ve hatalar', () => {
    const t = {
      Section: [
        { ID: 1, Letter: 'A', ScoringType: 1 },
        { ID: 2, Letter: 'B', ScoringType: 4 },
      ],
      RoundData: [...mitchellRows(10, 2, 1), ...mitchellRows(10, 2, 2)],
      PlayerNumbers: [],
    }
    const [a, b] = parseBws(t)
    expect(a.letter).toBe('A')
    expect(a.data.scoring).toBe('mp')
    expect(b.errors[0]).toContain('takım')
  })
})

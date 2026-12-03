import { describe, expect, it } from 'vitest'
import type { BoardResult } from '../tournament/results'
import { toReceived } from './received'

const base = { board: 7, round: 3, table: 4, ns: 4, ew: 2, enteredAt: 0 }

describe('Bridgemate biçimi', () => {
  it('kontrat, sonuç, deklaran', () => {
    const r = { ...base, passed: false, contract: { level: 4, strain: 'S', doubling: 'X' }, declarer: 'E', tricks: 9, nsScore: 300 } as BoardResult
    expect(toReceived(r, 1)).toEqual({
      Section: 1,
      Table: 4,
      Round: 3,
      Board: 7,
      PairNS: 4,
      PairEW: 2,
      Declarer: 2,
      'NS/EW': 'E',
      Contract: '4 S x',
      Result: '-1',
    })
  })

  it('= ve +, sanzatu, rekontr', () => {
    const r = (strain: string, doubling: string, tricks: number) =>
      toReceived({ ...base, passed: false, contract: { level: 3, strain, doubling }, declarer: 'N', tricks, nsScore: 0 } as BoardResult, 2)
    expect([r('NT', '', 9).Contract, r('NT', '', 9).Result]).toEqual(['3 NT', '='])
    expect([r('H', 'XX', 11).Contract, r('H', 'XX', 11).Result, r('H', 'XX', 11).Declarer]).toEqual(['3 H xx', '+2', 4])
  })

  it('dört pas', () => {
    expect(toReceived({ ...base, passed: true, nsScore: 0 } as BoardResult, 1)).toMatchObject({ Contract: 'PASS', Result: '', Declarer: 0, 'NS/EW': '' })
  })
})

import { describe, expect, it } from 'vitest'
import { solvePlay } from './analysis'
import { legalCards, playState, remainingPbn, trickWinner } from './play'

const B1 = 'N:Q83.Q872.AT7.QJ2 KT2.JT965.K.AT93 654.43.J6542.764 AJ97.AK.Q983.K85'

describe('Oyna', () => {
  it('ilk atağı deklaranın solu yapar, renge uymak zorunlu', () => {
    const s = playState(B1, 'E', 'NT', [])!
    expect(s.toPlay).toBe('S')
    const s2 = playState(B1, 'E', 'NT', ['D2'])!
    expect(s2.toPlay).toBe('W')
    expect(legalCards(s2.hands.W, s2.current)).toEqual(['DQ', 'D9', 'D8', 'D3'])
    // renge uymayan kart reddedilir
    expect(playState(B1, 'E', 'NT', ['D2', 'SA'])).toBeNull()
  })
  it('levée: koz yoksa açılan rengin büyüğü, koz varsa koz alır', () => {
    const t = [
      { seat: 'S' as const, card: 'D2' },
      { seat: 'W' as const, card: 'DQ' },
      { seat: 'N' as const, card: 'DA' },
      { seat: 'E' as const, card: 'HJ' },
    ]
    expect(trickWinner(t, 'NT')).toBe('N')
    expect(trickWinner(t, 'H')).toBe('E')
    const s = playState(B1, 'E', 'NT', ['D2', 'DQ', 'DA', 'DK'])!
    expect(s.tricks).toHaveLength(1)
    expect(s.won).toEqual({ NS: 1, EW: 0 })
    expect(s.toPlay).toBe('N')
    expect(remainingPbn(s)).toBe('N:Q83.Q872.T7.QJ2 KT2.JT965..AT93 654.43.J654.764 AJ97.AK.983.K85')
  })
  it('double dummy: Doğu 3SA, Güney atakta K-G en fazla 2 levée alır; her kartın sayısı var', async () => {
    const s = playState(B1, 'E', 'NT', [])!
    const r = await solvePlay(remainingPbn(s), 'NT', 'S', [])
    expect(r.size).toBe(13)
    expect(Math.max(...r.values())).toBe(2)
    // levée ortasında: Güney ♦2, Batı sırada
    const s2 = playState(B1, 'E', 'NT', ['D2'])!
    const r2 = await solvePlay(remainingPbn(s2), 'NT', 'S', ['D2'])
    expect([...r2.keys()].sort()).toEqual(['D3', 'D8', 'D9', 'DQ'])
    expect(Math.max(...r2.values())).toBeGreaterThanOrEqual(11)
  }, 30000)
})

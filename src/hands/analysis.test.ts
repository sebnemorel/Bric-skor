import { describe, expect, it } from 'vitest'
import { isVulnerable } from '../scoring/score'
import { analyze, parLabel, vulOf } from './analysis'

describe('double dummy', () => {
  it('zon döngüsü uygulamayla aynı', () => {
    for (let b = 1; b <= 32; b++) {
      const v = vulOf(b)
      expect(isVulnerable(b, 'N')).toBe(v === 1 || v === 2)
      expect(isVulnerable(b, 'E')).toBe(v === 1 || v === 3)
    }
  })
  it('Board 1 (Mesut abinin dosyası): D-B 3SA +2, optimum −460', async () => {
    const a = await analyze(1, 'N:Q83.Q872.AT7.QJ2 KT2.JT965.K.AT93 654.43.J6542.764 AJ97.AK.Q983.K85')
    expect(a.tricks.E.NT).toBe(11)
    expect(a.tricks.N.NT).toBe(2)
    expect(a.parScore).toBe(-460)
    expect(a.parContracts.map(parLabel)).toEqual(['3SA D-B +2'])
  }, 30000)
  it('optimum kontrat yazımı', () => {
    expect(parLabel('5Dx-NS-2')).toBe('5♦X K-G −2')
    expect(parLabel('4S-EW')).toBe('4♠ D-B')
  })
})

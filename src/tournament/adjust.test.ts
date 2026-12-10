import { describe, expect, it } from 'vitest'
import { cleanAdjustment, formatResult, type BoardResult } from './results'
import { computeStandings, scoreBoard } from './standings'

const r = (ns: number, nsScore: number, adj?: BoardResult['adj']): BoardResult => ({
  board: 1, round: 1, table: ns, ns, ew: ns, passed: false, nsScore, enteredAt: 0, ...(adj ? { adj } : {}),
})
const by = (list: ReturnType<typeof scoreBoard>, ns: number) => list.find(x => x.ns === ns)!

describe('hakem kararları', () => {
  it('kararsız board eskisi gibi puanlanır', () => {
    const s = scoreBoard([r(1, 420), r(2, 450), r(3, -50)])
    expect(by(s, 2).nsMP).toBe(4)
    expect(by(s, 1).nsMP).toBe(2)
    expect(by(s, 3).ewMP).toBe(4)
  })

  it('yapay skor: A+ %60, A− %40; diğerleri Neuberg ile ölçeklenir', () => {
    // 4 masa, top 6. Masa 4 yapay A+/A-
    const s = scoreBoard([r(1, 420), r(2, 450), r(3, -50), r(4, 0, { ns: 'A+', ew: 'A-' })])
    expect(by(s, 4).top).toBe(6)
    expect(by(s, 4).nsMP).toBe(3.6)
    expect(by(s, 4).ewMP).toBe(2.4)
    // masa 2 gerçek sonuçlar arasında top (4/4) → (4+1)*4/3-1 = 5.67
    expect(by(s, 2).nsMP).toBe(5.67)
    expect(by(s, 3).nsMP).toBe(0.33)
    // yapay skor karşılaştırmaya girmez: gerçek sonuçların K-G + D-B toplamı her masada top
    expect(by(s, 1).nsMP + by(s, 1).ewMP).toBeCloseTo(6, 1)
    expect(by(s, 4).nsIMP).toBe(3)
    expect(by(s, 4).ewIMP).toBe(-3)
    expect(formatResult(by(s, 4))).toBe('Yapay A+/A-')
  })

  it('bölünmüş skor: D-B kendi skoruyla puanlanır', () => {
    // masa 1: K-G +420 alır, D-B -50 gibi puanlanır
    const s = scoreBoard([r(1, 420, { ewScore: -50 }), r(2, 420), r(3, 100)])
    expect(by(s, 1).nsMP).toBe(3) // 420: 100'ü geçer (2) + 420 ile eşit (1)
    expect(by(s, 1).ewMP).toBe(4) // D-B gözüyle -50 en iyi skor
    expect(by(s, 2).ewMP).toBe(0) // D-B 2'nin 420'si, masa 1 D-B'nin -50'si ve masa 3'ün 100'ünden kötü
    expect(by(s, 1).ewIMP).toBeGreaterThan(0)
  })

  it('ceza: yüzdede top yüzdesi, IMP\'de IMP düşer', () => {
    const s = scoreBoard([r(1, 420, { nsPen: 25, ewPenImp: 3 }), r(2, 450), r(3, -50)])
    expect(by(s, 1).nsMP).toBe(1) // 2 − %25 × 4
    expect(by(s, 1).ewMP).toBe(2) // değişmez
    expect(by(s, 1).ewIMP).toBe(scoreBoard([r(1, 420), r(2, 450), r(3, -50)]).find(x => x.ns === 1)!.ewIMP - 3)
  })

  it('sıralamaya yansır', () => {
    const results = {
      '1-1': r(1, 420),
      '1-2': r(2, 0, { ns: 'A', ew: 'A' }),
    }
    const st = computeStandings(results, [1, 2], [1, 2], 'mp')
    expect(st.ns.find(x => x.pair === 2)!.percent).toBe(50)
    expect(st.ns.find(x => x.pair === 1)!.percent).toBe(50) // tek gerçek sonuç → Neuberg ile ortalama
  })

  it('cleanAdjustment boşları atar', () => {
    expect(cleanAdjustment({ ns: 'A+' })).toBeUndefined()
    expect(cleanAdjustment({ nsPen: 0, ewPen: undefined })).toBeUndefined()
    expect(cleanAdjustment({ ns: 'A+', ew: 'A', nsPen: 25 })).toEqual({ ns: 'A+', ew: 'A', nsPen: 25 })
  })
})

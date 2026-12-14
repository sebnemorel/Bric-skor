import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { hcp, parseDlm, parsePbnDeal, showCards } from './deal'

// Mesut abinin gönderdiği deneme dosyası (14 Aralık, 32 board; 33–99 makinenin dolgu elleri)
const text = readFileSync(new URL('./deneme.test.dlm', import.meta.url), 'latin1')

describe('Duplimate .dlm', () => {
  it('32 board okunur, her el 13 kart, puanlar 40', () => {
    const deals = parseDlm(text)
    expect(deals.map(d => d.board)).toEqual(Array.from({ length: 32 }, (_, i) => i + 1))
    for (const { deal } of deals) {
      const d = parsePbnDeal(deal)!
      expect(hcp(d.N) + hcp(d.E) + hcp(d.S) + hcp(d.W)).toBe(40)
    }
    expect(deals[0].deal).toBe('N:Q83.Q872.AT7.QJ2 KT2.JT965.K.AT93 654.43.J6542.764 AJ97.AK.Q983.K85')
    const b1 = parsePbnDeal(deals[0].deal)!
    expect([hcp(b1.N), hcp(b1.E), hcp(b1.S), hcp(b1.W)]).toEqual([11, 11, 1, 17])
    expect(showCards(b1.E.H)).toBe('J 10 9 6 5')
  })
  it('bozuk dosya anlaşılır hata verir', () => {
    expect(() => parseDlm('merhaba')).toThrow(/dlm/)
  })
  it('PBN başka yönden başlayabilir', () => {
    const d = parsePbnDeal('E:KT2.JT965.K.AT93 654.43.J6542.764 AJ97.AK.Q983.K85 Q83.Q872.AT7.QJ2')!
    expect(d.N.S).toBe('Q83')
    expect(d.W.H).toBe('AK')
  })
})

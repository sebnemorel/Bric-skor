import { describe, expect, it } from 'vitest'
import { fold, matchesSearch, readResultLink, resultLink } from './resultLink'

describe('sonuç linki', () => {
  const id = '11111111-2222-3333-4444-555555555555'
  it('link yazılır ve okunur', () => {
    expect(resultLink(id, 'https://x.app')).toBe(`https://x.app/?sonuc=${id}`)
    expect(readResultLink(`?sonuc=${id}`)).toBe(id)
    expect(readResultLink('?sonuc=abc')).toBeNull()
    expect(readResultLink('?kod=ABCDEF')).toBeNull()
  })
  it('arama Türkçe harfleri sadeleştirir', () => {
    expect(fold('Perşembe Çiftler İĞÜ')).toBe('persembe ciftler igu')
    const e = { name: 'Sea Life Perşembe Turnuvası', date: '10.12.2026' }
    expect(matchesSearch(e, 'persembe')).toBe(true)
    expect(matchesSearch(e, 'sea 12.2026')).toBe(true)
    expect(matchesSearch(e, 'cuma')).toBe(false)
    expect(matchesSearch(e, '  ')).toBe(true)
  })
})

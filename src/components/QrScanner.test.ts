import { describe, expect, it } from 'vitest'
import { codeFromScan } from './QrScanner'

describe('QR okuma', () => {
  it('site linkinden ya da düz koddan turnuva kodu çıkar', () => {
    expect(codeFromScan('https://bric-skor-akdeniz.vercel.app/?kod=KX4P92')).toEqual({ code: 'KX4P92', table: null })
    expect(codeFromScan('https://bric-skor-akdeniz.vercel.app/?kod=KX4P92&masa=3')).toEqual({ code: 'KX4P92', table: 3 })
    expect(codeFromScan(' kx4p92 ')).toEqual({ code: 'KX4P92', table: null })
    expect(codeFromScan('https://example.com/menu')).toBeNull()
    expect(codeFromScan('merhaba dünya')).toBeNull()
  })
})

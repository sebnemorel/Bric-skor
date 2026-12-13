import { describe, expect, it } from 'vitest'
import { addMinutes, current, formatClock, fromServer, nextChange, pause, remainingSec, resume, startBreak, startRound, urgency, type TimerState } from './timer'

const B = { phase: 'round' as const, breaks: [], lastRound: null }
const running: TimerState = { ...B, round: 2, roundMinutes: 20, endsAt: 1_000_000 + 754_000, remainingSec: null }
const paused: TimerState = { ...B, round: 2, roundMinutes: 20, endsAt: null, remainingSec: 300 }

describe('tur süresi', () => {
  it('kalan süre', () => {
    expect(remainingSec(running, 1_000_000)).toBe(754)
    expect(remainingSec(paused, 9e12)).toBe(300)
    expect(remainingSec({ ...paused, remainingSec: null }, 0)).toBe(1200) // başlamamış: tam tur
  })

  it('saat yazımı', () => {
    expect(formatClock(754)).toBe('12:34')
    expect(formatClock(5)).toBe('0:05')
    expect(formatClock(3725)).toBe('1:02:05')
    expect(formatClock(-10)).toBe('0:00')
  })

  it('renk', () => {
    expect(urgency(500)).toBe('ok')
    expect(urgency(90)).toBe('warn')
    expect(urgency(0)).toBe('over')
  })

  it('komutlar', () => {
    expect(startRound(3, 25)).toEqual({ ...B, round: 3, minutes: 25, running: true, seconds: 1500 })
    expect(pause(running, 1_000_000)).toEqual({ ...B, round: 2, minutes: 20, running: false, seconds: 754 })
    expect(resume(paused, 0)).toEqual({ ...B, round: 2, minutes: 20, running: true, seconds: 300 })
    expect(addMinutes(running, 1_000_000, 1).seconds).toBe(814)
    expect(addMinutes(paused, 0, -10).seconds).toBe(0)
  })

  it('sunucu saati farkı düzeltilir', () => {
    // sunucu telefondan 5 sn ileride: bitiş anı telefona göre 5 sn önce
    const t = fromServer({ round: 1, roundMinutes: 20, endsAt: '2026-11-27T12:00:00Z', remainingSec: null }, 5000)
    expect(t.endsAt).toBe(Date.parse('2026-11-27T12:00:00Z') - 5000)
  })

  it('süre bitince sonraki tur, planlı ara ve son tur', () => {
    const M = 60_000
    // 4 tur, 20 dk, 2. turdan sonra 10 dk ara; 1. tur 0'da başladı → 20. dk'da biter
    const t: TimerState = { round: 1, phase: 'round', breaks: [{ after: 2, minutes: 10 }], lastRound: 4, roundMinutes: 20, endsAt: 20 * M, remainingSec: null }
    expect(current(t, 10 * M).round).toBe(1)
    expect(current(t, 25 * M)).toMatchObject({ round: 2, phase: 'round', endsAt: 40 * M })
    expect(current(t, 45 * M)).toMatchObject({ round: 2, phase: 'break', endsAt: 50 * M })
    expect(current(t, 55 * M)).toMatchObject({ round: 3, phase: 'round', endsAt: 70 * M })
    expect(current(t, 80 * M)).toMatchObject({ round: 4, endsAt: 90 * M })
    // son tur bitince orada kalır
    expect(current(t, 200 * M)).toMatchObject({ round: 4, endsAt: 90 * M })
    expect(remainingSec(current(t, 200 * M), 200 * M)).toBeLessThan(0)
    expect(nextChange(t, 200 * M)).toBeNull()
    expect(nextChange(t, 41 * M)).toBe(50 * M)
    // durdurulmuşsa ilerlemez; son tur bilinmiyorsa da
    expect(current({ ...t, endsAt: null, remainingSec: 30 }, 999 * M).round).toBe(1)
    expect(current({ ...t, lastRound: null }, 999 * M).round).toBe(1)
  })

  it('hakem şimdi ara verir; ara bitince sonraki tur', () => {
    const M = 60_000
    const t: TimerState = { round: 2, phase: 'round', breaks: [], lastRound: 5, roundMinutes: 20, endsAt: 30 * M, remainingSec: null }
    const c = startBreak(t, 10 * M, 15)
    expect(c).toMatchObject({ round: 2, phase: 'break', running: true, seconds: 900 })
    const b: TimerState = { ...t, phase: 'break', endsAt: 25 * M }
    expect(current(b, 26 * M)).toMatchObject({ round: 3, phase: 'round', endsAt: 45 * M })
    // aradayken durdur → ara durur
    expect(pause(b, 20 * M)).toMatchObject({ phase: 'break', running: false, seconds: 300 })
  })
})

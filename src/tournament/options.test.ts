import { describe, expect, it } from 'vitest'
import { createMovement, pairNumbers, type Movement } from './movement'
import { buildMovement, movementOptions, relayMitchell } from './options'

/** Briç kuralları: bir çift bir boardu bir kez oynar, bir board aynı turda en fazla iki masada (relay), çiftler bir kez karşılaşır. */
function check(m: Movement, relay = false) {
  const played = new Map<string, Set<number>>()
  const met = new Set<string>()
  m.rounds.forEach(round => {
    const seen = new Set<number>()
    const boardTables = new Map<number, number>()
    for (const a of round) {
      for (const p of [`NS${a.ns}`, a.ew === null ? null : `EW${a.ew}`]) {
        if (!p) continue
        expect(seen.has(Number(p.slice(2)) * (p[0] === 'N' ? 1 : -1))).toBe(false)
        seen.add(Number(p.slice(2)) * (p[0] === 'N' ? 1 : -1))
      }
      if (a.ew === null) continue
      const key = `${a.ns}-${a.ew}`
      expect(met.has(key)).toBe(false)
      met.add(key)
      for (const b of a.boards) {
        boardTables.set(b, (boardTables.get(b) ?? 0) + 1)
        for (const p of [`NS${a.ns}`, `EW${a.ew}`]) {
          const s = played.get(p) ?? new Set()
          expect(s.has(b)).toBe(false)
          s.add(b)
          played.set(p, s)
        }
      }
    }
    for (const c of boardTables.values()) expect(c).toBeLessThanOrEqual(relay ? 2 : 1)
  })
  return { played, met }
}

describe('Relay Mitchell', () => {
  for (const pairs of [8, 7, 12, 11, 16, 20, 24, 28]) {
    it(`${pairs} çift: kurallara uyar, her K-G her D-B ile oynar`, () => {
      const data = relayMitchell(pairs, 2)
      const m = createMovement(pairs, 2, 'custom', data)
      const n = Math.ceil(pairs / 2)
      expect(m.rounds).toHaveLength(n)
      const { played, met } = check(m, true)
      const { ns, ew } = pairNumbers(m)
      expect(met.size).toBe(ns.length * ew.length)
      // tam turnuvada her K-G her board setini oynar (D-B eksikse o turda oturan K-G hariç)
      if (pairs % 2 === 0) for (const p of ns) expect(played.get(`NS${p}`)!.size).toBe(n * 2)
      // 1. ve son masa her tur aynı boardları oynar
      for (const round of m.rounds) expect(round[0].boards).toEqual(round[n - 1].boards)
    })
  }

  it('MC\'deki 4 masalık relay ile aynı', () => {
    const d = relayMitchell(8, 2)
    expect(d.rounds[0].map(a => a.b[0])).toEqual([1, 3, 7, 1])
    expect(d.rounds[1].map(a => a.b[0])).toEqual([3, 5, 1, 3])
    expect(d.rounds[1].map(a => a.ew)).toEqual([4, 1, 2, 3])
  })
})

describe('hareket listesi', () => {
  it('18 çift (9 masa): Mitchell 9 tur, Howell; sabit masa', () => {
    const ids = movementOptions(18).map(o => o.id)
    expect(ids).toEqual(['stationary', 'mitchell', 'howell'])
    expect(movementOptions(18).find(o => o.id === 'mitchell')!.maxRounds).toBe(9)
  })
  it('16 çift (8 masa): skip ve relay', () => {
    const o = movementOptions(16)
    expect(o.map(x => x.id)).toEqual(['stationary', 'mitchell', 'relay', 'howell'])
    expect(o.find(x => x.id === 'mitchell')!.maxRounds).toBe(7)
    expect(o.find(x => x.id === 'relay')!.maxRounds).toBe(8)
  })
  it('kısaltılmış Mitchell custom olarak kaydedilir, tam olan kendi adıyla', () => {
    const opt = movementOptions(18).find(o => o.id === 'mitchell')!
    expect(buildMovement(opt, 18, 3, 9, 'EW', 24).movement).toBe('mitchell')
    const short = buildMovement(opt, 18, 3, 7, 'EW', 24)
    expect(short.movement).toBe('custom')
    expect(short.m.rounds).toHaveLength(7)
    check(short.m)
  })
})

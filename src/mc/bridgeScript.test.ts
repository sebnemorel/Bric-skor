import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildBridgeScript } from './bridgeScript'

const template = readFileSync(new URL('../../public/kopru.ps1', import.meta.url), 'utf8')

describe('köprü programı', () => {
  it('bilgiler doldurulur, tırnaklar kaçırılır, yer tutucu kalmaz', () => {
    const s = buildBridgeScript({ id: 't-1', name: "Mesut'un Turnuvası", mc: { section: 2 } }, 'https://x.supabase.co', 'anon-key', template)
    expect(s).toContain("$TournamentName = 'Mesut''un Turnuvası'")
    expect(s).toContain('$Section        = 2')
    expect(s).toContain("$SupabaseUrl    = 'https://x.supabase.co'")
    expect(s).not.toMatch(/__[A-Z]+__/)
  })

  it('Bridgemate alanları belgedeki adlarla yazılır', () => {
    for (const f of ['[Section]', '[Table]', '[Round]', '[Board]', '[PairNS]', '[PairEW]', '[Declarer]', '[NS/EW]', '[Contract]', '[Result]', '[Erased]', '[Processed]'])
      expect(template).toContain(f)
  })
})

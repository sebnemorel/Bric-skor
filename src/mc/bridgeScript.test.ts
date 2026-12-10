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

describe('çift tıklanan köprü (kopru.cmd)', () => {
  it('CMD başlığı ASCII, satırlar CRLF; program işaretten sonra aynen durur', async () => {
    const { buildBridgeCmd } = await import('./bridgeScript')
    const script = buildBridgeScript({ id: 'abcd-1234-ef', name: 'Sea Life Perşembe' }, 'https://x.supabase.co', 'k', template)
    const cmd = buildBridgeCmd(script, 'abcd-1234-ef')
    expect(cmd.startsWith('@echo off\r\n')).toBe(true)
    expect(cmd).not.toMatch(/(^|[^\r])\n/)
    const head = cmd.slice(0, cmd.indexOf('exit /b'))
    expect(/^[\x20-\x7e\r\n]*$/.test(head)).toBe(true)
    expect(head).toContain('bric-kopru-abcd1234.ps1')
    const i = cmd.indexOf('###KOPRU###')
    expect(cmd.indexOf('###KOPRU###', i + 1)).toBe(-1)
    const extracted = cmd.slice(i)
    expect(extracted.split('\r\n')[0]).toBe('###KOPRU###')
    expect(extracted).toContain('param([string]$BwsPath)')
    expect(extracted.replace(/\r\n/g, '\n')).toContain(script.replace(/\r\n/g, '\n').slice(0, 2000))
  })
})

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildBridgeScript } from './bridgeScript'

const template = readFileSync(new URL('../../public/kopru.ps1', import.meta.url), 'utf8')

describe('köprü programı', () => {
  it('bilgiler doldurulur, tırnaklar kaçırılır, yer tutucu kalmaz', () => {
    const s = buildBridgeScript({ id: 't-1', name: "Mesut'un Turnuvası", mc: { section: 2 }, adminSecret: 'gizli-1' }, 'https://x.supabase.co', 'anon-key', template)
    expect(s).toContain("$HakemSecret    = 'gizli-1'")
    expect(s).toContain("$TournamentName = 'Mesut''un Turnuvası'")
    expect(s).toContain('$Section        = 2')
    expect(s).toContain("$SupabaseUrl    = 'https://x.supabase.co'")
    expect(s).not.toMatch(/__[A-Z]+__/)
  })

  it("Magic Contest sayfaları: bws adıyla eşleşme ve sayfadan okunan alanlar", () => {
    // PowerShell'deki düzenli ifadeler (aynı söz dizimi) gerçek bir MC sayfa başlığında
    const page = `<META  name=Created                    content="2026-12-13 18:15:03">
	<META  name=ContestDate                content="2026-12-13">
	<META  name=ContestName                content="Deneme4">
<FONT face='Verdana' size=6>
<B>7</B></FONT><center><table><tr><td>x</td></tr></table></center>`
    const meta = (n: string) => page.match(new RegExp('<meta\\s+name=' + n + '\\s+content="([^"]*)"', 'is'))?.[1]
    expect([meta('ContestDate'), meta('ContestName'), meta('Created')]).toEqual(['2026-12-13', 'Deneme4', '2026-12-13 18:15:03'])
    expect(page.match(/size=6>\s*<B>(\d+)<\/B>/is)?.[1]).toBe('7')
    expect(page.match(/<center>(.*?)<\/center>/is)?.[1]).toBe('<table><tr><td>x</td></tr></table>')
    const norm = (s: string) => s.toLowerCase().replace(/ı/g, 'i').replace(/[^\p{L}\p{Nd}]/gu, '')
    expect(norm('2026-12-13' + 'Deneme4')).toBe(norm('2026-12-13deneme4'))
    expect(template).toContain("td_put_mc_board")
    // uygulamadan MC'ye giden kısım aynen duruyor
    expect(template).toContain('INSERT INTO ReceivedData')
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

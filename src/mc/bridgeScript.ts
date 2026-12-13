// Köprü programını (kopru.ps1) bir turnuvanın bilgileriyle doldurur.
// Anahtar, sitede zaten herkese açık olan "publishable/anon" anahtardır; gizli değildir.
import kopruTemplate from '../../public/kopru.ps1?raw'

const ps = (s: string) => s.replace(/'/g, "''") // PowerShell tek tırnak kaçışı

export function buildBridgeScript(
  t: { id: string; name: string; mc?: { section: number }; adminSecret?: string },
  url: string,
  anonKey: string,
  template: string = kopruTemplate,
): string {
  return template
    .replace('__URL__', ps(url))
    .replace('__KEY__', ps(anonKey))
    .replace('__TID__', ps(t.id))
    .replace('__NAME__', ps(t.name))
    .replace('__SECTION__', String(t.mc?.section ?? 1))
    .replace('__SECRET__', ps(t.adminSecret ?? ''))
}

const MARKER = '###KOPRU' + '###'

/**
 * Çift tıklanarak çalışan Windows dosyası (kopru.cmd): içindeki köprü programını geçici klasöre yazar ve
 * PowerShell'de çalıştırır. Böylece hakem PowerShell açıp komut yazmak zorunda kalmaz.
 * İlk satırlar CMD komutudur (BOM'suz, ASCII); "exit /b"den sonrasını CMD hiç okumaz.
 */
export function buildBridgeCmd(script: string, tournamentId: string): string {
  const tag = tournamentId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'kopru'
  const head = [
    '@echo off',
    'chcp 65001 >nul',
    'title Bric Skor Akdeniz - Magic Contest koprusu',
    `set "BRIC_KOPRU=%TEMP%\\bric-kopru-${tag}.ps1"`,
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText('%~f0',[Text.Encoding]::UTF8); $i=$s.IndexOf('###KOPRU'+'###'); [IO.File]::WriteAllText($env:BRIC_KOPRU,$s.Substring($i),(New-Object Text.UTF8Encoding $true))"`,
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%BRIC_KOPRU%"',
    'echo.',
    'echo Kopru durdu. Pencereyi kapatmak icin bir tusa basin.',
    'pause >nul',
    'exit /b',
  ]
  return [...head, MARKER, script.replace(/^\uFEFF/, '')].join('\n').replace(/\r?\n/g, '\r\n')
}

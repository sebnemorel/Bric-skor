// Köprü programını (kopru.ps1) bir turnuvanın bilgileriyle doldurur.
// Anahtar, sitede zaten herkese açık olan "publishable/anon" anahtardır; gizli değildir.
import kopruTemplate from '../../public/kopru.ps1?raw'

const ps = (s: string) => s.replace(/'/g, "''") // PowerShell tek tırnak kaçışı

export function buildBridgeScript(
  t: { id: string; name: string; mc?: { section: number } },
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
}

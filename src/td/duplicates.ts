// Aynı oyuncunun iki çiftte olmasını bulur (lisans no ya da isimden).
import { sharedNumbers, pairNumbers, type Movement } from '../tournament/movement'
import { nameSide, pairKey, pairLabel, type PairInfo, type PairNames } from '../tournament/pairs'

/** Aynı kişi: lisans no (baştaki sıfırsız) ya da büyük harfli isim. */
export const personKeys = (no: string | undefined, name: string | undefined) => {
  const out: string[] = []
  const n = (no ?? '').replace(/^0+/, '')
  if (n) out.push(`#${n}`)
  const nm = (name ?? '').trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ')
  if (nm) out.push(`@${nm}`)
  return out
}

/** Birden fazla çiftte geçen oyuncular: isim → çift etiketleri */
export function duplicatePlayers(entries: { label: string; info: PairInfo | undefined }[]): { name: string; pairs: string[] }[] {
  const seen = new Map<string, { name: string; pairs: Set<string> }>()
  for (const { label, info } of entries) {
    if (!info) continue
    for (const [no, name] of [[info.mp1, info.player1], [info.mp2, info.player2]] as const) {
      for (const k of personKeys(no, name)) {
        const e = seen.get(k) ?? { name: name?.trim() || `Lisans ${no}`, pairs: new Set<string>() }
        e.pairs.add(label)
        seen.set(k, e)
      }
    }
  }
  const out = new Map<string, { name: string; pairs: string[] }>()
  for (const e of seen.values()) if (e.pairs.size > 1) out.set([...e.pairs].sort().join('|') + e.name, { name: e.name, pairs: [...e.pairs] })
  return [...out.values()]
}


/** Turnuvadaki bütün çiftler için tekrar eden oyuncular. */
export function tournamentDuplicates(m: Movement, names: PairNames) {
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  const { ns, ew } = pairNumbers(m)
  const all = [...ns.map(n => ['NS', n] as const), ...ew.map(n => ['EW', n] as const)]
  return duplicatePlayers(all.map(([side, n]) => ({ label: pairLabel(howell, side, n), info: names[pairKey(nameSide(howell, side), n)] })))
}

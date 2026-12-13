// "Oyuncu" modu: telefon bir çifte bağlıdır; her turda çiftin hangi masaya gideceğini, yönünü ve rakibini hesaplar.
// (Masa modunda telefon masada kalır; bkz. myTable.ts)

import { fold } from '../cloud/resultLink'
import { sharedNumbers, type Movement, type TableAssignment } from './movement'
import { roundDone } from './myTable'
import { pairKey, type PairNames, type Side } from './pairs'
import type { Results } from './results'

export interface MyPair {
  /** isim anahtarındaki yön (Howell'de hep NS) */
  side: Side
  number: number
}

export interface PairSeat {
  table: number
  /** bu turda oturduğu yön */
  dir: Side
  a: TableAssignment
  /** rakip çift numarası; null: bu tur oturuyor (bye) */
  opponent: number | null
}

/** Çiftin bu turdaki yeri; turda hiç yoksa null (oturuyor). */
export function pairSeat(m: Movement, round: number, p: MyPair): PairSeat | null {
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  for (const a of m.rounds[round - 1] ?? []) {
    if ((howell || p.side === 'NS') && a.ns === p.number) return { table: a.table, dir: 'NS', a, opponent: a.ew }
    if ((howell || p.side === 'EW') && a.ew === p.number) return { table: a.table, dir: 'EW', a, opponent: a.ns }
    if (!howell && p.side === 'EW' && a.idleEW === p.number) return { table: a.table, dir: 'EW', a, opponent: null }
  }
  return null
}

/** Çiftin şu an oynaması gereken tur: skoru eksik ilk oynadığı tur; hepsi bittiyse null. */
export function pairCurrentRound(m: Movement, results: Results, p: MyPair): number | null {
  for (let r = 1; r <= m.rounds.length; r++) {
    const s = pairSeat(m, r, p)
    if (s && s.opponent !== null && !roundDone(m, results, r, s.table)) return r
  }
  return null
}

export interface PlayerMatch {
  pair: MyPair
  /** çiftin 1. ya da 2. oyuncusu */
  idx: 1 | 2
  /** eşleşen oyuncunun adı */
  player: string
  /** çiftin iki oyuncusu */
  names: string
  /** eşinin adı */
  partner?: string
}

/** Hareketteki bütün çiftlerin isim anahtarları ("NS-1", "EW-3"…). */
function pairKeysOf(m: Movement): string[] {
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  const keys = new Set<string>()
  for (const r of m.rounds)
    for (const a of r) {
      keys.add(pairKey('NS', a.ns))
      if (a.ew !== null) keys.add(pairKey(howell ? 'NS' : 'EW', a.ew))
      if (a.idleEW) keys.add(pairKey('EW', a.idleEW))
    }
  return [...keys].sort()
}

/** Turnuvadaki bütün oyuncular, ada göre sıralı (listeden dokunarak seçmek için). */
export function allPlayers(m: Movement, names: PairNames | undefined): PlayerMatch[] {
  if (!names) return []
  const out: PlayerMatch[] = []
  for (const key of pairKeysOf(m)) {
    const info = names[key]
    if (!info) continue
    const [side, n] = key.split('-')
    const p1 = String(info.player1 ?? '').trim()
    const p2 = String(info.player2 ?? '').trim()
    const both = [p1, p2].filter(Boolean).join(' – ')
    const pair = { side: side as Side, number: Number(n) }
    if (p1) out.push({ pair, idx: 1, player: p1, names: both, partner: p2 || undefined })
    if (p2) out.push({ pair, idx: 2, player: p2, names: both, partner: p1 || undefined })
  }
  return out.sort((a, b) => a.player.localeCompare(b.player, 'tr'))
}

const noZeros = (s: unknown) => String(s ?? '').replace(/\D/g, '').replace(/^0+/, '')

/**
 * Oyuncuyu turnuvanın çift listesinde arar: lisans numarası (tam eşleşme, baştaki sıfırlar önemsiz)
 * ya da adının bir parçası (en az 3 harf, Türkçe harf farkı önemsiz).
 */
export function findPlayers(m: Movement, names: PairNames | undefined, query: string): PlayerMatch[] {
  const q = query.trim()
  if (!names || q.length === 0) return []
  const digits = /^\d+$/.test(q)
  if (!digits && fold(q).replace(/\s+/g, ' ').length < 3) return []
  const out: PlayerMatch[] = []
  for (const key of pairKeysOf(m)) {
    const info = names[key]
    if (!info) continue
    const [side, n] = key.split('-')
    const both = [info.player1, info.player2].map(x => String(x ?? '').trim()).filter(Boolean).join(' – ')
    const players: [string | undefined, string, 1 | 2][] = [
      [info.mp1, info.player1, 1],
      [info.mp2, info.player2, 2],
    ]
    for (const [no, name, idx] of players) {
      const hit = digits ? Boolean(no) && noZeros(no) === noZeros(q) : fold(String(name ?? '')).includes(fold(q).replace(/\s+/g, ' '))
      if (hit) {
        const other = String((name === info.player1 ? info.player2 : info.player1) ?? '').trim()
        out.push({ pair: { side: side as Side, number: Number(n) }, idx, player: String(name ?? '').trim() || `Lisans ${no}`, names: both, partner: other || undefined })
        break
      }
    }
  }
  return out
}

/** Turnuvada en az bir çiftin ismi girilmiş mi? (Oyuncu girişi ancak o zaman mümkün.) */
export const hasAnyNames = (names: PairNames | undefined) =>
  Object.values(names ?? {}).some(p => Boolean(p?.player1?.trim() || p?.player2?.trim() || p?.mp1 || p?.mp2))

/** Sunucudaki oyuncu yeri: "NS-3-1". */
export const slotOf = (p: MyPair, idx: 1 | 2) => `${p.side}-${p.number}-${idx}`

export function parseSlot(slot: string): { pair: MyPair; idx: 1 | 2 } | null {
  const m = /^(NS|EW)-(\d{1,3})-([12])$/.exec(slot)
  return m ? { pair: { side: m[1] as Side, number: Number(m[2]) }, idx: Number(m[3]) as 1 | 2 } : null
}

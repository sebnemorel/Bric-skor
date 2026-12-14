// Double dummy analiz: yapılabilecek kontratlar tablosu ve optimum (par) skor.
// DDS (Bo Haglund / Soren Hein) webassembly'ye derlenmiş hali: bridge-dds (Apache-2.0). Sadece Analiz açılınca yüklenir.
import type { Seat } from '../scoring/score'

export type Strain = 'S' | 'H' | 'D' | 'C' | 'NT'
export const STRAINS: Strain[] = ['S', 'H', 'D', 'C', 'NT']
export const SEATS: Seat[] = ['N', 'S', 'E', 'W']

export interface Analysis {
  /** tricks[seat][strain]: o yön deklaran olursa o renkte kaç levée alır */
  tricks: Record<Seat, Record<Strain, number>>
  /** optimum skor, K-G açısından */
  parScore: number
  /** "3N-EW+2" gibi (DDS biçimi) */
  parContracts: string[]
}

type DdsApi = {
  CalcDDTablePBN(d: { cards: string }): { resTable: number[][] }
  DealerPar(r: { resTable: number[][] }, dealer: number, vulnerable: number): { score: number; contracts: string[] }
}
let dds: Promise<DdsApi> | null = null
async function loadDdsApi(): Promise<DdsApi> {
  if (!dds) {
    dds = import('bridge-dds').then(async lib => new lib.Dds(await lib.loadDds()) as unknown as DdsApi)
    dds.catch(() => (dds = null))
  }
  return dds
}

const cache = new Map<string, Analysis>()

/** Zon: DDS sırası 0 hiçbiri, 1 herkes, 2 K-G, 3 D-B (standart 16 board döngüsü). */
export function vulOf(board: number): 0 | 1 | 2 | 3 {
  const v = [0, 2, 3, 1, 2, 3, 1, 0, 3, 1, 0, 2, 1, 0, 2, 3][(board - 1) % 16]
  return v as 0 | 1 | 2 | 3
}

export async function analyze(board: number, pbn: string): Promise<Analysis> {
  const key = `${board}|${pbn}`
  const hit = cache.get(key)
  if (hit) return hit
  const api = await loadDdsApi()
  const r = api.CalcDDTablePBN({ cards: pbn })
  // resTable[renk][yön]: renk ♠♥♦♣SA, yön K D G B
  const DIRS: Seat[] = ['N', 'E', 'S', 'W']
  const tricks = Object.fromEntries(DIRS.map((s, h) => [s, Object.fromEntries(STRAINS.map((x, i) => [x, r.resTable[i][h]]))])) as Analysis['tricks']
  const par = api.DealerPar(r, (board - 1) % 4, vulOf(board))
  const out: Analysis = { tricks, parScore: par.score, parContracts: par.contracts }
  cache.set(key, out)
  return out
}

/** "3N-EW+2" → "3SA D-B +2", "5Dx-NS-2" → "5♦X K-G −2" */
export function parLabel(c: string): string {
  const m = c.match(/^(\d)([SHDCN])(x{0,2})-(NS|EW|N|S|E|W)([+-]\d+)?$/i)
  if (!m) return c
  const sym: Record<string, string> = { S: '♠', H: '♥', D: '♦', C: '♣', N: 'SA' }
  const side: Record<string, string> = { NS: 'K-G', EW: 'D-B', N: 'Kuzey', S: 'Güney', E: 'Doğu', W: 'Batı' }
  const over = m[5] ? ` ${m[5].replace('-', '−')}` : ''
  return `${m[1]}${sym[m[2].toUpperCase()]}${m[3].toUpperCase()} ${side[m[4].toUpperCase()]}${over}`
}

// ——— Oyna: her yasal kart için double dummy levée sayısı ———
type DdsPlayApi = {
  SolveBoardPBN(
    d: { trump: number; first: number; currentTrickSuit: number[]; currentTrickRank: number[]; remainCards: string },
    target: number,
    solutions: number,
    mode: number,
  ): { cards: number; suit: number[]; rank: number[]; equals: number[]; score: number[] }
}
const RANK_CH = '..23456789TJQKA'
const SUIT_IX = ['S', 'H', 'D', 'C']
const solveCache = new Map<string, Map<string, number>>()

/**
 * Sıradaki oyuncunun her yasal kartı için: o kart oynanırsa sıradaki oyuncunun tarafı kalan levéelerden
 * (oynanmakta olan dahil) en iyi oyunla kaçını alır. remainCards: elde kalanlar (masadaki levée kartları hariç).
 */
export async function solvePlay(remainCards: string, strain: Strain, first: Seat, current: string[]): Promise<Map<string, number>> {
  const key = `${remainCards}|${strain}|${first}|${current.join(',')}`
  const hit = solveCache.get(key)
  if (hit) return hit
  const api = (await loadDdsApi()) as unknown as DdsPlayApi
  const pad = (a: number[]) => [...a, 0, 0, 0].slice(0, 3)
  const r = api.SolveBoardPBN(
    {
      trump: STRAINS.indexOf(strain),
      first: ['N', 'E', 'S', 'W'].indexOf(first),
      currentTrickSuit: pad(current.map(c => SUIT_IX.indexOf(c[0]))),
      currentTrickRank: pad(current.map(c => RANK_CH.indexOf(c[1]))),
      remainCards,
    },
    -1,
    3,
    1,
  )
  const out = new Map<string, number>()
  for (let i = 0; i < r.cards; i++) {
    const s = SUIT_IX[r.suit[i]]
    out.set(`${s}${RANK_CH[r.rank[i]]}`, r.score[i])
    // aynı değerdeki küçük kartlar (equals: bit r = rank r)
    for (let k = 2; k <= 14; k++) if (r.equals[i] & (1 << k)) out.set(`${s}${RANK_CH[k]}`, r.score[i])
  }
  solveCache.set(key, out)
  return out
}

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

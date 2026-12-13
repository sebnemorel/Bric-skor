// Çıktılar için hesaplar: masa yön kartları, çift skor kartları, kısa sözleşme yazımı.
import { boardInfo, type Seat } from '../scoring/score'
import { sharedNumbers, type Movement, type TableAssignment } from '../tournament/movement'
import type { BoardResult, Results } from '../tournament/results'
import { isArtificial, resultKey } from '../tournament/results'
import type { ScoredResult, ScoringMode } from '../tournament/standings'

export const SEAT_TR: Record<Seat, string> = { N: 'K', E: 'D', S: 'G', W: 'B' }
const STRAIN = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'SA' } as const
const VUL_TR = { None: 'Kimse', NS: 'K-G', EW: 'D-B', All: 'Herkes' } as const

/** "4♠X" */
export function contractText(r: BoardResult): string {
  if (isArtificial(r)) return `Yapay ${r.adj?.ns}/${r.adj?.ew}`
  if (r.passed || !r.contract) return 'Pas'
  return `${r.contract.level}${STRAIN[r.contract.strain]}${r.contract.doubling}`
}

/** "=", "+1", "−2" */
export function tricksText(r: BoardResult): string {
  if (r.passed || !r.contract || r.tricks === undefined) return ''
  const d = r.tricks - (r.contract.level + 6)
  return d === 0 ? '=' : d > 0 ? `+${d}` : `−${-d}`
}

/** "Dağıtan K · Zon: K-G" */
export function boardMetaText(board: number): string {
  const { dealer, vulnerability } = boardInfo(board)
  return `Dağıtan ${SEAT_TR[dealer]} · Zon: ${VUL_TR[vulnerability]}`
}

export function boardRange(boards: number[]): string {
  if (boards.length === 0) return ''
  const sorted = [...boards].sort((a, b) => a - b)
  const consecutive = sorted.every((b, i) => i === 0 || b === sorted[i - 1] + 1)
  return consecutive && sorted.length > 1 ? `${sorted[0]}–${sorted[sorted.length - 1]}` : sorted.join(', ')
}

export interface GuideRow {
  round: number
  ns: number
  ew: number | null
  boards: number[]
  /** Tur bitince: D-B çifti hangi masaya gider (null: oturur / son tur) */
  ewNext: number | null
  /** K-G çifti hangi masaya gider (Howell'de değişebilir; Mitchell'de hep aynı masa) */
  nsNext: number | null
  /** Boardlar hangi masaya gider (null: son tur ya da paylaşılan/aynı masa) */
  boardsNext: number | null
  /** K-G çifti yok: gelen D-B çifti oturur */
  idleEW?: number
}

const tableOf = (round: TableAssignment[] | undefined, pair: number, side: 'ns' | 'ew' | 'any') =>
  round?.find(a => (side !== 'ew' && a.ns === pair) || (side !== 'ns' && a.ew === pair))

/** Bir masanın bütün turları: kim oturur, hangi boardlar, tur sonunda kim nereye gider. */
export function guideCard(m: Movement, table: number): GuideRow[] {
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  return m.rounds.map((round, i) => {
    const a = round[table - 1]
    const next = m.rounds[i + 1]
    const side = howell ? 'any' : 'ew'
    const ewPair = a.ew ?? a.idleEW ?? null
    const ewNext = ewPair !== null && next ? (tableOf(next, ewPair, side)?.table ?? next.find(o => o.idleEW === ewPair)?.table ?? null) : null
    const nsNext = next ? (tableOf(next, a.ns, howell ? 'any' : 'ns')?.table ?? null) : null
    const nextBoards = next?.filter(o => o.boards.length > 0 && a.boards.length > 0 && o.boards[0] === a.boards[0])
    const boardsNext = next && nextBoards && nextBoards.length === 1 ? nextBoards[0].table : null
    return { round: i + 1, ns: a.ns, ew: a.ew, boards: a.boards, ewNext, nsNext, boardsNext, idleEW: a.idleEW }
  })
}

export interface CardRow {
  round: number
  table: number
  side: 'NS' | 'EW'
  opponent: number | null
  board: number
  result?: ScoredResult
  /** bu çiftin bu boarddaki puanı: MP (top üzerinden) ya da IMP */
  score?: number
  points?: string
}

/** Bir çiftin kişisel skor kartı: oynadığı her board ve aldığı puan. */
export function pairCard(
  m: Movement,
  pair: number,
  side: 'NS' | 'EW',
  scored: Map<number, ScoredResult[]>,
  results: Results,
  mode: ScoringMode,
): CardRow[] {
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  const rows: CardRow[] = []
  m.rounds.forEach((round, i) => {
    const a = round.find(o => (howell ? o.ns === pair || o.ew === pair : side === 'NS' ? o.ns === pair : o.ew === pair))
    if (!a) return
    const mySide: 'NS' | 'EW' = a.ns === pair && (howell || side === 'NS') ? 'NS' : 'EW'
    const opponent = mySide === 'NS' ? a.ew : a.ns
    for (const board of a.boards) {
      const raw = a.ew === null ? undefined : results[resultKey(board, a.ns)]
      const r = raw ? scored.get(board)?.find(s => s.ns === raw.ns) : undefined
      let points: string | undefined
      let score: number | undefined
      if (r) {
        if (!isArtificial(r)) score = mySide === 'NS' ? r.nsScore : -(r.adj?.ewScore ?? r.nsScore)
        if (r.top === 0) points = '–'
        else if (mode === 'imp') {
          const imp = mySide === 'NS' ? r.nsIMP : r.ewIMP
          points = imp > 0 ? `+${imp}` : `${imp}`
        } else points = `${mySide === 'NS' ? r.nsMP : r.ewMP}/${r.top}`
      }
      rows.push({ round: i + 1, table: a.table, side: mySide, opponent, board, result: r, score, points })
    }
  })
  return rows
}

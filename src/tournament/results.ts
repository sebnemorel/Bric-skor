// Masa sonuçları: bir boardun bir masada nasıl oynandığı.
import { scoreForNS, type Contract, type Seat } from '../scoring/score'
import type { TableAssignment } from './movement'

/** Skor girişi formunun değeri (hem hesaplayıcıda hem turnuvada kullanılır). */
export interface ContractEntry {
  passed: boolean // dört pas
  contract: Contract
  declarer: Seat
  result: number // gerekenden fark: +1, 0, -2 ...
  /** İlk atak kartı, Bridgemate biçiminde: renk + kart, ör. "SA", "H10", "C2" */
  lead?: string
}

export interface BoardResult {
  board: number
  round: number
  table: number
  ns: number
  ew: number
  passed: boolean
  contract?: Contract
  declarer?: Seat
  tricks?: number
  nsScore: number // K-G açısından skor (D-B için tersi)
  enteredAt: number
  /** Eski kayıtlar: yeşil/kırmızı elle seçildiği dönemden. Artık board numarasından gelir. */
  vul?: boolean
  /** Rakip onayladı: artık sadece hakem/yönetici değiştirebilir. */
  confirmed?: boolean
  /** Hakem kararı: yapay skor, bölünmüş skor, ceza. */
  adj?: Adjustment
  /** İlk atak kartı ("SA", "H10" …) */
  lead?: string
}

/** Yapay skor: ortalama artı (%60), ortalama (%50), ortalama eksi (%40). IMP'de +3 / 0 / −3. */
export type Artificial = 'A+' | 'A' | 'A-'
export const ARTIFICIAL: Record<Artificial, { label: string; pct: number; imp: number }> = {
  'A+': { label: 'Ortalama artı (%60)', pct: 60, imp: 3 },
  A: { label: 'Ortalama (%50)', pct: 50, imp: 0 },
  'A-': { label: 'Ortalama eksi (%40)', pct: 40, imp: -3 },
}

export interface Adjustment {
  /** Yapay skor (board oynanamadı / normal sonuç alınamadı). İkisi birlikte verilir. */
  ns?: Artificial
  ew?: Artificial
  /** Bölünmüş skor: D-B bu K-G skoru yerine bununla puanlanır (K-G açısından). */
  ewScore?: number
  /** Ceza: yüzde puanlamada board top'unun yüzdesi olarak düşülür. */
  nsPen?: number
  ewPen?: number
  /** Ceza: IMP puanlamada düşülen IMP. */
  nsPenImp?: number
  ewPenImp?: number
}

export const isArtificial = (r: BoardResult) => Boolean(r.adj?.ns && r.adj?.ew)

/** Boş alanları atar; hiçbir karar yoksa undefined. */
export function cleanAdjustment(a: Adjustment | undefined): Adjustment | undefined {
  if (!a) return undefined
  const out: Adjustment = {}
  if (a.ns && a.ew) {
    out.ns = a.ns
    out.ew = a.ew
  }
  if (typeof a.ewScore === 'number' && Number.isFinite(a.ewScore)) out.ewScore = a.ewScore
  for (const k of ['nsPen', 'ewPen', 'nsPenImp', 'ewPenImp'] as const) {
    const v = a[k]
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}

/** Hakem kararıyla yapay skor: kontrat yok, K-G skoru 0. */
export function makeArtificial(a: TableAssignment, round: number, board: number, adj: Adjustment, now = Date.now()): BoardResult {
  if (a.ew === null) throw new Error('Bu masada karşı çift yok')
  return { board, round, table: a.table, ns: a.ns, ew: a.ew, enteredAt: now, passed: false, nsScore: 0, confirmed: true, adj }
}

/** Kararın kısa yazımı: "Yapay A+/A-", "bölünmüş", "ceza K-G %25" */
export function formatAdjustment(r: BoardResult): string {
  const a = r.adj
  if (!a) return ''
  const parts: string[] = []
  if (a.ewScore !== undefined) parts.push(`bölünmüş: D-B ${a.ewScore > 0 ? '+' : ''}${a.ewScore}`)
  if (a.nsPen) parts.push(`ceza K-G %${a.nsPen}`)
  if (a.ewPen) parts.push(`ceza D-B %${a.ewPen}`)
  if (a.nsPenImp) parts.push(`ceza K-G ${a.nsPenImp} IMP`)
  if (a.ewPenImp) parts.push(`ceza D-B ${a.ewPenImp} IMP`)
  return parts.join(' · ')
}

export type Results = Record<string, BoardResult>

export const DEFAULT_ENTRY: ContractEntry = {
  passed: false,
  contract: { level: 4, strain: 'S', doubling: '' },
  declarer: 'S',
  result: 0,
}

/** Bir board her K-G çifti tarafından en fazla bir kez oynanır; anahtar buna göre. */
export const resultKey = (board: number, ns: number) => `${board}-${ns}`

/** Formdaki girişin K-G skoru. Yeşil/kırmızı board numarasından gelir. */
export function entryScore(board: number, entry: ContractEntry): number {
  if (entry.passed) return 0
  const tricks = entry.contract.level + 6 + entry.result
  return scoreForNS(board, entry.declarer, entry.contract, tricks)
}

export function makeResult(
  a: TableAssignment,
  round: number,
  board: number,
  entry: ContractEntry,
  now = Date.now(),
): BoardResult {
  if (a.ew === null) throw new Error('Bu masada karşı çift yok')
  if (!a.boards.includes(board)) throw new Error(`Board ${board} bu masada oynanmıyor`)

  const base: BoardResult = { board, round, table: a.table, ns: a.ns, ew: a.ew, enteredAt: now, passed: true, nsScore: 0, confirmed: true }
  if (entry.passed) return base
  const r: BoardResult = {
    ...base,
    passed: false,
    contract: entry.contract,
    declarer: entry.declarer,
    tricks: entry.contract.level + 6 + entry.result,
    nsScore: entryScore(board, entry),
  }
  if (entry.lead && isLead(entry.lead)) r.lead = entry.lead
  return r
}

/** Kayıtlı bir sonucu tekrar forma çevirir (düzeltme için). */
export function resultToEntry(r: BoardResult): ContractEntry {
  if (r.passed || !r.contract || !r.declarer || r.tricks === undefined) {
    return { ...DEFAULT_ENTRY, passed: true }
  }
  return {
    passed: false,
    contract: r.contract,
    declarer: r.declarer,
    result: r.tricks - (r.contract.level + 6),
    ...(r.lead ? { lead: r.lead } : {}),
  }
}

// ---------------- İlk atak ----------------
export const LEAD_SUITS = [
  { value: 'S', symbol: '♠', name: 'Pik', red: false },
  { value: 'H', symbol: '♥', name: 'Kupa', red: true },
  { value: 'D', symbol: '♦', name: 'Karo', red: true },
  { value: 'C', symbol: '♣', name: 'Trefl', red: false },
] as const
export const LEAD_RANKS = ['A', 'K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2'] as const
export const isLead = (s: string) => /^[SHDC](A|K|Q|J|10|[2-9])$/.test(s)
/** "SA" → "♠A" */
export function leadLabel(lead: string | undefined): string {
  if (!lead || !isLead(lead)) return ''
  return `${LEAD_SUITS.find(s => s.value === lead[0])!.symbol}${lead.slice(1)}`
}
/** İlk atağı deklaranın solundaki oyuncu yapar. */
export const LEADER: Record<Seat, Seat> = { N: 'E', E: 'S', S: 'W', W: 'N' }

/** Masada kaç board girildi? */
export function tableProgress(a: TableAssignment, results: Results) {
  const done = a.boards.filter(b => results[resultKey(b, a.ns)]).length
  return { done, total: a.ew === null ? 0 : a.boards.length }
}

const STRAIN_SYMBOL = { C: '♣', D: '♦', H: '♥', S: '♠', NT: 'NT' } as const

/** Bu board hangi masalarda oynandı? (tur, masa) — "diğer masalar" ve yönetici düzeltmesi için. */
export function boardSlots(m: { rounds: TableAssignment[][] }, board: number) {
  const slots: { round: number; a: TableAssignment }[] = []
  m.rounds.forEach((tables, i) => {
    for (const a of tables) if (a.ew !== null && a.boards.includes(board)) slots.push({ round: i + 1, a })
  })
  return slots
}

/** "4♠X Güney +1" gibi kısa yazım. */
export function formatResult(r: BoardResult): string {
  if (isArtificial(r)) return `Yapay ${r.adj?.ns}/${r.adj?.ew}`
  if (r.passed || !r.contract || !r.declarer || r.tricks === undefined) return 'Pas'
  const diff = r.tricks - (r.contract.level + 6)
  const res = diff === 0 ? '=' : diff > 0 ? `+${diff}` : `${diff}`
  return `${r.contract.level}${STRAIN_SYMBOL[r.contract.strain]}${r.contract.doubling} ${r.declarer} ${res}`
}

/** Sonuç ve ilk atak: "4♥X D = · ♠A" */
export const formatWithLead = (r: BoardResult) => (r.lead && !r.passed && !isArtificial(r) ? `${formatResult(r)} · ${leadLabel(r.lead)}` : formatResult(r))

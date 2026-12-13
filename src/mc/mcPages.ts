// Magic Contest "Current standing" board sayfaları (Outbox\magiccontest-N.htm).
// Köprü her sayfanın sonuç tablosunu (<center>…</center>) sunucuya gönderir; burada okunur.
// MC'den kurulan turnuvada sıralama bu sayfalardaki MC puanlarından hesaplanır (resmî olan MC).
import type { Movement } from '../tournament/movement'
import { isHowell, pairNumbers, sharedNumbers } from '../tournament/movement'
import { rankList, type Standing, type StandingsResult } from '../tournament/standings'
import { boardSlots, makeResult, type BoardResult } from '../tournament/results'
import type { Contract, Seat, Strain } from '../scoring/score'

export interface McRow {
  ns: number
  ew: number
  /** gösterim: "2♠XX", "3SA", "Pas" */
  contract: string
  declarer: string
  result: string
  /** K-G açısından skor */
  score: number
  mpNs: number
  mpEw: number
}

/** Sunucuda saklanan bir board sayfası (köprünün gönderdiği). */
export interface McBoardPage {
  board: number
  date: string
  name: string
  created: string
  scoring: string
  html: string
  /** sunucuya geldiği an */
  receivedAt?: string
}

const SUIT: Record<string, string> = { clubs: '♣', diamonds: '♦', hearts: '♥', spades: '♠' }

const num = (s: string) => {
  const n = Number(s.replace(',', '.').trim())
  return Number.isFinite(n) ? n : NaN
}

const text = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

function contractOf(cell: string): string {
  const t = text(cell)
  if (/^pas/i.test(t)) return 'Pas'
  const level = t.match(/[1-7]/)?.[0] ?? ''
  const suit = cell.match(/(clubs|diamonds|hearts|spades)/i)?.[1]?.toLowerCase()
  const strain = suit ? SUIT[suit] : /N\s*T|SA/i.test(t) ? 'SA' : ''
  const dbl = /xx\s*$/i.test(t) ? 'XX' : /x\s*$/i.test(t) ? 'X' : ''
  return `${level}${strain}${dbl}`
}

/** Bir board sayfasının sonuç tablosunu okur (başlık satırı atlanır). */
export function parseMcTable(html: string): McRow[] {
  const rows: McRow[] = []
  for (const tr of html.match(/<tr[\s>][\s\S]*?<\/tr>/gi) ?? []) {
    const cells = (tr.match(/<td[\s>][\s\S]*?<\/td>/gi) ?? []) as string[]
    if (cells.length < 8) continue
    const c = (i: number) => cells[i] ?? ''
    const ns = num(text(c(0)))
    const ew = num(text(c(1)))
    const score = num(text(c(5)))
    const mpNs = num(text(c(6)))
    const mpEw = num(text(c(7)))
    if (![ns, ew, score, mpNs, mpEw].every(Number.isFinite)) continue
    rows.push({ ns, ew, contract: contractOf(c(2)), declarer: text(c(3)), result: text(c(4)), score, mpNs, mpEw })
  }
  return rows
}

/** MC sayfaları matchpoint ile mi puanlanmış? (IMP'de sayfalardaki sayılar MP değildir) */
export const isMcMatchpoints = (pages: McBoardPage[]) => pages.length > 0 && pages.every(p => /matchpoint/i.test(p.scoring))

/**
 * MC'nin board puanlarından sıralama. Numaraları tekil hareketlerde (Howell, yön değiştiren Mitchell)
 * bir çiftin iki yöndeki puanları toplanır; normal Mitchell'de K-G ve D-B ayrı.
 */
export function mcStandings(m: Movement, pages: McBoardPage[]): Pick<StandingsResult, 'ns' | 'ew'> {
  const { ns, ew } = pairNumbers(m)
  const shared = sharedNumbers(m)
  const rows = pages.flatMap(p => parseMcTable(p.html))
  const total = (pair: number, side: 'ns' | 'ew'): Omit<Standing, 'place'> => {
    let mp = 0
    let top = 0
    let boards = 0
    for (const r of rows) {
      const top1 = r.mpNs + r.mpEw
      if (top1 === 0) continue // tek masada oynanmış board
      const asNs = r.ns === pair && (shared || side === 'ns')
      const asEw = r.ew === pair && (shared || side === 'ew')
      if (!asNs && !asEw) continue
      mp += asNs ? r.mpNs : r.mpEw
      top += top1
      boards++
    }
    mp = Math.round(mp * 100) / 100
    return { pair, mp, top, imps: 0, boards, percent: top === 0 ? 0 : Math.round((mp / top) * 10000) / 100 }
  }
  if (isHowell(m)) return { ns: rankList(ns.map(p => total(p, 'ns')), 'mp'), ew: [] }
  return { ns: rankList(ns.map(p => total(p, 'ns')), 'mp'), ew: rankList(ew.map(p => total(p, 'ew')), 'mp') }
}

/** Uygulamadaki skordan farklı olan MC sonuçları (hakem MC'de düzeltmiş olabilir). */
export function mcDifferences(
  pages: McBoardPage[],
  /** undefined: karşılaştırma (ör. hakem kararı) */
  appScore: (board: number, ns: number) => number | null | undefined,
): { board: number; ns: number; ew: number; mc: McRow; app: number | null }[] {
  const out: { board: number; ns: number; ew: number; mc: McRow; app: number | null }[] = []
  for (const p of pages)
    for (const r of parseMcTable(p.html)) {
      const app = appScore(p.board, r.ns)
      if (app !== undefined && app !== r.score) out.push({ board: p.board, ns: r.ns, ew: r.ew, mc: r, app })
    }
  return out.sort((a, b) => a.board - b.board || a.ns - b.ns)
}

const STRAIN_OF: Record<string, Strain> = { '♣': 'C', '♦': 'D', '♥': 'H', '♠': 'S', SA: 'NT' }

/**
 * MC satırını uygulamanın skoruna çevirir. Hareketteki masa/tur bulunamazsa ya da uygulamanın hesapladığı
 * skor MC'ninkiyle aynı çıkmazsa (okunamayan bir satır) null: o skor otomatik yazılmaz, sadece "farklı" gösterilir.
 */
export function mcRowToResult(m: Pick<Movement, 'rounds'>, board: number, row: McRow, now = Date.now()): BoardResult | null {
  const slot = boardSlots(m, board).find(s => s.a.ns === row.ns && s.a.ew === row.ew)
  if (!slot) return null
  try {
    if (row.contract === 'Pas') {
      const r = makeResult(slot.a, slot.round, board, { passed: true, contract: { level: 1, strain: 'C', doubling: '' }, declarer: 'N', result: 0 }, now)
      return r.nsScore === row.score ? r : null
    }
    const k = row.contract.match(/^([1-7])(♣|♦|♥|♠|SA)(XX|X)?$/)
    const seat = row.declarer.trim().toUpperCase()
    const res = row.result.trim()
    if (!k || !['N', 'E', 'S', 'W'].includes(seat)) return null
    const diff = res === '=' || res === '' ? 0 : Number(res)
    if (!Number.isInteger(diff)) return null
    const contract: Contract = { level: Number(k[1]) as Contract['level'], strain: STRAIN_OF[k[2]], doubling: (k[3] ?? '') as Contract['doubling'] }
    const r = makeResult(slot.a, slot.round, board, { passed: false, contract, declarer: seat as Seat, result: diff }, now)
    return r.nsScore === row.score ? r : null
  } catch {
    return null
  }
}

// Bulut senkronizasyonunun saf (test edilebilir) kısmı:
// veritabanı satırı <-> uygulama sonucu dönüşümü ve bekleyen değişikliklerin birleştirilmesi.

import type { Contract, Seat } from '../scoring/score'
import { cleanPair, pairKey, type Category, type PairInfo, type PairNames, type Side } from '../tournament/pairs'
import { cleanAdjustment, resultKey, type Adjustment, type BoardResult, type Results } from '../tournament/results'

/** Veritabanındaki `results` tablosunun bir satırı. */
export interface ResultRow {
  tournament_id: string
  board: number
  ns: number
  ew: number
  round: number
  table_no: number
  passed: boolean
  contract: Contract | null
  declarer: Seat | null
  tricks: number | null
  ns_score: number
  entered_at: string
  device_id: string | null
  vul?: boolean | null
  confirmed?: boolean
  /** Hakem kararı. Sütun 15_hakem_karari.sql ile eklenir; karar yoksa hiç gönderilmez. */
  adj?: Adjustment | null
  /** İlk atak. Sütun 23_ilk_atak.sql ile eklenir; yoksa hiç gönderilmez. */
  lead?: string | null
}

/**
 * İnternet yokken ya da gönderilemeyen değişiklikler.
 * anahtar → sonuç (eklenecek/güncellenecek) ya da null (silinecek)
 */
export type Pending = Record<string, BoardResult | null>

export function toRow(tournamentId: string, r: BoardResult, deviceId: string): ResultRow {
  return {
    tournament_id: tournamentId,
    board: r.board,
    ns: r.ns,
    ew: r.ew,
    round: r.round,
    table_no: r.table,
    passed: r.passed,
    contract: r.contract ?? null,
    declarer: r.declarer ?? null,
    tricks: r.tricks ?? null,
    ns_score: r.nsScore,
    entered_at: new Date(r.enteredAt).toISOString(),
    device_id: deviceId,
    vul: r.vul ?? null,
    confirmed: r.confirmed ?? false,
    ...(r.adj ? { adj: r.adj } : {}),
    ...(r.lead ? { lead: r.lead } : {}),
  }
}

export function fromRow(row: ResultRow): BoardResult {
  const r: BoardResult = {
    board: row.board,
    round: row.round,
    table: row.table_no,
    ns: row.ns,
    ew: row.ew,
    passed: row.passed,
    nsScore: row.ns_score,
    enteredAt: Date.parse(row.entered_at),
  }
  if (row.confirmed) r.confirmed = true
  const adj = cleanAdjustment(row.adj ?? undefined)
  if (adj) r.adj = adj
  if (typeof row.vul === 'boolean') r.vul = row.vul
  if (!row.passed && row.contract && row.declarer && row.tricks !== null) {
    r.contract = row.contract
    r.declarer = row.declarer
    r.tricks = row.tricks
    if (row.lead) r.lead = row.lead
  }
  return r
}

/** Sunucudaki sonuçların üzerine henüz gönderilmemiş yerel değişiklikleri uygular. */
export function mergeResults(server: Results, pending: Pending): Results {
  const merged: Results = { ...server }
  for (const [key, value] of Object.entries(pending)) {
    if (value === null) delete merged[key]
    else merged[key] = value
  }
  return merged
}

/** Canlı gelen tek bir değişikliği uygular. Bekleyen yerel değişiklik varsa o önceliklidir. */
export function applyRemoteChange(
  results: Results,
  pending: Pending,
  change: { type: 'upsert'; row: ResultRow } | { type: 'delete'; board: number; ns: number },
): Results {
  const key = change.type === 'upsert' ? resultKey(change.row.board, change.row.ns) : resultKey(change.board, change.ns)
  if (key in pending) return results // yereldeki gönderilmemiş değişiklik kazanır
  const next = { ...results }
  if (change.type === 'upsert') next[key] = fromRow(change.row)
  else delete next[key]
  return next
}

/** Turnuva kodu: 6 karakter, karışabilecek harfler (0/O, 1/I) yok. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

export function isValidCode(code: string): boolean {
  return /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(code)
}

/**
 * Masa kodu: turnuva kodu + masa numarası ("ABCDEF-3" ya da "ABCDEF3"). İlk 6 karakter turnuva kodu,
 * kalan rakamlar masa numarası. Sadece turnuva kodu da geçerlidir (masa sonra seçilir).
 */
export function parseJoinCode(input: string): { code: string; table: number | null } | null {
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const code = clean.slice(0, 6)
  const rest = clean.slice(6)
  if (!isValidCode(code)) return null
  if (rest === '') return { code, table: null }
  if (!/^[0-9]{1,2}$/.test(rest) || Number(rest) < 1) return null
  return { code, table: Number(rest) }
}

export const tableCode = (code: string, table: number) => `${code}-${table}`

// ---------------- Çift isimleri ----------------

/** Veritabanındaki `pairs` tablosunun bir satırı. */
export interface PairRow {
  tournament_id: string
  side: Side
  number: number
  player1: string
  player2: string
  category: Category | null // eski sürümler için: ilk kategori
  categories?: Category[] | null
  mp1?: string | null
  mp2?: string | null
}

export function pairToRow(tournamentId: string, key: string, p: PairInfo): PairRow {
  const [side, num] = key.split('-')
  const c = cleanPair(p)
  const row: PairRow = {
    tournament_id: tournamentId,
    side: side as Side,
    number: Number(num),
    player1: c.player1,
    player2: c.player2,
    category: c.categories?.[0] ?? null,
  }
  // kategoriler ve numaralar sadece varsa gönderilir (yoksa sunucudaki değer korunur; eski sunucuyla da uyumlu)
  row.categories = c.categories ?? []
  if (c.mp1) row.mp1 = c.mp1
  if (c.mp2) row.mp2 = c.mp2
  return row
}

export function pairFromRow(row: PairRow): { key: string; info: PairInfo } {
  return {
    key: pairKey(row.side, row.number),
    info: cleanPair({
      player1: row.player1,
      player2: row.player2,
      categories: row.categories ?? (row.category ? [row.category] : undefined),
      mp1: row.mp1 ?? undefined,
      mp2: row.mp2 ?? undefined,
    }),
  }
}

/** Sunucudaki isimlerin üzerine gönderilmemiş yerel isimleri uygular. */
export function mergeNames(server: PairNames, pending: Record<string, PairInfo>): PairNames {
  return { ...server, ...pending }
}

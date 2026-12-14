// Supabase ile konuşan kısım. Ortam değişkenleri yoksa uygulama "sadece bu telefon" modunda çalışır.

import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js'
import type { ByeInfo, CustomMovementData, MovementKind } from '../tournament/movement'
import type { PairInfo, PairNames, PlayerCategory } from '../tournament/pairs'
import { resultKey, type BoardResult, type Results } from '../tournament/results'
import { fromRow, pairFromRow, pairToRow, toRow, type PairRow, type ResultRow } from './sync'
import type { TimerCommand, TimerRow } from '../timer/timer'
import type { McBoardPage } from '../mc/mcPages'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const cloudEnabled = Boolean(url && key)

let client: SupabaseClient | null = null
function db(): SupabaseClient {
  if (!cloudEnabled) throw new Error('Bulut bağlantısı ayarlı değil')
  client ??= createClient(url!, key!, { auth: { persistSession: false } })
  return client
}

/** Turnuva bitirilmiş, skorlar kilitli (sunucu yazmayı reddetti). */
export class LockedError extends Error {}

export interface ArchiveEntry {
  id: string
  name: string
  date: string
  pairCount: number
  boardsPerRound: number
  movement: MovementKind | null
  movementData?: CustomMovementData | null
  bye?: ByeInfo | null
  createdAt: string
  finishedAt: string | null // null = devam ediyor
}

export interface CloudTournament {
  id: string
  code: string
  name: string
  date: string
  pairCount: number
  boardsPerRound: number
  movement?: MovementKind | null
  movementData?: CustomMovementData | null
  bye?: ByeInfo | null
  finishedAt?: string | null
}

/** Bu cihaza özel kalıcı bir kimlik (kimin skor girdiğini ayırt etmek için). */
export function deviceId(): string {
  const KEY = 'bric-skor:device-id'
  try {
    let id = localStorage.getItem(KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(KEY, id)
    }
    return id
  } catch {
    return 'bilinmeyen'
  }
}

export function newAdminSecret(): string {
  return crypto.randomUUID() + crypto.randomUUID()
}

/** Supabase hatasını kullanıcıya anlaşılır bir mesaja çevirir. */
export function explainError(message: string, error: unknown): string {
  const e = (error ?? {}) as { code?: string; message?: string; name?: string }
  const text = `${e.message ?? ''}`
  // Sunucu fonksiyonu tanımıyor → bir SQL güncellemesi çalıştırılmamış
  if (e.code === 'PGRST202' || e.code === 'PGRST204' || e.code === '42883' || /could not find the function/i.test(text)) {
    return `${message} Sunucu güncel değil: Supabase'de supabase klasöründeki son SQL dosyası çalıştırılmamış olabilir.`
  }
  // Veritabanı kuralına takıldı (ör. geçersiz şifre, çift sayısı)
  if (e.code === 'P0001' || e.code === '23514') {
    return `${message} ${text.includes('rakam') ? 'Hakem şifresi 4-6 rakam olmalı.' : 'Sunucu bu ayarları kabul etmedi; SQL güncellemelerinin hepsi çalıştırıldı mı?'}`
  }
  if (e.name === 'TypeError' || /failed to fetch|network/i.test(text)) {
    return `${message} İnternet bağlantını kontrol et.`
  }
  return message
}

function fail(message: string, error: unknown): never {
  console.error(message, error)
  if ((error as { code?: string } | null)?.code === '42501') {
    throw new LockedError('Bu skor kilitli: onaylanmış ya da turnuva bitmiş.')
  }
  throw new Error(explainError(message, error))
}

export async function createTournament(input: {
  name: string
  date: string
  pairCount: number
  boardsPerRound: number
  movement?: MovementKind
  movementData?: CustomMovementData
  adminSecret: string
  pin?: string
}): Promise<{ id: string; code: string }> {
  const params: Record<string, unknown> = {
    p_name: input.name,
    p_date: input.date,
    p_pair_count: input.pairCount,
    p_boards_per_round: input.boardsPerRound,
    p_admin_secret: input.adminSecret,
    p_movement: input.movement ?? null,
    p_pin: input.pin || null,
  }
  // sadece Magic Contest hareketinde gönderilir (eski sunucularla uyumlu kalsın)
  if (input.movementData) params.p_movement_data = input.movementData
  const { data, error } = await db().rpc('create_tournament', params)
  if (error || !data) fail('Turnuva oluşturulamadı.', error)
  return data as { id: string; code: string }
}

export async function joinTournament(code: string): Promise<CloudTournament | null> {
  const { data, error } = await db().rpc('join_tournament', { p_code: code })
  if (error) fail('Sunucuya ulaşılamadı.', error)
  return (data as CloudTournament | null) ?? null
}

export async function deleteTournament(id: string, adminSecret: string): Promise<boolean> {
  const { data, error } = await db().rpc('delete_tournament', { p_id: id, p_admin_secret: adminSecret })
  if (error) fail('Turnuva silinemedi.', error)
  return data === true
}

/** Turnuvayı bitirir (ya da finished=false ile yeniden açar). Kuran cihazın anahtarı ya da hakem şifresi gerekir. */
export async function finishTournament(id: string, adminSecret: string, finished = true): Promise<boolean> {
  const { data, error } = await db().rpc('finish_tournament', { p_id: id, p_admin_secret: adminSecret, p_finished: finished })
  if (error) fail('Turnuva bitirilemedi.', error)
  return data === true
}

/** Kulüp arşivi: biten turnuvalar, en yeni önce. */
export async function listArchive(): Promise<ArchiveEntry[]> {
  const { data, error } = await db().rpc('list_archive')
  if (error) fail('Arşiv alınamadı.', error)
  return (data as ArchiveEntry[] | null) ?? []
}

/** Başka cihazda üretilen hakem kodu: karışmayan harf/rakamlarla 8 karakter (ör. K7P2-9QXM). */
export function newHakemCode(): string {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const b = crypto.getRandomValues(new Uint8Array(8))
  const s = [...b].map(x => A[x % A.length]).join('')
  return `${s.slice(0, 4)}-${s.slice(4)}`
}

export type OpenResult =
  | { status: 'ok'; secret: 'new' | 'pin'; tournament: CloudTournament & { createdAt: string; finishedAt?: string | null } }
  | { status: 'wrong' | 'locked' | 'unconfigured' | 'closed' | 'need_pin' | 'wrong_pin' | 'pin_locked' | 'bad_secret' }

/** Hakem: başka cihazda kurulmuş açık turnuvayı kulüp hakem şifresiyle bu cihazda açar. */
export async function tdOpenTournament(id: string, password: string, newSecret: string, pin: string | null): Promise<OpenResult> {
  const { data, error } = await db().rpc('td_open_tournament', { p_id: id, p_password: password, p_new_secret: newSecret, p_pin: pin })
  if (error) fail('Turnuva açılamadı.', error)
  return data as OpenResult
}

// ---------------- Kayıtlı oyuncular ve hakem şifresi ----------------

export interface Player {
  mpNo: string
  name: string
  categories: PlayerCategory[]
}

export type AuthResult = { ok: boolean; locked: boolean; configured: boolean }

/** Kulüp hakem şifresini (ya da yönetici parolasını) doğrular. */
export async function verifyTd(password: string): Promise<AuthResult> {
  const { data, error } = await db().rpc('td_verify', { p_password: password })
  if (error) fail('Şifre kontrol edilemedi.', error)
  return data as AuthResult
}

export async function listPlayers(): Promise<Player[]> {
  const { data, error } = await db().from('players').select('mp_no,name,categories').order('name').limit(5000)
  if (error) fail('Oyuncu listesi alınamadı.', error)
  return (data as { mp_no: string; name: string; categories: PlayerCategory[] | null }[]).map(r => ({
    mpNo: r.mp_no,
    name: r.name,
    categories: r.categories ?? [],
  }))
}

export async function upsertPlayer(password: string, p: Player): Promise<boolean> {
  const { data, error } = await db().rpc('td_upsert_player', {
    p_password: password,
    p_mp_no: p.mpNo,
    p_name: p.name,
    p_categories: p.categories,
  })
  if (error) fail('Oyuncu kaydedilemedi.', error)
  return data === true
}

export async function deletePlayer(password: string, mpNo: string): Promise<boolean> {
  const { data, error } = await db().rpc('td_delete_player', { p_password: password, p_mp_no: mpNo })
  if (error) fail('Oyuncu silinemedi.', error)
  return data === true
}

/** Toplu ekleme; kaydedilen oyuncu sayısını döner (şifre yanlışsa -1). */
export async function importPlayers(password: string, players: Player[]): Promise<number> {
  const { data, error } = await db().rpc('td_import_players', {
    p_password: password,
    p_rows: players.map(p => ({ mp_no: p.mpNo, name: p.name, categories: p.categories })),
  })
  if (error) fail('Oyuncular eklenemedi.', error)
  return data as number
}

// ---------------- Tur süresi ----------------


/** Turnuvanın süresini ve sunucu saatini getirir (süre yoksa timer null). */
export async function getTimer(tournamentId: string): Promise<{ timer: TimerRow | null; now: string }> {
  const { data, error } = await db().rpc('get_timer', { p_id: tournamentId })
  if (error) fail('Süre alınamadı.', error)
  return data as { timer: TimerRow | null; now: string }
}

/** Hakem: süreyi ayarlar (running ise şimdi başlar ve seconds sonra biter, değilse durur). */
export async function setTimer(
  tournamentId: string,
  secret: string,
  c: TimerCommand,
): Promise<boolean> {
  const { data, error } = await db().rpc('td_set_timer_v2', {
    p_id: tournamentId,
    p_secret: secret,
    p_round: c.round,
    p_minutes: c.minutes,
    p_running: c.running,
    p_seconds: Math.round(c.seconds),
    p_phase: c.phase,
    p_breaks: c.breaks,
    p_last_round: c.lastRound,
  })
  if (error) {
    if (/td_set_timer_v2/.test(error.message ?? '')) fail('Sunucu güncel değil: 17_ara_ve_otomatik_tur.sql dosyasını Supabase\'de çalıştırın.', error)
    fail('Süre ayarlanamadı.', error)
  }
  return data === true
}

/** Süre değişikliklerini canlı dinler. */
export function subscribeTimer(tournamentId: string, onChange: (row: TimerRow) => void): () => void {
  const channel: RealtimeChannel = db()
    .channel(`timer:${tournamentId}:${Math.random().toString(36).slice(2, 8)}`) // aynı turnuvayı iki yer dinleyebilir
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'timers', filter: `tournament_id=eq.${tournamentId}` },
      payload => {
        if (payload.eventType === 'DELETE') return
        const r = payload.new as {
          round: number
          round_minutes: number
          ends_at: string | null
          remaining_sec: number | null
          phase?: string
          breaks?: unknown
          last_round?: number | null
        }
        onChange({
          round: r.round,
          roundMinutes: r.round_minutes,
          endsAt: r.ends_at,
          remainingSec: r.remaining_sec,
          phase: r.phase,
          breaks: r.breaks,
          lastRound: r.last_round,
        })
      },
    )
    .subscribe()
  return () => {
    void db().removeChannel(channel)
  }
}

/** Eksik çift bilgisini okur (kayıt yoksa null: D-B eksik, gelen yok). Eski SQL'de hata vermez. */
export async function getBye(tournamentId: string): Promise<ByeInfo | null> {
  const { data, error } = await db().from('byes').select('side,arrived').eq('tournament_id', tournamentId).maybeSingle()
  if (error) return null
  return data ? { side: data.side as 'NS' | 'EW', arrived: data.arrived } : null
}

/** Hakem: eksik çift tarafını / geliş turunu yazar. */
export async function setBye(tournamentId: string, secret: string, bye: { side: 'NS' | 'EW'; arrived: number | null }): Promise<boolean> {
  const { data, error } = await db().rpc('td_set_bye', { p_id: tournamentId, p_secret: secret, p_side: bye.side, p_arrived: bye.arrived })
  if (error) fail('Eksik çift bilgisi kaydedilemedi (14_bye.sql çalıştırıldı mı?).', error)
  return data === true
}

/** Eksik çift değişikliklerini canlı dinler. */
export function subscribeBye(tournamentId: string, onChange: (bye: ByeInfo) => void): () => void {
  const channel: RealtimeChannel = db()
    .channel(`bye:${tournamentId}:${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'byes', filter: `tournament_id=eq.${tournamentId}` }, payload => {
      if (payload.eventType === 'DELETE') return
      const r = payload.new as { side: 'NS' | 'EW'; arrived: number | null }
      onChange({ side: r.side, arrived: r.arrived })
    })
    .subscribe()
  return () => {
    void db().removeChannel(channel)
  }
}

/** Kulüp yöneticisi parolasını doğrular (yanlışlar sunucuda sayılır, 10'da kilitlenir). */
export async function verifyMaster(password: string): Promise<{ ok: boolean; locked: boolean; configured: boolean }> {
  const { data, error } = await db().rpc('verify_master', { p_password: password })
  if (error) fail('Parola kontrol edilemedi.', error)
  return data as { ok: boolean; locked: boolean; configured: boolean }
}

/** Güvenlik sorusu: parola + cevap doğru mu? (yanlışlar sunucuda sayılır) */
export async function verifyMasterAnswer(password: string, answer: string): Promise<{ ok: boolean; locked: boolean; configured: boolean }> {
  const { data, error } = await db().rpc('verify_master_answer', { p_password: password, p_answer: answer })
  if (error) fail('Cevap kontrol edilemedi.', error)
  return data as { ok: boolean; locked: boolean; configured: boolean }
}

/** Yönetici parolası + güvenlik cevabıyla arşivdeki herhangi bir turnuvayı siler. */
export async function adminDeleteTournament(id: string, password: string, answer: string): Promise<boolean> {
  const { data, error } = await db().rpc('admin_delete_tournament', { p_id: id, p_password: password, p_answer: answer })
  if (error) fail('Turnuva silinemedi.', error)
  return data === true
}

/** Hakem şifresini doğrular (yanlış denemeler sunucuda sayılır, 10'da kilitlenir). */
export async function verifyAdminPin(code: string, pin: string): Promise<{ ok: boolean; locked: boolean; hasPin: boolean }> {
  const { data, error } = await db().rpc('verify_admin_pin', { p_code: code, p_pin: pin })
  if (error) fail('Şifre kontrol edilemedi.', error)
  return data as { ok: boolean; locked: boolean; hasPin: boolean }
}

export async function fetchResults(tournamentId: string): Promise<Results> {
  const { data, error } = await db().from('results').select('*').eq('tournament_id', tournamentId)
  if (error) fail('Skorlar alınamadı.', error)
  const results: Results = {}
  for (const row of data as ResultRow[]) results[resultKey(row.board, row.ns)] = fromRow(row)
  return results
}

export async function upsertResult(tournamentId: string, r: BoardResult): Promise<void> {
  const { error } = await db()
    .from('results')
    .upsert(toRow(tournamentId, r, deviceId()), { onConflict: 'tournament_id,board,ns' })
  if (error && r.lead && /lead/i.test(error.message ?? '')) {
    // sunucuda ilk atak sütunu yok (23_ilk_atak.sql çalıştırılmadı): skoru ilk ataksız kaydet, skor kaybolmasın
    const { lead: _lead, ...rest } = r
    void _lead
    const retry = await db().from('results').upsert(toRow(tournamentId, rest, deviceId()), { onConflict: 'tournament_id,board,ns' })
    if (retry.error) fail('Skor gönderilemedi.', retry.error)
    return
  }
  if (error) fail('Skor gönderilemedi.', error)
}

/** Magic Contest'ten gelen düzeltmelerin cihaz adı: köprü bunları "MC'de silin" diye uyarmaz. */
export const MC_DEVICE = 'magic-contest'

/** Hakem: turnuva açıkken herhangi bir skoru yazar (r = null → siler). */

export async function adminWriteResult(
  tournamentId: string,
  secret: string,
  board: number,
  ns: number,
  r: BoardResult | null,
  device = deviceId(),
): Promise<boolean> {
  const { data, error } = await db().rpc('admin_write_result', {
    p_id: tournamentId,
    p_secret: secret,
    p_board: board,
    p_ns: ns,
    p_row: r ? toRow(tournamentId, r, device) : null,
  })
  if (error) fail('Skor gönderilemedi.', error)
  return data === true
}

/** Kulüp yöneticisi: her zaman (bitmiş turnuvada da) herhangi bir skoru yazar (r = null → siler). */
export async function masterWriteResult(
  tournamentId: string,
  password: string,
  answer: string,
  board: number,
  ns: number,
  r: BoardResult | null,
): Promise<boolean> {
  const { data, error } = await db().rpc('master_write_result', {
    p_id: tournamentId,
    p_password: password,
    p_answer: answer,
    p_board: board,
    p_ns: ns,
    p_row: r ? toRow(tournamentId, r, deviceId()) : null,
  })
  if (error) fail('Skor kaydedilemedi.', error)
  return data === true
}

export async function deleteResult(tournamentId: string, board: number, ns: number): Promise<void> {
  const { error } = await db()
    .from('results')
    .delete()
    .eq('tournament_id', tournamentId)
    .eq('board', board)
    .eq('ns', ns)
  if (error) fail('Skor silinemedi.', error)
}

export async function fetchPairs(tournamentId: string): Promise<PairNames> {
  const { data, error } = await db().from('pairs').select('*').eq('tournament_id', tournamentId)
  if (error) fail('İsimler alınamadı.', error)
  const names: PairNames = {}
  for (const row of data as PairRow[]) {
    const { key, info } = pairFromRow(row)
    names[key] = info
  }
  return names
}

export async function upsertPair(tournamentId: string, key: string, p: PairInfo): Promise<void> {
  const { error } = await db()
    .from('pairs')
    .upsert({ ...pairToRow(tournamentId, key, p), updated_at: new Date().toISOString() }, { onConflict: 'tournament_id,side,number' })
  if (error) fail('İsim gönderilemedi.', error)
}

/** Hakem: bitmiş turnuvada (7 gün) çift isimlerini düzeltir (21_bitince_isim_duzeltme.sql). */
export async function tdWritePair(tournamentId: string, secret: string, key: string, p: PairInfo): Promise<void> {
  const { data, error } = await db().rpc('td_write_pair', { p_id: tournamentId, p_secret: secret, p_row: pairToRow(tournamentId, key, p) })
  if (error) fail('İsim kaydedilemedi (21_bitince_isim_duzeltme.sql çalıştırıldı mı?).', error)
  if (data !== true) throw new Error('İsim kaydedilemedi: hakem kodu geçersiz ya da düzeltme süresi (7 gün) doldu.')
}

export type RemoteChange = { type: 'upsert'; row: ResultRow } | { type: 'delete'; board: number; ns: number }
export type RemotePairChange = { key: string; info: PairInfo }

/** Bu turnuvanın sonuçlarındaki değişiklikleri canlı dinler. Dönen fonksiyon dinlemeyi bitirir. */
export function subscribeResults(
  tournamentId: string,
  onChange: (c: RemoteChange) => void,
  onStatus: (connected: boolean) => void,
  onPair?: (c: RemotePairChange) => void,
): () => void {
  const channel: RealtimeChannel = db()
    .channel(`results:${tournamentId}:${Math.random().toString(36).slice(2, 8)}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'results', filter: `tournament_id=eq.${tournamentId}` },
      payload => {
        if (payload.eventType === 'DELETE') {
          const old = payload.old as Partial<ResultRow>
          // silme olayları filtrelenemez; başka turnuvaya aitse yok say
          if (old.tournament_id && old.tournament_id !== tournamentId) return
          if (old.board && old.ns) onChange({ type: 'delete', board: old.board, ns: old.ns })
        } else {
          onChange({ type: 'upsert', row: payload.new as ResultRow })
        }
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'pairs', filter: `tournament_id=eq.${tournamentId}` },
      payload => {
        if (payload.eventType === 'DELETE' || !onPair) return
        onPair(pairFromRow(payload.new as PairRow))
      },
    )
    .subscribe(status => onStatus(status === 'SUBSCRIBED'))

  return () => {
    void db().removeChannel(channel)
  }
}

// ---------------- Bir oyuncu = bir telefon (16_oyuncu_baglama.sql) ----------------

/** Oyuncu yeri: "NS-3-1" (çift anahtarı + 1. / 2. oyuncu). */
export type PlayerSlot = string
export type ClaimResult = { ok: true } | { ok: false; reason: 'taken' | 'closed' } | { ok: false; reason: 'device'; slot: PlayerSlot }

/** Telefonu bu oyuncuya bağlar. */
export async function claimPlayer(code: string, slot: PlayerSlot): Promise<ClaimResult> {
  const { data, error } = await db().rpc('claim_player', { p_code: code, p_slot: slot, p_device: deviceId() })
  if (error) fail('Bağlantı kurulamadı. İnterneti kontrol edip tekrar deneyin.', error)
  const r = String(data ?? 'closed')
  if (r === 'ok') return { ok: true }
  if (r.startsWith('device:')) return { ok: false, reason: 'device', slot: r.slice(7) }
  return { ok: false, reason: r === 'taken' ? 'taken' : 'closed' }
}

/** Bu telefon bu turnuvada hangi oyuncuya bağlı? (yoksa null) */
export async function myClaim(code: string): Promise<PlayerSlot | null> {
  const { data, error } = await db().rpc('my_claim', { p_code: code, p_device: deviceId() })
  if (error) return null
  return typeof data === 'string' && data ? data : null
}

/** Hakem: telefona bağlı oyuncular. */
export async function tdListClaims(tournamentId: string, secret: string): Promise<{ slot: PlayerSlot; claimedAt: string }[]> {
  const { data, error } = await db().rpc('td_list_claims', { p_id: tournamentId, p_secret: secret })
  if (error) fail('Telefon bağlantıları alınamadı.', error)
  return (data as { slot: PlayerSlot; claimedAt: string }[] | null) ?? []
}

/** Hakem: oyuncunun telefon bağlantısını kaldırır. */
export async function tdReleaseClaim(tournamentId: string, secret: string, slot: PlayerSlot): Promise<boolean> {
  const { data, error } = await db().rpc('td_release_claim', { p_id: tournamentId, p_secret: secret, p_slot: slot })
  if (error) fail('Bağlantı kaldırılamadı.', error)
  return data === true
}

// ---------------- Magic Contest → uygulama (20_mc_sonuclari.sql) ----------------

type McRowDb = { board: number; data: Partial<McBoardPage>; updated_at: string }
const mcFromRow = (r: McRowDb): McBoardPage => ({
  board: r.board,
  date: String(r.data.date ?? ''),
  name: String(r.data.name ?? ''),
  created: String(r.data.created ?? ''),
  scoring: String(r.data.scoring ?? ''),
  html: String(r.data.html ?? ''),
  receivedAt: r.updated_at,
})

/** Köprünün gönderdiği MC board sayfaları. SQL 20 çalıştırılmadıysa boş döner. */
export async function fetchMcBoards(tournamentId: string): Promise<McBoardPage[]> {
  const { data, error } = await db().from('mc_boards').select('board,data,updated_at').eq('tournament_id', tournamentId)
  if (error || !data) return []
  return (data as McRowDb[]).map(mcFromRow)
}

export function subscribeMcBoards(tournamentId: string, onChange: (page: McBoardPage | null) => void): () => void {
  const channel: RealtimeChannel = db()
    .channel(`mc:${tournamentId}:${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'mc_boards', filter: `tournament_id=eq.${tournamentId}` }, payload => {
      if (payload.eventType === 'DELETE') onChange(null)
      else onChange(mcFromRow(payload.new as McRowDb))
    })
    .subscribe()
  return () => {
    void db().removeChannel(channel)
  }
}

/** Hakem: MC verisini siler (uygulama yine kendi hesabını gösterir). */
export async function clearMcBoards(tournamentId: string, secret: string): Promise<boolean> {
  const { data, error } = await db().rpc('td_clear_mc', { p_id: tournamentId, p_secret: secret })
  if (error) fail("Magic Contest verisi silinemedi (20_mc_sonuclari.sql çalıştırıldı mı?).", error)
  return data === true
}

// ---------------- Hakemi çağır (22_hakem_cagir.sql) ----------------

export interface TdCall {
  table: number
  status: 'called' | 'coming'
  calledAt: string
}
type TdCallRow = { table_no: number; status: 'called' | 'coming'; called_at: string }
const callFromRow = (r: TdCallRow): TdCall => ({ table: r.table_no, status: r.status, calledAt: r.called_at })

/** Çağrılar (15 dakikadan eski olanlar sayılmaz). SQL 22 çalıştırılmadıysa boş. */
export async function fetchTdCalls(tournamentId: string): Promise<TdCall[]> {
  const { data, error } = await db().from('td_calls').select('table_no,status,called_at').eq('tournament_id', tournamentId)
  if (error || !data) return []
  return (data as TdCallRow[]).map(callFromRow)
}

export function subscribeTdCalls(tournamentId: string, onChange: () => void): () => void {
  const channel: RealtimeChannel = db()
    .channel(`calls:${tournamentId}:${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'td_calls', filter: `tournament_id=eq.${tournamentId}` }, () => onChange())
    .subscribe()
  return () => {
    void db().removeChannel(channel)
  }
}

/** Masadan: hakemi çağır (on) ya da "hakem geldi" (off). */
export async function callTd(tournamentId: string, table: number, on: boolean): Promise<void> {
  const { data, error } = await db().rpc('call_td', { p_id: tournamentId, p_table: table, p_on: on })
  if (error) fail('Hakem çağrılamadı (22_hakem_cagir.sql çalıştırıldı mı?).', error)
  if (data !== true) throw new Error('Hakem çağrılamadı: turnuva bitmiş olabilir.')
}

/** Hakem: "Gidiyorum" ya da çağrıyı kapat. */
export async function tdAnswerCall(tournamentId: string, secret: string, table: number, status: 'coming' | 'done'): Promise<void> {
  const { error } = await db().rpc('td_answer_call', { p_id: tournamentId, p_secret: secret, p_table: table, p_status: status })
  if (error) fail('Çağrı güncellenemedi.', error)
}

// ---------------- El kayıtları (24_eller.sql) ----------------

/** Herkes: sadece açılmış eller (bütün masalar girdiyse ya da turnuva bittiyse). SQL 24 yoksa boş. */
export async function fetchHands(tournamentId: string): Promise<Map<number, string>> {
  const { data, error } = await db().rpc('get_hands', { p_id: tournamentId })
  const out = new Map<number, string>()
  if (error || !Array.isArray(data)) return out
  for (const h of data as { board: number; deal: string }[]) out.set(h.board, h.deal)
  return out
}

/** Hakem: bütün eller. */
export async function tdFetchHands(tournamentId: string, secret: string): Promise<Map<number, string>> {
  const { data, error } = await db().rpc('td_get_hands', { p_id: tournamentId, p_secret: secret })
  const out = new Map<number, string>()
  if (error || !Array.isArray(data)) return out
  for (const h of data as { board: number; deal: string }[]) out.set(h.board, h.deal)
  return out
}

/** Hakem: elleri yükler (öncekilerin yerine). expected: o boardu kaç masa oynayacak. */
export async function tdPutHands(tournamentId: string, secret: string, hands: { board: number; deal: string; expected: number }[]): Promise<number> {
  const { data, error } = await db().rpc('td_put_hands', { p_id: tournamentId, p_secret: secret, p_hands: hands })
  if (error) fail('Eller yüklenemedi (24_eller.sql çalıştırıldı mı?).', error)
  if (typeof data !== 'number' || data < 0) throw new Error('Eller yüklenemedi: hakem kodu geçersiz ya da süre doldu.')
  return data
}

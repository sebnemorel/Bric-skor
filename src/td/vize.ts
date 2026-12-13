// Federasyonun vize listesi (Excel): lisans numarası → ad soyad, kategori, masterpoint puanı.
// Liste SADECE bu bilgisayarın tarayıcısında saklanır; sunucuya hiç gönderilmez.
import type { Player } from '../cloud/api'
import { pairCategoriesFromPlayers, type PairInfo, type PlayerCategory } from '../tournament/pairs'

export interface VizeInfo {
  file: string
  loadedAt: number
  count: number
}

/** Kayıtlı oyuncu + vize listesinden gelen masterpoint puanı. */
export type LookupPlayer = Player & { points?: number; fromVize?: boolean }

const KEY = 'bric-vize-v1'

/** Lisans numarası karşılaştırması için: baştaki sıfırlar önemsiz ("070598" = "70598"). */
export const normNo = (s: string | number) => String(s).trim().replace(/^0+(?=\d)/, '')

type Cell = string | number | boolean | Date | null | undefined
const text = (c: Cell) => (c === null || c === undefined ? '' : String(c).trim())
const head = (c: Cell) => text(c).toLocaleLowerCase('tr').replace(/\s+/g, ' ')

/**
 * Excel satırlarından oyuncuları çıkarır. Başlıklar: "Masterpoint", "Ad", "Soyad",
 * "Yaş Kategori" (S = Senyör, G = Genç), "Cinsiyet" (E / K), "Ustalık Puan".
 */
export function parseVize(rows: Cell[][]): LookupPlayer[] {
  // federasyonun farklı dosyalarındaki başlık adları
  const isNo = (c: string) => /^(masterpoint|master point|mp( no| numara)?|lisans( no| numara)?)\b/.test(c) || c === 'mp'
  const isName = (c: string) => /^(ad|adı|isim|ad soyad|adı soyadı|ad-soyad|ad ve soyad|oyuncu)$/.test(c)
  const h = rows.findIndex(r => r.some(c => isNo(head(c))) && r.some(c => isName(head(c))))
  if (h < 0) throw new Error('Başlık satırı bulunamadı ("Masterpoint", "Ad", "Soyad" sütunları olmalı).')
  const cols = rows[h].map(head)
  const col = (name: string) => {
    const exact = cols.indexOf(name)
    return exact >= 0 ? exact : cols.findIndex(c => c.startsWith(name))
  }
  const iNo = cols.findIndex(isNo)
  const iAd = cols.findIndex(isName)
  const iSoyad = cols.findIndex(c => c === 'soyad' || c === 'soyadı')
  const iYas = col('yaş kategori')
  const iCins = col('cinsiyet')
  const iPuan = col('ustalık puan')
  const out: LookupPlayer[] = []
  for (const r of rows.slice(h + 1)) {
    const no = text(r[iNo])
    if (!/^\d{1,10}$/.test(no)) continue
    const name = [text(r[iAd]), iSoyad >= 0 ? text(r[iSoyad]) : ''].filter(Boolean).join(' ').replace(/\s+/g, ' ')
    if (!name) continue
    const categories: PlayerCategory[] = []
    const cins = iCins >= 0 ? text(r[iCins]).toUpperCase() : ''
    if (cins === 'K') categories.push('Kadın')
    else if (cins === 'E') categories.push('Erkek')
    const yas = iYas >= 0 ? text(r[iYas]).toUpperCase() : ''
    if (yas === 'S') categories.push('Senyör')
    else if (yas === 'G') categories.push('Genç')
    const p = iPuan >= 0 ? Number(String(r[iPuan] ?? '').replace(',', '.')) : NaN
    out.push({ mpNo: no, name, categories, ...(Number.isFinite(p) ? { points: Math.round(p * 100) / 100 } : {}), fromVize: true })
  }
  if (out.length === 0) throw new Error('Listede oyuncu bulunamadı.')
  return out
}

// Saklama: sıkı biçim [no, ad, kategoriler(KESG harfleri), puan]
type Packed = [string, string, string, number | null]
const CAT_LETTER: Record<PlayerCategory, string> = { Kadın: 'K', Erkek: 'E', Senyör: 'S', Genç: 'G' }
const LETTER_CAT: Record<string, PlayerCategory> = { K: 'Kadın', E: 'Erkek', S: 'Senyör', G: 'Genç' }

export function saveVize(file: string, players: LookupPlayer[]): VizeInfo {
  const info: VizeInfo = { file, loadedAt: Date.now(), count: players.length }
  const packed: Packed[] = players.map(p => [normNo(p.mpNo), p.name, p.categories.map(c => CAT_LETTER[c]).join(''), p.points ?? null])
  localStorage.setItem(KEY, JSON.stringify({ info, packed }))
  cache = null
  return info
}

export function clearVize() {
  localStorage.removeItem(KEY)
  cache = null
}

let cache: { info: VizeInfo; map: Map<string, LookupPlayer> } | null = null

/** Kayıtlı vize listesi (yoksa null). İlk çağrıda tarayıcıdan okunur. */
export function loadVize(): { info: VizeInfo; map: Map<string, LookupPlayer> } | null {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const { info, packed } = JSON.parse(raw) as { info: VizeInfo; packed: Packed[] }
    const map = new Map<string, LookupPlayer>()
    for (const [no, name, cats, points] of packed) {
      map.set(no, {
        mpNo: no,
        name,
        categories: [...cats].map(l => LETTER_CAT[l]).filter(Boolean),
        ...(points !== null ? { points } : {}),
        fromVize: true,
      })
    }
    cache = { info, map }
    return cache
  } catch {
    return null
  }
}

/**
 * Numara ile oyuncu arama: önce hakemin kaydettiği oyuncular (adı/kategorisi düzeltilmiş olabilir),
 * puan ve eksik bilgi vize listesinden tamamlanır.
 */
export function buildLookup(players: Player[], vize: Map<string, LookupPlayer> | null): (no: string) => LookupPlayer | undefined {
  const own = new Map(players.map(p => [normNo(p.mpNo), p]))
  return no => {
    const k = normNo(no)
    const a = own.get(k)
    const v = vize?.get(k)
    if (a) return { ...a, ...(v?.points !== undefined ? { points: v.points } : {}), categories: a.categories.length ? a.categories : (v?.categories ?? []) }
    return v
  }
}

export async function readVizeFile(file: File): Promise<LookupPlayer[]> {
  const { readSheets } = await import('./sheetFile')
  const sheets = await readSheets(file)
  for (const s of sheets) {
    try {
      return parseVize(s as Cell[][])
    } catch {
      // başka sayfaya bak
    }
  }
  throw new Error('Dosyada vize listesi bulunamadı ("Masterpoint", "Ad", "Soyad" sütunları olmalı).')
}

/**
 * Masadaki telefonlardan sadece lisans numarası girilmiş çiftler için hakem bilgisayarının yazacağı isimler.
 * İsmi zaten olan oyuncuya dokunulmaz; numara bulunamazsa o oyuncu boş kalır.
 */
export function namesFromLicenses(
  names: Record<string, PairInfo>,
  find: (no: string) => LookupPlayer | undefined,
): { key: string; info: PairInfo }[] {
  const out: { key: string; info: PairInfo }[] = []
  for (const [key, p] of Object.entries(names)) {
    const a = p.mp1 && !p.player1.trim() ? find(p.mp1) : undefined
    const b = p.mp2 && !p.player2.trim() ? find(p.mp2) : undefined
    if (!a && !b) continue
    const player1 = a?.name ?? p.player1
    const player2 = b?.name ?? p.player2
    const cats = p.categories && p.categories.length > 0 ? p.categories : pairCategoriesFromPlayers(find(p.mp1 ?? '')?.categories, find(p.mp2 ?? '')?.categories)
    out.push({ key, info: { ...p, player1, player2, categories: cats } })
  }
  return out
}

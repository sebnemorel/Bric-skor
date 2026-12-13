// Magic Contest / Bridgemate .bws dosyasının tablolarını uygulamanın turnuva yapısına çevirir.
// Dosya yapısı: Bridgemate Developer's Guide ("Table Layout").
//   Section:       ID, Letter, Tables, MissingPair, ScoringType (1 çift/MP, 2 Butler, 3 cross-IMP, 4 takım), Winners (0/1/2)
//   RoundData:     Section, Table, Round, NSPair, EWPair, LowBoard, HighBoard, CustomBoards ("1,2,5")
//   PlayerNumbers: Section, Table, Direction (N/S/E/W), Number, Name, Round (0 = 1. turdan önce)
import { mixedSides, type CustomMovementData } from '../tournament/movement'
import { isMpNo, pairKey, type PairInfo, type PairNames } from '../tournament/pairs'

export type Row = Record<string, unknown>

export interface BwsTables {
  Section: Row[]
  RoundData: Row[]
  PlayerNumbers: Row[]
}

export interface BwsSection {
  id: number
  letter: string
  data: CustomMovementData
  tables: number
  rounds: number
  boards: number[]
  pairCount: number
  /** çiftler yön değiştiriyor ("Complete Mitchell") */
  mixed: boolean
  names: PairNames
  warnings: string[]
  errors: string[]
}

/** Alan adları büyük/küçük harf duyarsız okunur (Access'te öyledir). */
function field(row: Row, name: string): unknown {
  const key = Object.keys(row).find(k => k.toLowerCase() === name.toLowerCase())
  return key === undefined ? undefined : row[key]
}
const num = (row: Row, name: string) => {
  const v = Number(field(row, name))
  return Number.isFinite(v) ? v : 0
}
const text = (row: Row, name: string) => String(field(row, name) ?? '').trim()

/** Bir RoundData satırının boardları: CustomBoards doluysa o, değilse LowBoard..HighBoard. */
export function rowBoards(row: Row): number[] {
  const custom = text(row, 'CustomBoards')
  if (custom) {
    return custom
      .split(/[,;\s]+/)
      .map(Number)
      .filter(n => Number.isInteger(n) && n > 0)
  }
  const lo = num(row, 'LowBoard')
  const hi = num(row, 'HighBoard')
  if (lo <= 0 || hi < lo) return []
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
}

const SCORING: Record<number, CustomMovementData['scoring']> = { 1: 'mp', 2: 'imp', 3: 'cross' }

export function parseBws(t: BwsTables): BwsSection[] {
  const sectionIds = new Set<number>([
    ...t.Section.map(s => num(s, 'ID')),
    ...t.RoundData.map(r => num(r, 'Section')),
  ])
  const out: BwsSection[] = []
  for (const id of [...sectionIds].filter(Boolean).sort((a, b) => a - b)) {
    const sec = t.Section.find(s => num(s, 'ID') === id) ?? {}
    const rows = t.RoundData.filter(r => num(r, 'Section') === id)
    if (rows.length === 0) continue
    const warnings: string[] = []
    const errors: string[] = []

    const roundNos = [...new Set(rows.map(r => num(r, 'Round')))].filter(n => n > 0).sort((a, b) => a - b)
    const rounds: CustomMovementData['rounds'] = roundNos.map(rn =>
      rows
        .filter(r => num(r, 'Round') === rn)
        .map(r => ({ t: num(r, 'Table'), ns: num(r, 'NSPair'), ew: num(r, 'EWPair') || null, b: rowBoards(r) }))
        .filter(r => r.t > 0)
        .sort((a, b) => a.t - b.t),
    )

    // Tek kazanan mı? Winners 1/2 açıkça söyler; 0 ise: Mitchell'de K-G n ile D-B n karşılaşır (aynı numara),
    // Howell'de bir çift kendi numarasıyla asla karşılaşmaz.
    const winners = num(sec, 'Winners')
    const plays = rounds.flat().filter(r => r.ns && r.ew)
    const oneWinner = winners === 1 ? true : winners === 2 ? false : !plays.some(r => r.ns === r.ew)
    // iki kazananlı ama çiftler yön değiştiriyor ("Complete Mitchell"): numaralar tekil, isimler 'NS-n' altında
    const mixed = mixedSides(rounds.flat(), oneWinner)

    const scoringType = num(sec, 'ScoringType') || 1
    const scoring = SCORING[scoringType]
    if (scoringType === 4) errors.push('Bu bölüm takım maçı (Team). Uygulama şimdilik sadece çift turnuvalarını destekliyor.')
    if (scoring === 'cross') warnings.push('Magic Contest çapraz IMP (cross-IMP) kullanıyor; uygulamadaki sıralama Butler IMP gösterir. Resmî sonuç Magic Contest\'te hesaplanır.')

    const pairNos = plays.flatMap(r => [r.ns, r.ew as number])
    if (pairNos.some(n => n > 30)) errors.push('Çift numarası 30\'dan büyük; uygulama en fazla 30 numaraya kadar destekliyor.')
    const boardNos = rounds.flat().flatMap(r => r.b)
    if (boardNos.some(b => b > 500)) errors.push('Board numarası 500\'den büyük.')
    if (plays.some(r => r.b.length === 0)) errors.push('Boardları belli olmayan bir masa var (LowBoard/HighBoard boş).')

    // Aynı board + K-G çifti iki kez oynanıyorsa skorlar çakışır
    const seen = new Set<string>()
    for (const r of plays) for (const b of r.b) {
      const k = `${b}-${r.ns}`
      if (seen.has(k)) {
        errors.push(`Board ${b} aynı K-G çifti (${r.ns}) tarafından iki kez oynanıyor; bu hareket desteklenmiyor.`)
        break
      }
      seen.add(k)
    }

    // İsimler: 1. turdan önce girilen oyuncu numaraları/isimleri (Round 0 ya da 1)
    const names: PairNames = {}
    const first = rounds[0] ?? []
    for (const p of t.PlayerNumbers.filter(p => num(p, 'Section') === id && num(p, 'Round') <= 1)) {
      const dir = text(p, 'Direction').toUpperCase()
      const seat = first.find(r => r.t === num(p, 'Table'))
      if (!seat) continue
      const ns = dir === 'N' || dir === 'S'
      const pair = ns ? seat.ns : seat.ew
      if (!pair) continue
      const key = pairKey(oneWinner || mixed || ns ? 'NS' : 'EW', pair)
      const info: PairInfo = names[key] ?? { player1: '', player2: '' }
      const name = text(p, 'Name')
      const no = text(p, 'Number')
      if (dir === 'N' || dir === 'E') {
        info.player1 = name || info.player1
        if (isMpNo(no)) info.mp1 = no
      } else {
        info.player2 = name || info.player2
        if (isMpNo(no)) info.mp2 = no
      }
      names[key] = info
    }

    const nsSet = new Set(plays.map(r => r.ns))
    const ewSet = new Set(plays.map(r => r.ew as number))
    out.push({
      id,
      letter: text(sec, 'Letter') || String.fromCharCode(64 + id),
      data: { oneWinner, section: text(sec, 'Letter') || undefined, scoring, rounds },
      tables: Math.max(0, ...rounds.flat().map(r => r.t)),
      rounds: rounds.length,
      boards: [...new Set(boardNos)].sort((a, b) => a - b),
      pairCount: oneWinner || mixed ? new Set([...nsSet, ...ewSet]).size : nsSet.size + ewSet.size,
      mixed,
      names,
      warnings,
      errors,
    })
  }
  return out
}

/** Tarayıcıda .bws (Access) dosyasını okur. Kütüphane sadece gerektiğinde yüklenir. */
export async function readBwsFile(file: Blob): Promise<BwsTables> {
  // Kütüphanenin bağımlılıkları Node.js'teki "process" ve "Buffer"ı bekliyor; tarayıcıda yoklar.
  const { Buffer } = await import('buffer')
  const g = globalThis as unknown as { process?: unknown; Buffer?: unknown }
  g.Buffer ??= Buffer
  g.process ??= {
    env: {},
    browser: true,
    version: '',
    versions: {},
    nextTick: (fn: (...a: unknown[]) => void, ...args: unknown[]) => queueMicrotask(() => fn(...args)),
  }
  const { default: MDBReader } = await import('mdb-reader')
  const reader = new MDBReader(Buffer.from(await file.arrayBuffer()))
  const tableNames = reader.getTableNames()
  const read = (name: string): Row[] => {
    const real = tableNames.find(n => n.toLowerCase() === name.toLowerCase())
    return real ? (reader.getTable(real).getData() as Row[]) : []
  }
  return { Section: read('Section'), RoundData: read('RoundData'), PlayerNumbers: read('PlayerNumbers') }
}

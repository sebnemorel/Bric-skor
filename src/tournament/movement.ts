// Mitchell hareketi
//
// - K-G çiftleri masalarında sabit oturur (K-G 1 → Masa 1, K-G 2 → Masa 2 ...).
// - D-B çiftleri her tur bir üst masaya geçer (Masa 3 → Masa 4, son masa → Masa 1).
// - Boardlar her tur bir alt masaya geçer (Masa 3 → Masa 2, Masa 1 → son masa).
//
// Tek sayıda masada bu düzen kusursuzdur: herkes herkesle ve her board setiyle bir kez karşılaşır.
// Çift sayıda masada D-B çiftleri yarıdan sonra aynı boardlara denk gelir; bu yüzden
// turların yarısı bitince D-B çiftleri bir masa ATLAR ("skip Mitchell") ve bir tur eksik oynanır.
//
// İç hesaplarda 0 tabanlı sayılar kullanılır, dışarıya 1 tabanlı (Masa 1, Tur 1) verilir.
//
// 4 çift (2 masa) için Mitchell iyi çalışmaz; orada Howell kullanılır (aşağıda).

export interface TableAssignment {
  table: number // masa no (1..)
  ns: number // K-G çift no (1..)
  ew: number | null // D-B çift no (1..); null = karşısında çift yok (oturur/bye)
  boardSet: number // board seti no (1..)
  boards: number[] // bu masada oynanacak board numaraları
  /** K-G çifti yok (tek sayıda çift, K-G tarafı eksik): bu masaya gelen D-B çifti bu tur oturur */
  idleEW?: number
}

/** Tek sayıda çiftte eksik çift: hangi tarafta, geç geldiyse hangi turdan itibaren oynuyor. */
export interface ByeInfo {
  side?: 'NS' | 'EW' // varsayılan D-B
  arrived?: number | null // bu turdan itibaren eksik çift de oynar
}

export interface Movement {
  type: 'mitchell' | 'skip-mitchell' | 'howell' | 'stationary' | 'custom'
  /** custom: tek kazananlı mı (çiftler yön değiştirir, tek sıralama)? */
  oneWinner?: boolean
  /** custom, iki kazananlı: çiftler yön değiştirir (Magic Contest "Complete Mitchell"); numaralar tekil */
  mixed?: boolean
  pairCount: number
  tables: number
  boardsPerRound: number
  totalBoards: number // hazırlanması gereken board sayısı
  missingEW: number | null // tek çift sayısında eksik olan D-B çifti
  /** tek çift sayısında eksik olan K-G çifti (kurulumda K-G tarafı seçildiyse) */
  missingNS?: number | null
  /** eksik çift sonradan geldiyse: numarası ve hangi turdan itibaren oynadığı */
  lateArrival?: { side: 'NS' | 'EW'; pair: number; round: number } | null
  rounds: TableAssignment[][] // rounds[tur][masa]
}

export const MIN_PAIRS = 4 // 4 çift = 2 masa Howell
export const MITCHELL_MIN_PAIRS = 5
export const MAX_PAIRS = 60
export const MAX_STATIONARY_BOARDS = 36

/** Kurulumda seçilen hareket türü. */
export type MovementKind = 'stationary' | 'howell' | 'mitchell' | 'custom'

/**
 * Dışarıdan (Magic Contest .bws dosyasından) alınmış hareket: her tur için masa satırları.
 * Kısa alan adları veritabanında yer kaplamasın diye: t = masa, ns/ew = çift no, b = boardlar.
 */
export interface CustomMovementData {
  oneWinner: boolean
  section?: string // Magic Contest bölümü (A, B…)
  scoring?: 'mp' | 'imp' | 'cross' // Magic Contest'teki puanlama
  rounds: { t: number; ns: number; ew: number | null; b: number[] }[][]
}

type Row = { ns: number; ew: number | null; b: number[] }

/**
 * Çiftlerin yön değiştirdiği iki kazananlı hareket mi? (Magic Contest "Complete Mitchell" gibi)
 * Numaralar tekildir (K-G 3 ile D-B 3 aynı çifttir): bir çift bazı turlarda K-G, bazılarında D-B oturur.
 * Normal Mitchell'de K-G n ile D-B n farklı çiftlerdir ve karşılaşırlar; burada hiçbir çift kendi numarasıyla karşılaşmaz.
 */
export function mixedSides(rows: Row[], oneWinner: boolean): boolean {
  if (oneWinner) return false
  const plays = rows.filter(r => r.ns && r.ew)
  if (plays.some(r => r.ns === r.ew)) return false
  const ns = new Set(plays.map(r => r.ns))
  return plays.some(r => ns.has(r.ew as number))
}

/** Yön değiştiren hareketlerde çiftin "evi": en çok board oynadığı yön (Magic Contest de böyle gruplar). */
export function homeSides(rows: Row[]): Map<number, 'NS' | 'EW'> {
  const count = new Map<number, { ns: number; ew: number; first: 'NS' | 'EW' }>()
  for (const r of rows) {
    if (!r.ns || !r.ew) continue
    for (const [pair, dir] of [[r.ns, 'NS'], [r.ew, 'EW']] as const) {
      const c = count.get(pair) ?? { ns: 0, ew: 0, first: dir }
      if (dir === 'NS') c.ns += r.b.length
      else c.ew += r.b.length
      count.set(pair, c)
    }
  }
  const out = new Map<number, 'NS' | 'EW'>()
  for (const [pair, c] of count) out.set(pair, c.ns > c.ew ? 'NS' : c.ew > c.ns ? 'EW' : c.first)
  return out
}

/** Hazır veriden hareket oluşturur (eksik masalar boş masa olarak doldurulur). */
export function customMovement(data: CustomMovementData): Movement {
  const tables = Math.max(1, ...data.rounds.flat().map(r => r.t))
  const setIds = new Map<string, number>()
  const setOf = (b: number[]) => {
    const key = b.join(',')
    if (!setIds.has(key)) setIds.set(key, setIds.size + 1)
    return setIds.get(key)!
  }
  const rounds: TableAssignment[][] = data.rounds.map(round =>
    Array.from({ length: tables }, (_, i) => {
      const row = round.find(r => r.t === i + 1)
      if (!row || (!row.ns && !row.ew)) return { table: i + 1, ns: 0, ew: null, boardSet: 0, boards: [] }
      // K-G yoksa (oturan çift D-B'de) çifti K-G yerine yaz: masa bu tur oynamaz
      const ns = row.ns || (row.ew as number)
      const ew = row.ns && row.ew ? row.ew : null
      const boards = [...row.b].sort((x, y) => x - y)
      return { table: i + 1, ns, ew, boardSet: setOf(boards), boards }
    }),
  )
  const plays = data.rounds.flat().filter(r => r.ns && r.ew)
  const ns = new Set(plays.map(r => r.ns))
  const ew = new Set(plays.map(r => r.ew as number))
  const mixed = mixedSides(data.rounds.flat(), data.oneWinner)
  const pairCount = data.oneWinner || mixed ? new Set([...ns, ...ew]).size : ns.size + ew.size
  const allBoards = data.rounds.flat().flatMap(r => r.b)
  return {
    type: 'custom',
    oneWinner: data.oneWinner,
    ...(mixed ? { mixed: true } : {}),
    pairCount,
    tables,
    boardsPerRound: Math.max(1, ...data.rounds.flat().map(r => r.b.length)),
    totalBoards: Math.max(0, ...allBoards),
    missingEW: null,
    rounds,
  }
}

const mod = (a: number, n: number) => ((a % n) + n) % n

export function mitchell(pairCount: number, boardsPerRound: number, bye?: ByeInfo | null): Movement {
  if (!Number.isInteger(pairCount) || pairCount < MITCHELL_MIN_PAIRS || pairCount > MAX_PAIRS) {
    throw new Error(`Mitchell için çift sayısı ${MITCHELL_MIN_PAIRS}-${MAX_PAIRS} arasında olmalı`)
  }
  checkBoards(boardsPerRound)

  const n = Math.ceil(pairCount / 2) // masa sayısı
  const even = n % 2 === 0
  const roundCount = even ? n - 1 : n
  const odd = pairCount % 2 === 1
  const side = bye?.side === 'NS' ? 'NS' : 'EW'
  const arrived = odd && bye?.arrived && bye.arrived >= 1 ? Math.min(bye.arrived, roundCount) : null
  // eksik çift (henüz gelmediyse ya da bu tur gelmemişse) masada yok
  const absentIn = (r: number) => odd && (arrived === null || r + 1 < arrived)

  const rounds: TableAssignment[][] = []
  for (let r = 0; r < roundCount; r++) {
    // Çift masada, yarıdan sonra D-B çiftleri fazladan bir masa ilerlemiş olur
    const skip = even && r >= n / 2 ? 1 : 0
    const round: TableAssignment[] = []

    for (let t = 0; t < n; t++) {
      // Bu turda t masasındaki D-B çifti, (t - r - skip) masasından başlamış olandır
      const ew = mod(t - r - skip, n) + 1
      // Boardlar aşağı iner: t masasındaki set, (t + r) masasından başlamış settir
      const set = mod(t + r, n)
      const boards = Array.from({ length: boardsPerRound }, (_, i) => set * boardsPerRound + i + 1)
      const absent = absentIn(r)
      if (absent && side === 'EW' && ew === n) round.push({ table: t + 1, ns: t + 1, ew: null, boardSet: set + 1, boards })
      else if (absent && side === 'NS' && t + 1 === n) round.push({ table: t + 1, ns: t + 1, ew: null, idleEW: ew, boardSet: set + 1, boards })
      else round.push({ table: t + 1, ns: t + 1, ew, boardSet: set + 1, boards })
    }
    rounds.push(round)
  }

  return {
    type: even ? 'skip-mitchell' : 'mitchell',
    pairCount,
    tables: n,
    boardsPerRound,
    totalBoards: n * boardsPerRound,
    missingEW: odd && side === 'EW' && arrived === null ? n : null,
    missingNS: odd && side === 'NS' && arrived === null ? n : null,
    lateArrival: arrived === null ? null : { side, pair: n, round: arrived },
    rounds,
  }
}

function checkBoards(boardsPerRound: number) {
  if (!Number.isInteger(boardsPerRound) || boardsPerRound < 1 || boardsPerRound > 8) {
    throw new Error('Tur başına board sayısı 1-8 arasında olmalı')
  }
}

// ---------------- Howell (4 çift, 2 masa) ----------------
//
// - 3 tur oynanır, her çift diğer üç çiftle birer kez karşılaşır.
// - Çiftler numarayla anılır (1-4); hangi turda K-G, hangi turda D-B oturacakları tabloda yazar.
// - Her turda İKİ MASA AYNI BOARDLARI oynar: boardların yarısını oynayınca masalar boardları değiştirir.
// - 1 numaralı çift hep 1. masada oturur.
// - Sıralama tek listedir (K-G / D-B ayrımı yok).
//
//   Tur 1:  Masa 1: 1 – 2   Masa 2: 3 – 4
//   Tur 2:  Masa 1: 3 – 1   Masa 2: 2 – 4
//   Tur 3:  Masa 1: 4 – 1   Masa 2: 2 – 3      (soldaki K-G, sağdaki D-B)

const HOWELL_4: [number, number][][] = [
  [[1, 2], [3, 4]],
  [[3, 1], [2, 4]],
  [[4, 1], [2, 3]],
]

// Büyük Howell (5–20 çift): "çember yöntemi". Son çift (∞) Masa 1'de sabit oturur, diğerleri
// her tur bir sıra döner; böylece herkes herkesle bir kez oynar. Masa k'de tur r'de oynanan set:
// (r + c_k) mod m. c_k değerleri, her çiftin her seti tam bir kez oynayacağı ve aynı turda aynı seti
// oynayan masa sayısı en az olacak şekilde aranarak bulundu (5–6 ve 10 çiftte bazı masalar
// aynı turda aynı boardları paylaşır; bu küçük Howell'lerde olağandır).
// Tek sayıda çiftte ∞ çifti yoktur: Masa 1'e düşen çift o tur oturur.
export const HOWELL_MIN_PAIRS = 4
export const HOWELL_MAX_PAIRS = 20
const HOWELL_OFFSETS: Record<number, number[]> = {
  3: [0, 0, 0],
  4: [0, 2, 4, 1],
  5: [0, 2, 6, 8, 2],
  6: [0, 3, 5, 9, 1, 4],
  7: [0, 3, 5, 9, 1, 6, 2],
  8: [0, 2, 7, 11, 6, 1, 13, 5],
  9: [0, 2, 6, 8, 3, 7, 4, 16, 5],
  10: [0, 2, 6, 10, 14, 7, 11, 4, 17, 5],
}

function bigHowell(pairCount: number, boardsPerRound: number, bye?: ByeInfo | null): Movement {
  const n = Math.ceil(pairCount / 2) // masa sayısı
  const m = 2 * n - 1 // tur ve board seti sayısı
  const c = HOWELL_OFFSETS[n]
  const inf = 2 * n // sabit çift (tek sayıda çiftte yok)
  const odd = pairCount % 2 === 1
  const arrived = odd && bye?.arrived && bye.arrived >= 1 ? Math.min(bye.arrived, m) : null
  const hasInfIn = (r: number) => !odd || (arrived !== null && r + 1 >= arrived) // eksik çift (∞) geldiyse oynar
  const set = (s: number) => Array.from({ length: boardsPerRound }, (_, i) => s * boardsPerRound + i + 1)

  const rounds: TableAssignment[][] = []
  for (let r = 0; r < m; r++) {
    const round: TableAssignment[] = []
    // Masa 1: sabit çift ile turun "merkez" çifti; yön her tur değişir
    const s0 = (r + c[0]) % m
    const hub = r + 1
    round.push(
      hasInfIn(r)
        ? { table: 1, ns: r % 2 === 0 ? inf : hub, ew: r % 2 === 0 ? hub : inf, boardSet: s0 + 1, boards: set(s0) }
        : { table: 1, ns: hub, ew: null, boardSet: s0 + 1, boards: set(s0) }, // hub çifti bu tur oturur
    )
    for (let k = 1; k < n; k++) {
      const s = (r + c[k]) % m
      round.push({
        table: k + 1,
        ns: ((r + k) % m) + 1,
        ew: ((r - k + m) % m) + 1,
        boardSet: s + 1,
        boards: set(s),
      })
    }
    rounds.push(round)
  }
  return {
    type: 'howell',
    pairCount,
    tables: n,
    boardsPerRound,
    totalBoards: m * boardsPerRound,
    missingEW: null,
    lateArrival: arrived === null ? null : { side: 'NS', pair: inf, round: arrived },
    rounds,
  }
}

export function howell(pairCount: number, boardsPerRound: number, bye?: ByeInfo | null): Movement {
  if (!Number.isInteger(pairCount) || pairCount < HOWELL_MIN_PAIRS || pairCount > HOWELL_MAX_PAIRS) {
    throw new Error(`Howell için çift sayısı ${HOWELL_MIN_PAIRS}-${HOWELL_MAX_PAIRS} arasında olmalı`)
  }
  checkBoards(boardsPerRound)
  if (pairCount > 4) return bigHowell(pairCount, boardsPerRound, bye)

  const rounds: TableAssignment[][] = HOWELL_4.map((tables, r) =>
    tables.map(([ns, ew], t) => ({
      table: t + 1,
      ns,
      ew,
      boardSet: r + 1, // iki masa da bu turun setini oynar
      boards: Array.from({ length: boardsPerRound }, (_, i) => r * boardsPerRound + i + 1),
    })),
  )

  return {
    type: 'howell',
    pairCount,
    tables: 2,
    boardsPerRound,
    totalBoards: HOWELL_4.length * boardsPerRound,
    missingEW: null,
    rounds,
  }
}

// ---------------- Sabit masalar ----------------
//
// - Çiftler bütün akşam aynı masada oturur: Masa 1'de K-G 1 – D-B 1, Masa 2'de K-G 2 – D-B 2 ...
// - Her masa aynı boardları oynar (1'den N'e); boardlar masalar arasında dolaştırılır.
// - Tek tur vardır. Skorlar masalar arasında karşılaştırılır; K-G ve D-B ayrı sıralanır.

export function stationary(pairCount: number, totalBoards: number): Movement {
  if (!Number.isInteger(pairCount) || pairCount < 4 || pairCount > MAX_PAIRS || pairCount % 2 !== 0) {
    throw new Error('Sabit masalar için çift sayısı 4 veya daha fazla ve çift sayı olmalı')
  }
  if (!Number.isInteger(totalBoards) || totalBoards < 1 || totalBoards > MAX_STATIONARY_BOARDS) {
    throw new Error(`Toplam board 1-${MAX_STATIONARY_BOARDS} arasında olmalı`)
  }
  const tables = pairCount / 2
  const boards = Array.from({ length: totalBoards }, (_, i) => i + 1)
  return {
    type: 'stationary',
    pairCount,
    tables,
    boardsPerRound: totalBoards,
    totalBoards,
    missingEW: null,
    rounds: [Array.from({ length: tables }, (_, t) => ({ table: t + 1, ns: t + 1, ew: t + 1, boardSet: 1, boards }))],
  }
}

/** Bu çift sayısıyla hangi hareketler mümkün? */
export function availableKinds(pairCount: number): MovementKind[] {
  const kinds: MovementKind[] = []
  if (pairCount >= 4 && pairCount % 2 === 0) kinds.push('stationary')
  if (pairCount >= HOWELL_MIN_PAIRS && pairCount <= HOWELL_MAX_PAIRS) kinds.push('howell')
  if (pairCount >= MITCHELL_MIN_PAIRS) kinds.push('mitchell')
  return kinds
}

/**
 * Hareketi oluşturur. `kind` verilmezse (eski turnuvalar) çift sayısına göre seçilir:
 * 4 çift → Howell, 5+ → Mitchell.
 */
export function createMovement(
  pairCount: number,
  boardsPerRound: number,
  kind?: MovementKind | null,
  data?: CustomMovementData | null,
  bye?: ByeInfo | null,
): Movement {
  if (kind === 'custom') {
    if (!data) throw new Error('Bu turnuvanın hareket verisi yok')
    return customMovement(data)
  }
  const k = kind ?? (pairCount === 4 ? 'howell' : 'mitchell')
  if (k === 'stationary') return stationary(pairCount, boardsPerRound)
  if (k === 'howell') return howell(pairCount, boardsPerRound, bye)
  return mitchell(pairCount, boardsPerRound, bye)
}

/** Tek kazananlı (çiftler yön değiştirir, tek sıralama): Howell ya da öyle bir Magic Contest hareketi. */
export const isHowell = (m: Movement) => m.type === 'howell' || (m.type === 'custom' && Boolean(m.oneWinner))

/** Çift numaraları tekil mi (bir çift her iki yönde de oturabilir)? Howell ve yön değiştiren Mitchell.
 * Bu hareketlerde isimler 'NS-n' altında tutulur, çift "Çift n" diye yazılır ve masası numarasıyla bulunur. */
export const sharedNumbers = (m: Movement) => isHowell(m) || Boolean(m.type === 'custom' && m.mixed)

/** Turnuva kaydından hareketi oluşturur. */
export function movementOf(t: {
  pairCount: number
  boardsPerRound: number
  movement?: MovementKind | null
  movementData?: CustomMovementData | null
  bye?: ByeInfo | null
}): Movement {
  return createMovement(t.pairCount, t.boardsPerRound, t.movement, t.movementData, t.bye)
}

/** Hareketteki tüm çift numaraları (Howell'de tek liste, Mitchell'de K-G ve D-B ayrı). */
export function pairNumbers(m: Movement): { ns: number[]; ew: number[] } {
  if (m.type === 'custom') {
    // Magic Contest hareketinde numaralar ardışık olmayabilir: dosyadakiler aynen kullanılır
    const plays = m.rounds.flat().filter(a => a.ew !== null)
    const sorted = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b)
    if (m.oneWinner) return { ns: sorted(plays.flatMap(a => [a.ns, a.ew as number])), ew: [] }
    if (m.mixed) {
      // yön değiştiren çiftler evlerine göre gruplanır
      const home = homeSides(plays.map(a => ({ ns: a.ns, ew: a.ew, b: a.boards })))
      const all = sorted(plays.flatMap(a => [a.ns, a.ew as number]))
      return { ns: all.filter(p => home.get(p) === 'NS'), ew: all.filter(p => home.get(p) === 'EW') }
    }
    return { ns: sorted(plays.map(a => a.ns)), ew: sorted(plays.map(a => a.ew as number)) }
  }
  if (isHowell(m)) {
    const all = Array.from({ length: m.pairCount }, (_, i) => i + 1)
    if (m.lateArrival) all.push(m.lateArrival.pair) // sonradan gelen çift
    return { ns: all, ew: [] }
  }
  const tables = Array.from({ length: m.tables }, (_, i) => i + 1)
  return { ns: tables.filter(p => p !== m.missingNS), ew: tables.filter(p => p !== m.missingEW) }
}

/** Bir D-B çiftinin turdaki yeri (masa kartı için). */
export function findEW(m: Movement, round: number, ew: number): TableAssignment | undefined {
  return m.rounds[round - 1]?.find(a => a.ew === ew)
}

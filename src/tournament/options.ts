// Kurulum ekranındaki hareket listesi: çift sayısı ve tur başına board girilince oynatılabilecek bütün
// hareketler (Magic Contest'in "Select a movement" listesi gibi). Kısaltılmış ve Relay hareketleri
// "custom" hareket olarak kaydedilir (telefonlar ve köprü bunu zaten anlıyor).
import {
  createMovement,
  HOWELL_MAX_PAIRS,
  HOWELL_MIN_PAIRS,
  MITCHELL_MIN_PAIRS,
  type ByeInfo,
  type CustomMovementData,
  type Movement,
  type MovementKind,
} from './movement'

export type OptionId = 'stationary' | 'mitchell' | 'relay' | 'howell'

export interface MovementOption {
  id: OptionId
  label: string
  hint: string
  tables: number
  /** tam hareketin tur sayısı (kısaltma bundan az olabilir) */
  maxRounds: number
  /** tek sıralama mı (Howell), K-G / D-B ayrı mı */
  oneWinner: boolean
  /** eksik çift (tek sayıda çift) bu harekette nasıl: tarafı seçilebilir mi */
  byeSide: boolean
}

const mod = (a: number, n: number) => ((a % n) + n) % n

/**
 * Relay Mitchell (çift sayıda masa): 1. masa ile son masa aynı boardları paylaşır, araya bir "boş board
 * standı" konur. D-B çiftleri bir üst masaya, boardlar bir alt yere geçer. Her K-G her D-B ile ve her
 * çift her board setiyle bir kez karşılaşır; atlama (skip) gerekmez, tam tur oynanır.
 */
export function relayMitchell(pairCount: number, boardsPerRound: number): CustomMovementData {
  const n = Math.ceil(pairCount / 2)
  if (n < 4 || n % 2 === 1) throw new Error('Relay Mitchell çift sayıda masa (4, 6, 8…) ister')
  const half = n / 2
  // board yerleri: 0 = 1. ve son masa (paylaşılan), 1..half-1 = masa 2..half, half = stand, half+1.. = masa half+1..n-1
  const posOf = (t: number) => (t === n || t === 1 ? 0 : t <= half ? t - 1 : t)
  const missingEW = pairCount % 2 === 1 ? n : null
  const rounds = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, i) => {
      const t = i + 1
      const set = mod(posOf(t) + r, n)
      const ew = mod(t - 1 - r, n) + 1
      return {
        t,
        ns: t,
        ew: ew === missingEW ? null : ew,
        b: Array.from({ length: boardsPerRound }, (_, k) => set * boardsPerRound + k + 1),
      }
    }),
  )
  return { oneWinner: false, rounds }
}

/** Bu çift sayısıyla oynanabilecek hareketler. */
export function movementOptions(pairCount: number): MovementOption[] {
  const out: MovementOption[] = []
  const tables = Math.ceil(pairCount / 2)
  if (pairCount >= 4 && pairCount % 2 === 0) {
    out.push({
      id: 'stationary',
      label: 'Sabit masalar',
      hint: 'Çiftler bütün akşam aynı masada; boardlar masalar arasında dolaşır. K-G ve D-B ayrı sıralanır.',
      tables,
      maxRounds: 1,
      oneWinner: false,
      byeSide: false,
    })
  }
  if (pairCount >= MITCHELL_MIN_PAIRS) {
    const even = tables % 2 === 0
    out.push({
      id: 'mitchell',
      label: even ? 'Atlamalı Mitchell (Skip)' : 'Mitchell (tek sayıda masa)',
      hint: even
        ? 'K-G sabit, D-B bir üst masaya, boardlar bir alt masaya. Yarıda D-B bir masa atlar; bir tur eksik oynanır.'
        : 'K-G sabit, D-B bir üst masaya, boardlar bir alt masaya. Her K-G her D-B ile oynar.',
      tables,
      maxRounds: even ? tables - 1 : tables,
      oneWinner: false,
      byeSide: pairCount % 2 === 1,
    })
    if (even) {
      out.push({
        id: 'relay',
        label: 'Relay Mitchell',
        hint: `1. ve ${tables}. masa aynı boardları paylaşır, ${tables / 2}. ile ${tables / 2 + 1}. masa arasına boş board standı konur. Atlama yok, tam ${tables} tur.`,
        tables,
        maxRounds: tables,
        oneWinner: false,
        byeSide: false,
      })
    }
  }
  if (pairCount >= HOWELL_MIN_PAIRS && pairCount <= HOWELL_MAX_PAIRS) {
    const full = createMovement(pairCount, 1, 'howell')
    out.push({
      id: 'howell',
      label: 'Howell',
      hint: 'Herkes herkesle oynar; çiftler masa ve yön değiştirir. Tek sıralama. Az tur seçilirse kısa Howell olur.',
      tables: full.tables,
      maxRounds: full.rounds.length,
      oneWinner: true,
      byeSide: false,
    })
  }
  return out
}

export interface BuiltMovement {
  movement: MovementKind
  movementData?: CustomMovementData
  /** turnuva kaydına yazılacak board sayısı (sabit masada toplam, diğerlerinde tur başına) */
  boardsPerRound: number
  bye: ByeInfo | null
  m: Movement
}

/** Seçilen hareketi kayda hazır hâle getirir. Tam ve hazır hareketler kendi adıyla, diğerleri custom. */
export function buildMovement(
  opt: MovementOption,
  pairCount: number,
  boardsPerRound: number,
  rounds: number,
  byeSide: 'NS' | 'EW',
  stationaryBoards: number,
): BuiltMovement {
  if (opt.id === 'stationary') {
    const m = createMovement(pairCount, stationaryBoards, 'stationary')
    return { movement: 'stationary', boardsPerRound: stationaryBoards, bye: null, m }
  }
  const bye = opt.byeSide ? { side: byeSide } : null
  const r = Math.max(1, Math.min(opt.maxRounds, rounds))
  if (opt.id === 'relay') {
    const data = relayMitchell(pairCount, boardsPerRound)
    const movementData = { ...data, rounds: data.rounds.slice(0, r) }
    return { movement: 'custom', movementData, boardsPerRound, bye: null, m: createMovement(pairCount, boardsPerRound, 'custom', movementData) }
  }
  const kind: MovementKind = opt.id === 'howell' ? 'howell' : 'mitchell'
  const full = createMovement(pairCount, boardsPerRound, kind, null, bye)
  if (r >= full.rounds.length) return { movement: kind, boardsPerRound, bye, m: full }
  // kısaltılmış: ilk r tur (oturan masada ew boş kalır)
  const movementData: CustomMovementData = {
    oneWinner: opt.oneWinner,
    rounds: full.rounds.slice(0, r).map(round => round.map(a => ({ t: a.table, ns: a.ns, ew: a.ew, b: a.boards }))),
  }
  return { movement: 'custom', movementData, boardsPerRound, bye: null, m: createMovement(pairCount, boardsPerRound, 'custom', movementData) }
}

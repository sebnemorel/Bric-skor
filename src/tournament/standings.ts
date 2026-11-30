// Matchpoint (yüzde) ve IMP (Butler / datum) hesaplama ve sıralama.
//
// MP:
// Her board, onu oynayan tüm masaların K-G skorları birbiriyle karşılaştırılarak puanlanır:
//   - geçtiğin her skor için 2 puan, eşit olduğun her skor için 1 puan.
//   - bir boardun "top"u (alınabilecek en yüksek puan) = 2 × (o boardu oynayan masa sayısı − 1)
//   - D-B'nin puanı = top − K-G'nin puanı
// Mitchell'de K-G ve D-B çiftleri ayrı ayrı sıralanır (iki kazanan olur).
// Yüzde = toplam puan / toplam top. Böylece daha az board oynayan çift (oturan çift) haksızlığa uğramaz.
//
// IMP (Butler): her boardda K-G skorlarının ortalaması ("datum") alınır; 5 ve daha fazla sonuç varsa
// en yüksek ve en düşük skor ortalamaya katılmaz. Datum 10'a yuvarlanır. Her çift skorunun datumdan
// farkını standart IMP tablosuyla puana çevirir (D-B için tersi). Sıralama toplam IMP'ye göredir.

import type { BoardResult, Results } from './results'

export type ScoringMode = 'imp' | 'mp'

export interface ScoredResult extends BoardResult {
  nsMP: number
  ewMP: number
  top: number
  nsIMP: number
  ewIMP: number
  datum: number
}

export interface Standing {
  pair: number
  mp: number
  top: number
  percent: number // 0-100
  imps: number // toplam IMP
  boards: number // puanlanan board sayısı
  place: string // "1", "2=", ...
}

// Standart IMP tablosu: skor farkı (alt sınır) → IMP
const IMP_STEPS = [20, 50, 90, 130, 170, 220, 270, 320, 370, 430, 500, 600, 750, 900, 1100, 1300, 1500, 1750, 2000, 2250, 2500, 3000, 3500, 4000]

/** IMP'yi işaretli yazar: 3 → "+3", -2 → "-2" */
export const signedImps = (n: number) => (n > 0 ? `+${n}` : `${n}`)

/** Skor farkını IMP'ye çevirir (işaret korunur): 420 → 10, -50 → -2. */
export function toImps(diff: number): number {
  const d = Math.abs(diff)
  let imps = 0
  while (imps < IMP_STEPS.length && d >= IMP_STEPS[imps]) imps++
  return diff < 0 ? -imps : imps
}

/** Bir boardun datumu: ortalama (5+ sonuçta en yüksek ve en düşük hariç), 10'a yuvarlanmış. */
export function datumOf(scores: number[]): number {
  const sorted = [...scores].sort((a, b) => a - b)
  const used = sorted.length >= 5 ? sorted.slice(1, -1) : sorted
  const mean = used.reduce((a, b) => a + b, 0) / used.length
  return Math.round(mean / 10) * 10
}

export interface StandingsResult {
  ns: Standing[]
  ew: Standing[]
  boards: Map<number, ScoredResult[]> // board no → o boardun tüm sonuçları (K-G skoruna göre sıralı)
}

/** Tek bir boardun sonuçlarını matchpointler. */
export function scoreBoard(results: BoardResult[]): ScoredResult[] {
  const top = 2 * (results.length - 1)
  const datum = datumOf(results.map(r => r.nsScore))
  return results
    .map(r => {
      let mp = 0
      for (const other of results) {
        if (other === r) continue
        if (r.nsScore > other.nsScore) mp += 2
        else if (r.nsScore === other.nsScore) mp += 1
      }
      // tek masada oynanmış board puanlanmaz (IMP de 0)
      const nsIMP = results.length > 1 ? toImps(r.nsScore - datum) : 0
      return { ...r, nsMP: mp, ewMP: top - mp, top, nsIMP, ewIMP: -nsIMP || 0, datum }
    })
    .sort((a, b) => b.nsScore - a.nsScore || a.ns - b.ns)
}

/** Sıralamayı yüzdeye (MP) ya da toplam IMP'ye göre dizer, eşitlere aynı sırayı "2=" şeklinde verir. */
function rank(list: Omit<Standing, 'place'>[], mode: ScoringMode): Standing[] {
  const key = (s: Omit<Standing, 'place'>) => (mode === 'imp' ? s.imps : s.percent)
  const sorted = [...list].sort((a, b) => key(b) - key(a) || a.pair - b.pair)
  return sorted.map(s => {
    const firstIndex = sorted.findIndex(o => key(o) === key(s))
    const tied = sorted.filter(o => key(o) === key(s)).length > 1
    return { ...s, place: `${firstIndex + 1}${tied ? '=' : ''}` }
  })
}

const percentOf = (mp: number, top: number) => (top === 0 ? 0 : Math.round((mp / top) * 10000) / 100)

export function computeStandings(results: Results, nsPairs: number[], ewPairs: number[], mode: ScoringMode = 'mp'): StandingsResult {
  // 1) Sonuçları boardlara ayır
  const byBoard = new Map<number, BoardResult[]>()
  for (const r of Object.values(results)) {
    const list = byBoard.get(r.board) ?? []
    list.push(r)
    byBoard.set(r.board, list)
  }

  // 2) Her boardu puanla
  const boards = new Map<number, ScoredResult[]>()
  for (const [board, list] of [...byBoard].sort((a, b) => a[0] - b[0])) {
    boards.set(board, scoreBoard(list))
  }

  // 3) Çiftlerin toplamları (tek kez oynanmış boardların top'u 0'dır, yüzdeye etki etmez)
  const totals = (side: 'ns' | 'ew', pairs: number[]) =>
    pairs.map(pair => {
      let mp = 0
      let top = 0
      let imps = 0
      let count = 0
      for (const list of boards.values()) {
        for (const r of list) {
          if (r[side] !== pair || r.top === 0) continue
          mp += side === 'ns' ? r.nsMP : r.ewMP
          imps += side === 'ns' ? r.nsIMP : r.ewIMP
          top += r.top
          count++
        }
      }
      return { pair, mp, top, imps, boards: count, percent: percentOf(mp, top) }
    })

  return {
    ns: rank(totals('ns', nsPairs), mode),
    ew: rank(totals('ew', ewPairs), mode),
    boards,
  }
}

/** Sıralamanın bir alt kümesini (ör. bir kategori) kendi içinde yeniden sıralar. */
export function rankSubset(list: Standing[], include: (pair: number) => boolean, mode: ScoringMode = 'mp'): Standing[] {
  return rank(
    list.filter(s => include(s.pair)).map(({ place: _place, ...rest }) => rest),
    mode,
  )
}

/**
 * Howell gibi çiftlerin yön değiştirdiği hareketler için tek sıralama:
 * bir çiftin K-G oturduğu boardlardaki K-G puanı + D-B oturduğu boardlardaki D-B puanı.
 */
export function combinedStandings(results: Results, pairs: number[], mode: ScoringMode = 'mp'): StandingsResult {
  const base = computeStandings(results, [], [])
  const list = pairs.map(pair => {
    let mp = 0
    let top = 0
    let imps = 0
    let count = 0
    for (const boardResults of base.boards.values()) {
      for (const r of boardResults) {
        if (r.top === 0) continue
        if (r.ns === pair) {
          mp += r.nsMP
          imps += r.nsIMP
        } else if (r.ew === pair) {
          mp += r.ewMP
          imps += r.ewIMP
        } else continue
        top += r.top
        count++
      }
    }
    return { pair, mp, top, imps, boards: count, percent: percentOf(mp, top) }
  })
  return { ns: rank(list, mode), ew: [], boards: base.boards }
}

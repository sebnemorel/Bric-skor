// "Oyna": bir eli kart kart oynatma. Kurallar: sıra saat yönünde, renge uyma zorunlu, levée'yi en büyük koz
// (yoksa açılan rengin en büyüğü) alır, levée'yi alan bir sonrakini açar.
import type { Seat } from '../scoring/score'
import { parsePbnDeal, toPbn, type Deal, type Suit } from './deal'
import type { Strain } from './analysis'

/** "SA", "HT", "C2" (T = 10) */
export type Card = string
export interface Played {
  seat: Seat
  card: Card
}

const ORDER: Seat[] = ['N', 'E', 'S', 'W']
const RANKS = 'AKQJT98765432'
export const SUITS: Suit[] = ['S', 'H', 'D', 'C']
export const nextSeat = (s: Seat): Seat => ORDER[(ORDER.indexOf(s) + 1) % 4]
export const sideOf = (s: Seat): 'NS' | 'EW' => (s === 'N' || s === 'S' ? 'NS' : 'EW')
/** Rank değeri: A=14 … 2=2 */
export const rankValue = (c: Card) => 14 - RANKS.indexOf(c[1])

export interface PlayState {
  /** her yönün elinde kalan kartlar */
  hands: Record<Seat, Card[]>
  /** tamamlanan levéeler: kartlar ve alan */
  tricks: { cards: Played[]; winner: Seat }[]
  /** oynanmakta olan levée */
  current: Played[]
  /** sıradaki oyuncu (13 levée bittiyse null) */
  toPlay: Seat | null
  /** levée sayıları */
  won: { NS: number; EW: number }
}

export function dealCards(d: Deal): Record<Seat, Card[]> {
  const out = { N: [], E: [], S: [], W: [] } as Record<Seat, Card[]>
  for (const s of ORDER) for (const x of SUITS) for (const r of d[s][x]) out[s].push(`${x}${r}`)
  return out
}

/** Levée'yi kim aldı: koz varsa en büyük koz, yoksa açılan rengin en büyüğü. */
export function trickWinner(cards: Played[], strain: Strain): Seat {
  const led = cards[0].card[0]
  let best = cards[0]
  for (const p of cards.slice(1)) {
    const c = p.card
    const b = best.card
    const trumpC = strain !== 'NT' && c[0] === strain
    const trumpB = strain !== 'NT' && b[0] === strain
    if ((trumpC && !trumpB) || (c[0] === b[0] && rankValue(c) > rankValue(b) && (trumpC || c[0] === led))) best = p
  }
  return best.seat
}

/** Kontrattan ve oynanan kartlardan durumu kurar. İlk atağı deklaranın solundaki yapar. */
export function playState(pbn: string, declarer: Seat, strain: Strain, plays: Card[]): PlayState | null {
  const d = parsePbnDeal(pbn)
  if (!d) return null
  const hands = dealCards(d)
  const tricks: PlayState['tricks'] = []
  let current: Played[] = []
  let toPlay: Seat = nextSeat(declarer)
  const won = { NS: 0, EW: 0 }
  for (const card of plays) {
    if (!legalCards(hands[toPlay], current).includes(card)) return null
    hands[toPlay] = hands[toPlay].filter(c => c !== card)
    current.push({ seat: toPlay, card })
    if (current.length === 4) {
      const w = trickWinner(current, strain)
      tricks.push({ cards: current, winner: w })
      won[sideOf(w)]++
      current = []
      toPlay = w
    } else toPlay = nextSeat(toPlay)
  }
  return { hands, tricks, current, toPlay: tricks.length === 13 ? null : toPlay, won }
}

/** Renge uyma: açılan renkten kart varsa sadece onlar. */
export function legalCards(hand: Card[], current: Played[]): Card[] {
  if (current.length === 0) return hand
  const led = current[0].card[0]
  const follow = hand.filter(c => c[0] === led)
  return follow.length ? follow : hand
}

/** Elde kalan kartlar PBN olarak (oynanmakta olan levée'nin kartları hariç) — DDS için. */
export function remainingPbn(s: PlayState): string {
  const deal = Object.fromEntries(
    ORDER.map(seat => [seat, Object.fromEntries(SUITS.map(x => [x, s.hands[seat].filter(c => c[0] === x).map(c => c[1]).join('')]))]),
  ) as Deal
  return toPbn(deal)
}

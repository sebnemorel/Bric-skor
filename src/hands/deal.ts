// El kayıtları: Duplimate .dlm dosyası okuma ve PBN biçiminde el ("N:Q83.Q872.AT7.QJ2 KT2... ").
import type { Seat } from '../scoring/score'

export type Suit = 'S' | 'H' | 'D' | 'C'
export type Hand = Record<Suit, string> // "AKT9" (T = 10)
export type Deal = Record<Seat, Hand>

const RANKS = 'AKQJT98765432'
const SUITS: Suit[] = ['S', 'H', 'D', 'C']
const SEATS: Seat[] = ['N', 'E', 'S', 'W']

export interface DealRecord {
  board: number
  /** PBN: "N:<kuzey> <doğu> <güney> <batı>", her el "maça.kupa.karo.trefl" */
  deal: string
}

/**
 * Duplimate .dlm: her board 26 harf (a–p). Her harf iki kart: 4 bit, üst 2 bit ilk kart, alt 2 bit ikinci kart;
 * 0 Kuzey, 1 Doğu, 2 Güney, 3 Batı. Kart sırası ♠A…2, ♥A…2, ♦A…2, ♣A…2. "From board"–"To board" dışındakiler dolgu.
 */
export function parseDlm(text: string): DealRecord[] {
  const num = (k: string) => Number(text.match(new RegExp(`^${k}=(\\d+)`, 'mi'))?.[1] ?? NaN)
  const from = num('From board')
  const to = num('To board')
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) throw new Error('Bu bir Duplimate .dlm dosyası değil (From/To board yok).')
  const out: DealRecord[] = []
  for (let b = from; b <= to; b++) {
    const m = text.match(new RegExp(`^Board ${String(b).padStart(2, '0')}=([a-p]{26})`, 'mi'))
    if (!m) throw new Error(`Board ${b} dosyada yok.`)
    const hands: Deal = { N: emptyHand(), E: emptyHand(), S: emptyHand(), W: emptyHand() }
    for (let i = 0; i < 26; i++) {
      const v = m[1].charCodeAt(i) - 97
      for (const [j, owner] of [(v >> 2) & 3, v & 3].entries()) {
        const c = i * 2 + j
        hands[SEATS[owner]][SUITS[Math.floor(c / 13)]] += RANKS[c % 13]
      }
    }
    if (SEATS.some(s => cardCount(hands[s]) !== 13)) throw new Error(`Board ${b}: eller 13'er kart değil, dosya bozuk olabilir.`)
    out.push({ board: b, deal: toPbn(hands) })
  }
  return out
}

const emptyHand = (): Hand => ({ S: '', H: '', D: '', C: '' })
const cardCount = (h: Hand) => SUITS.reduce((n, s) => n + h[s].length, 0)

export function toPbn(d: Deal): string {
  return `N:${SEATS.map(s => SUITS.map(x => d[s][x]).join('.')).join(' ')}`
}

/** PBN el → dört el. Başlangıç yönü N değilse döndürür. */
export function parsePbnDeal(pbn: string): Deal | null {
  const m = pbn.trim().match(/^([NESW]):(.+)$/)
  if (!m) return null
  const parts = m[2].trim().split(/\s+/)
  if (parts.length !== 4) return null
  const start = SEATS.indexOf(m[1] as Seat)
  const d: Deal = { N: emptyHand(), E: emptyHand(), S: emptyHand(), W: emptyHand() }
  for (let i = 0; i < 4; i++) {
    const suits = parts[i].split('.')
    if (suits.length !== 4) return null
    const seat = SEATS[(start + i) % 4]
    SUITS.forEach((s, j) => (d[seat][s] = suits[j].toUpperCase().replace(/10/g, 'T')))
  }
  return d
}

const HCP: Record<string, number> = { A: 4, K: 3, Q: 2, J: 1 }
export const hcp = (h: Hand) => SUITS.reduce((n, s) => n + [...h[s]].reduce((a, c) => a + (HCP[c] ?? 0), 0), 0)

/** Gösterim: T → 10 */
export const showCards = (cards: string) => (cards ? [...cards].map(c => (c === 'T' ? '10' : c)).join(' ') : '—')

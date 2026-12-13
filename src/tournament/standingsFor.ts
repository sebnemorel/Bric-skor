// Bir hareketin sıralaması: Howell tek liste, yön değiştiren Mitchell iki grup (çift toplamı), diğerleri K-G / D-B.
import { isHowell, pairNumbers, type Movement } from './movement'
import type { Results } from './results'
import { combinedStandings, computeStandings, groupStandings, type ScoringMode, type StandingsResult } from './standings'

export function standingsFor(m: Movement, results: Results, mode: ScoringMode = 'mp'): StandingsResult {
  const { ns, ew } = pairNumbers(m)
  if (isHowell(m)) return combinedStandings(results, ns, mode)
  if (m.type === 'custom' && m.mixed) return groupStandings(results, ns, ew, mode)
  return computeStandings(results, ns, ew, mode)
}

// Bir hareketin sıralaması: Howell tek liste, yön değiştiren Mitchell iki grup (çift toplamı), diğerleri K-G / D-B.
import { isHowell, pairNumbers, type Movement } from './movement'
import type { Results } from './results'
import { isMcMatchpoints, mcStandings, type McBoardPage } from '../mc/mcPages'
import { combinedStandings, computeStandings, groupStandings, type ScoringMode, type StandingsResult } from './standings'

export function standingsFor(m: Movement, results: Results, mode: ScoringMode = 'mp'): StandingsResult {
  const { ns, ew } = pairNumbers(m)
  if (isHowell(m)) return combinedStandings(results, ns, mode)
  if (m.type === 'custom' && m.mixed) return groupStandings(results, ns, ew, mode)
  return computeStandings(results, ns, ew, mode)
}

/** Sıralamanın nereden geldiği: Magic Contest (MC'den kurulan turnuvada resmî olan) ya da uygulamanın hesabı. */
export interface StandingsSource {
  kind: 'mc' | 'app'
  /** MC: sayfaların oluşturulduğu saat (HH:MM) */
  at?: string
  /** MC'de sonucu olan board sayısı */
  boards?: number
}

/**
 * Gösterilecek sıralama. Köprü Magic Contest'in board sayfalarını gönderdiyse (ve puanlama MP ise)
 * sıralama MC'nin puanlarından; yoksa uygulamanın kendi hesabı. Board ayrıntıları her zaman uygulamanın.
 */
export function officialStandings(
  m: Movement,
  results: Results,
  mode: ScoringMode,
  mc: McBoardPage[] = [],
): StandingsResult & { source: StandingsSource } {
  const app = standingsFor(m, results, mode)
  const pages = mc.filter(p => p.board >= 1 && p.board <= m.totalBoards)
  if (mode !== 'mp' || !isMcMatchpoints(pages)) return { ...app, source: { kind: 'app' } }
  const st = mcStandings(m, pages)
  const created = pages.map(p => p.created).sort().at(-1) ?? ''
  const at = created.match(/(\d{1,2}):(\d{2})/)?.slice(1, 3).join(':')
  return { ...app, ns: st.ns, ew: st.ew, source: { kind: 'mc', at, boards: pages.length } }
}

/** "Magic Contest'ten · 18:15 · 12 board" / "uygulama hesabı" */
export const sourceText = (s: StandingsSource) =>
  s.kind === 'mc' ? `Magic Contest'ten${s.at ? ` · ${s.at}` : ''} · ${s.boards} board` : 'uygulama hesabı'

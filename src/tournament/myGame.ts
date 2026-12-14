// "Benim turnuvam": oyuncunun kişisel skor kartı ve performansı (Bridgemate uygulamasındaki gibi).
// Oturuş: 1. oyuncu Kuzey (D-B'de Doğu), 2. oyuncu Güney (D-B'de Batı) — Magic Contest'teki gibi.
import type { Seat } from '../scoring/score'
import type { McBoardPage } from '../mc/mcPages'
import { sharedNumbers, type Movement } from './movement'
import type { Side } from './pairs'
import { pairSeat, type MyPair } from './myPair'
import { isArtificial, type Results } from './results'
import type { ScoredResult, Standing } from './standings'
import { officialStandings, type StandingsSource } from './standingsFor'

export type Role = 'declarer' | 'dummy' | 'defender' | 'decl-side'

export interface MyBoard {
  board: number
  round: number
  table: number
  /** bu boardda oturduğumuz yön */
  dir: Side
  opponent: number
  /** girilmiş sonuç (puanlanmış) */
  result: ScoredResult | null
  /** bu boarddan aldığımız MP ve yüzde (board en az iki masada girildiyse) */
  mp: number | null
  top: number
  percent: number | null
  /** pas geçildiyse ve hakem kararında null */
  role: Role | null
  /** bu boardun bütün masalardaki sonuçları (sadece biz oynadıysak) */
  all: ScoredResult[]
}

export interface RoleStat {
  role: Role
  boards: number
  /** puanlanmış boardların ortalama yüzdesi */
  average: number | null
}

export interface MyGame {
  rounds: number
  boardsToPlay: number
  boardsPlayed: number
  standing: Standing | null
  /** sıralamadaki çift sayısı (aynı listede) */
  of: number
  source: StandingsSource
  boards: MyBoard[]
  roles: RoleStat[]
}

/** Bu çiftin oyuncusunun bu yöndeki koltuğu: 1 → K / D, 2 → G / B */
export const seatOf = (dir: Side, idx: 1 | 2): Seat => (dir === 'NS' ? (idx === 1 ? 'N' : 'S') : idx === 1 ? 'E' : 'W')

const sideOfSeat = (s: Seat): Side => (s === 'N' || s === 'S' ? 'NS' : 'EW')

export function roleOf(r: ScoredResult, dir: Side, idx: 1 | 2 | null): Role | null {
  if (isArtificial(r) || r.passed) return null
  const decl = r.declarer
  if (!decl) return null
  if (sideOfSeat(decl) !== dir) return 'defender'
  if (idx === null) return 'decl-side'
  return decl === seatOf(dir, idx) ? 'declarer' : 'dummy'
}

export function myGame(
  m: Movement,
  results: Results,
  me: MyPair,
  idx: 1 | 2 | null,
  mc: McBoardPage[] = [],
): MyGame {
  const st = officialStandings(m, results, 'mp', mc)
  const boards: MyBoard[] = []
  for (let r = 1; r <= m.rounds.length; r++) {
    const s = pairSeat(m, r, me)
    if (!s || s.opponent === null) continue
    for (const b of s.a.boards) {
      const row = st.boards.get(b)?.find(x => x.ns === s.a.ns && x.ew === s.a.ew) ?? null
      const mine = row ? (s.dir === 'NS' ? row.nsMP : row.ewMP) : null
      const top = row?.top ?? 0
      boards.push({
        board: b,
        round: r,
        table: s.table,
        dir: s.dir,
        opponent: s.opponent,
        result: row,
        mp: row && top > 0 ? mine : null,
        top,
        percent: row && top > 0 && mine !== null ? Math.round((mine / top) * 10000) / 100 : null,
        role: row ? roleOf(row, s.dir, idx) : null,
        all: row ? (st.boards.get(b) ?? []) : [],
      })
    }
  }

  // sıralamadaki yerimiz: numaralar tekilse iki listeye de bak
  const lists = [st.ns, st.ew]
  let standing: Standing | null = null
  let of = 0
  const shared = sharedNumbers(m)
  for (const [i, list] of lists.entries()) {
    if (!shared && (i === 0) !== (me.side === 'NS')) continue
    const found = list.find(x => x.pair === me.number)
    if (found) {
      standing = found
      of = list.length
      break
    }
  }

  const order: Role[] = idx === null ? ['decl-side', 'defender'] : ['declarer', 'dummy', 'defender']
  const roles = order.map(role => {
    const mine = boards.filter(b => b.role === role)
    const scored = mine.filter(b => b.percent !== null)
    return {
      role,
      boards: mine.length,
      average: scored.length ? Math.round((scored.reduce((a, b) => a + b.percent!, 0) / scored.length) * 100) / 100 : null,
    }
  })

  return {
    rounds: m.rounds.filter((_, i) => {
      const s = pairSeat(m, i + 1, me)
      return s && s.opponent !== null
    }).length,
    boardsToPlay: boards.length,
    boardsPlayed: boards.filter(b => b.result).length,
    standing: standing && standing.top > 0 ? standing : null,
    of,
    source: st.source,
    boards,
    roles,
  }
}

/** Turnuva sürerken oyuncunun sonuçlarını görebileceği boardlar: kendi masasında sonucu girilmiş olanlar. */
export function boardsSeenBy(m: Movement, results: Results, me: MyPair): Set<number> {
  const seen = new Set<number>()
  for (let r = 1; r <= m.rounds.length; r++) {
    const s = pairSeat(m, r, me)
    if (!s || s.opponent === null) continue
    for (const b of s.a.boards) if (Object.values(results).some(x => x.board === b && x.ns === s.a.ns && x.ew === s.a.ew)) seen.add(b)
  }
  return seen
}

/** Masa telefonu: o masada sonucu girilmiş boardlar. */
export function boardsSeenAtTable(results: Results, table: number): Set<number> {
  return new Set(Object.values(results).filter(x => x.table === table).map(x => x.board))
}

// Uygulamadaki bir skoru Bridgemate'in .bws "ReceivedData" biçimine çevirir (Bridgemate Developer's Guide):
//   Contract: "4 S x", "3 NT", "PASS"   Result: "=", "+1", "-2" (pas'ta boş)
//   Declarer: deklaranın ÇİFT numarası   NS/EW: deklaranın yönü ("N", "S", "E", "W")
// Aynı kurallar köprü programında (public/kopru.ps1) da uygulanır; değiştirirsen ikisini birlikte değiştir.
import type { BoardResult } from '../tournament/results'

export interface ReceivedRecord {
  Section: number
  Table: number
  Round: number
  Board: number
  PairNS: number
  PairEW: number
  Declarer: number
  'NS/EW': string
  Contract: string
  Result: string
}

export function toReceived(r: BoardResult, section: number): ReceivedRecord {
  const base = { Section: section, Table: r.table, Round: r.round, Board: r.board, PairNS: r.ns, PairEW: r.ew }
  if (r.passed || !r.contract || !r.declarer || r.tricks === undefined) {
    return { ...base, Declarer: 0, 'NS/EW': '', Contract: 'PASS', Result: '' }
  }
  const c = r.contract
  const dbl = c.doubling === 'XX' ? ' xx' : c.doubling === 'X' ? ' x' : ''
  const diff = r.tricks - (c.level + 6)
  const ns = r.declarer === 'N' || r.declarer === 'S'
  return {
    ...base,
    Declarer: ns ? r.ns : r.ew,
    'NS/EW': r.declarer,
    Contract: `${c.level} ${c.strain}${dbl}`,
    Result: diff === 0 ? '=' : diff > 0 ? `+${diff}` : `${diff}`,
  }
}

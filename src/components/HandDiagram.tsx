// Bir boardun dört eli (Bridgemate'teki gibi): ortada pusula, köşede dağıtan/zon, yanlarda puanlar.
import { parsePbnDeal, hcp, showCards, type Hand, type Suit } from '../hands/deal'
import { isVulnerable, type Seat } from '../scoring/score'

const SUIT: { s: Suit; sym: string; red: boolean }[] = [
  { s: 'S', sym: '♠', red: false },
  { s: 'H', sym: '♥', red: true },
  { s: 'D', sym: '♦', red: true },
  { s: 'C', sym: '♣', red: false },
]
const DEALER: Seat[] = ['N', 'E', 'S', 'W']
const TR: Record<Seat, string> = { N: 'Kuzey', E: 'Doğu', S: 'Güney', W: 'Batı' }

function HandBox({ hand, seat, name }: { hand: Hand; seat: Seat; name?: string }) {
  return (
    <div className="text-[15px] leading-snug">
      <div className="mb-0.5 text-xs font-semibold text-slate-500">
        {TR[seat]} · {hcp(hand)}
      </div>
      {name && <div className="mb-0.5 max-w-[7.5rem] truncate text-xs font-bold text-slate-800">{name}</div>}
      {SUIT.map(x => (
        <div key={x.s} className="whitespace-nowrap">
          <span className={x.red ? 'text-red-600' : ''}>{x.sym}</span> <span className="font-medium">{showCards(hand[x.s])}</span>
        </div>
      ))}
    </div>
  )
}

/** names: o boardu bizim masada hangi oyuncu hangi elle oynadı (isteğe bağlı) */
export default function HandDiagram({ board, deal, names }: { board: number; deal: string; names?: Partial<Record<Seat, string>> }) {
  const d = parsePbnDeal(deal)
  if (!d) return null
  const dealer = DEALER[(board - 1) % 4]
  const nsVul = isVulnerable(board, 'N')
  const ewVul = isVulnerable(board, 'E')
  const vul = nsVul && ewVul ? 'Herkes zonlu' : nsVul ? 'K-G zonlu' : ewVul ? 'D-B zonlu' : 'Zonsuz'
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="grid grid-cols-3 items-center gap-y-2">
        <div className="self-start text-xs text-slate-500">
          Dağıtan: <b className="text-slate-800">{TR[dealer]}</b>
          <br />
          {vul}
        </div>
        <div className="justify-self-center">
          <HandBox hand={d.N} seat="N" name={names?.N} />
        </div>
        <div />
        <div>
          <HandBox hand={d.W} seat="W" name={names?.W} />
        </div>
        <div className="flex justify-center">
          <div className="grid h-16 w-16 grid-cols-3 grid-rows-3 place-items-center rounded-lg bg-emerald-700 text-[11px] font-bold text-white">
            <span className="col-start-2">K</span>
            <span className="col-start-1 row-start-2">B</span>
            <span className="col-start-3 row-start-2">D</span>
            <span className="col-start-2 row-start-3">G</span>
          </div>
        </div>
        <div className="justify-self-end">
          <HandBox hand={d.E} seat="E" name={names?.E} />
        </div>
        <div />
        <div className="justify-self-center">
          <HandBox hand={d.S} seat="S" name={names?.S} />
        </div>
        <div />
      </div>
    </div>
  )
}

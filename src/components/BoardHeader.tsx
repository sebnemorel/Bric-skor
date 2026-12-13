import { boardInfo, isVulnerable, type Seat } from '../scoring/score'

const SEAT_LABEL = { N: 'Kuzey', E: 'Doğu', S: 'Güney', W: 'Batı' } as const
const SEAT_LETTER = { N: 'K', E: 'D', S: 'G', W: 'B' } as const

/**
 * Bridgemate/Bridgescore gibi board çizimi: ortada board numarası, kenarlarda oturuşlar.
 * Yeşil = zonsuz, kırmızı = zonlu. Dağıtanın harfi beyaz daire içinde.
 */
export function BoardDiagram({ board, size = 'md' }: { board: number; size?: 'sm' | 'md' }) {
  const { dealer } = boardInfo(board)
  const nsRed = isVulnerable(board, 'N')
  const ewRed = isVulnerable(board, 'E')
  const big = size === 'md'
  const cell = (seat: Seat, red: boolean) => (
    <div className={`flex min-h-0 min-w-0 items-center justify-center leading-none ${red ? 'bg-red-600' : 'bg-emerald-500'} font-black text-white`}>
      <span
        className={
          seat === dealer
            ? `flex items-center justify-center rounded-full bg-white text-slate-900 ${big ? 'h-7 w-7 text-base' : 'h-4 w-4 text-[10px]'}`
            : big
              ? 'text-base'
              : 'text-xs'
        }
      >
        {SEAT_LETTER[seat]}
      </span>
    </div>
  )
  return (
    <div
      role="img"
      aria-label={`Board ${board}, dağıtan ${SEAT_LABEL[dealer]}, K-G ${nsRed ? 'kırmızı' : 'yeşil'}, D-B ${ewRed ? 'kırmızı' : 'yeşil'}`}
      className={`grid shrink-0 overflow-hidden rounded-lg border-2 border-slate-800 ${
        big ? 'h-28 w-28 grid-cols-[2rem_minmax(0,1fr)_2rem] grid-rows-[2rem_minmax(0,1fr)_2rem]' : 'h-14 w-14 grid-cols-[1.1rem_minmax(0,1fr)_1.1rem] grid-rows-[1.1rem_minmax(0,1fr)_1.1rem]'
      }`}
    >
      <div className="bg-slate-300" />
      {cell('N', nsRed)}
      <div className="bg-slate-300" />
      {cell('W', ewRed)}
      <div className={`flex min-h-0 min-w-0 items-center justify-center bg-sky-600 leading-none font-black text-white ${big ? 'text-4xl' : 'text-base'}`}>{board}</div>
      {cell('E', ewRed)}
      <div className="bg-slate-300" />
      {cell('S', nsRed)}
      <div className="bg-slate-300" />
    </div>
  )
}

/** Board numarasına göre dağıtan ve zon, yazıyla (küçük alanlar için). */
export function BoardMeta({ board }: { board: number }) {
  const { dealer } = boardInfo(board)
  return (
    <span>
      Dağıtan: {SEAT_LABEL[dealer]} · K-G {isVulnerable(board, 'N') ? 'kırmızı' : 'yeşil'} · D-B {isVulnerable(board, 'E') ? 'kırmızı' : 'yeşil'}
    </span>
  )
}

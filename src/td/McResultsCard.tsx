// Hakem paneli: köprünün Magic Contest'ten getirdiği sonuçlar ve uygulamadakinden farklı olan skorlar.
import type { McBoardPage, McRow } from '../mc/mcPages'
import type { McFix } from './useMcAutoFix'

const signed = (n: number) => (n > 0 ? `+${n}` : String(n))

export default function McResultsCard({ pages, diffs, log, appCalc, setAppCalc, openBoard, clear }: {
  pages: McBoardPage[]
  log: McFix[]
  diffs: { board: number; ns: number; ew: number; mc: McRow; app: number | null }[]
  appCalc: boolean
  setAppCalc: (v: boolean) => void
  openBoard: (board: number) => void
  clear: () => void
}) {
  const created = pages.map(p => p.created).sort().at(-1) ?? ''
  const at = created.match(/(\d{1,2}:\d{2})/)?.[1]
  const changed = diffs.filter(d => d.app !== null)
  const missing = diffs.filter(d => d.app === null)
  const missingBoards = [...new Set(missing.map(d => d.board))]
  const mp = pages.every(p => /matchpoint/i.test(p.scoring))
  return (
    <section className="space-y-3 rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">🎩 Magic Contest'ten gelen sonuçlar</h2>
          <p className="text-sm text-slate-500">
            {pages.length} board{at ? ` · MC'deki son sıralama ${at}` : ''} · köprü getiriyor
          </p>
        </div>
        <div className="flex rounded-lg bg-slate-100 p-1 text-sm font-semibold">
          <button type="button" onClick={() => setAppCalc(false)} className={`rounded-md px-3 py-1.5 ${!appCalc ? 'bg-white shadow-sm' : 'text-slate-500'}`}>
            MC puanları
          </button>
          <button type="button" onClick={() => setAppCalc(true)} className={`rounded-md px-3 py-1.5 ${appCalc ? 'bg-white shadow-sm' : 'text-slate-500'}`}>
            Uygulama hesabı
          </button>
        </div>
      </div>
      {!mp && (
        <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">
          Magic Contest bu turnuvayı MP ile puanlamıyor: sıralama uygulamanın hesabıyla gösteriliyor.
        </p>
      )}
      <p className="text-sm text-slate-600">
        Magic Contest resmî: orada düzeltilen ya da elle girilen skor bu panel açıkken uygulamaya da kendiliğinden yazılır
        (telefonlar, board detayları, sonuç linki). Magic Contest'li turnuvada düzeltmeyi Magic Contest'te yapın; uygulamada
        yapılan düzeltme Magic Contest sayfayı yeniden yazınca onunkine döner. Silinen skor uygulamadan silinmez.
      </p>
      {changed.length === 0 ? (
        <p className="text-sm font-medium text-emerald-700">✓ {missing.length === 0 ? "Magic Contest'teki bütün skorlar uygulamadakilerle aynı." : 'Uygulamadaki skorlar Magic Contest\'tekilerle aynı.'}</p>
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-red-700">
            {changed.length} skor Magic Contest'te farklı ve kendiliğinden düzeltilmedi (hakem kararı, uygulamada daha yeni
            bir düzeltme ya da hareketle uyuşmayan masa). Gerekirse elle düzeltin:
          </p>
          <ul className="divide-y divide-slate-100 text-sm">
            {changed.map(d => (
              <li key={`${d.board}-${d.ns}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
                <button type="button" onClick={() => openBoard(d.board)} className="rounded-md bg-red-100 px-2 py-0.5 font-semibold text-red-800 hover:bg-red-200">
                  Board {d.board}
                </button>
                <span className="text-slate-600">
                  {d.ns}–{d.ew}
                </span>
                <span>
                  MC: <b>{d.mc.contract} {d.mc.declarer} {d.mc.result}</b> {signed(d.mc.score)}
                </span>
                <span className="text-slate-500">uygulama: {signed(d.app ?? 0)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {log.length > 0 && (
        <details className="text-sm" open={log.length <= 5}>
          <summary className="cursor-pointer font-semibold text-indigo-800">
            Magic Contest'ten düzeltilenler ({log.length})
          </summary>
          <ul className="mt-1 divide-y divide-slate-100">
            {log.map((f, i) => (
              <li key={i} className="flex flex-wrap gap-x-3 py-1">
                <span className="font-semibold">Board {f.board}</span>
                <span className="text-slate-600">
                  {f.ns}–{f.ew}
                </span>
                <span>
                  <span className="text-slate-500 line-through">{f.from}</span> → <b>{f.to}</b>
                </span>
                {f.at && <span className="text-slate-500">MC {f.at}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
      {missing.length > 0 && (
        <p className="text-sm text-slate-600">
          {missing.length} skor sadece Magic Contest'te var, uygulamada yok (board {missingBoards.join(', ')}).
        </p>
      )}
      <button type="button" onClick={clear} className="text-sm text-slate-500 underline hover:text-red-700">
        Magic Contest verisini sil
      </button>
    </section>
  )
}

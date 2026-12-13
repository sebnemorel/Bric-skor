// Hakem paneli: köprünün Magic Contest'ten getirdiği sonuçlar ve uygulamadakinden farklı olan skorlar.
import type { McBoardPage, McRow } from '../mc/mcPages'

const signed = (n: number) => (n > 0 ? `+${n}` : String(n))

export default function McResultsCard({ pages, diffs, appCalc, setAppCalc, openBoard, clear }: {
  pages: McBoardPage[]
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
        Oyuncuların ekranı, sonuç linki, büyük ekran ve çıktılar Magic Contest'in puanlarını gösterir. Magic Contest'te
        "Current standing" yeniden yazdırıldıkça güncellenir. Magic Contest'te sonucu olmayan board'lar sıralamaya girmez.
      </p>
      {changed.length === 0 ? (
        <p className="text-sm font-medium text-emerald-700">✓ {missing.length === 0 ? "Magic Contest'teki bütün skorlar uygulamadakilerle aynı." : 'Uygulamadaki skorlar Magic Contest\'tekilerle aynı.'}</p>
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-red-700">
            {changed.length} skor Magic Contest'te farklı. Magic Contest'te düzeltildiyse uygulamada da düzeltin (ya da tersi):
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

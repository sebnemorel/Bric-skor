import { useMemo, useState } from 'react'
import type { Movement } from '../tournament/movement'
import { CATEGORIES, pairCategories, pairNames, type Category } from '../tournament/pairs'
import { formatWithLead, isArtificial } from '../tournament/results'
import { rankSubset, signedImps, type ScoringMode } from '../tournament/standings'
import { officialStandings } from '../tournament/standingsFor'
import { useMcBoards } from '../cloud/useMcBoards'
import SourceBadge from './SourceBadge'
import ScoringToggle from './ScoringToggle'
import { isHowell, sharedNumbers } from '../tournament/movement'
import type { Tournament } from '../tournament/storage'
import { BoardDiagram } from './BoardHeader'
import { BackButton, Card } from './ui'
import { useHands } from '../cloud/useHands'
import HandDiagram from './HandDiagram'

type Side = 'ns' | 'ew'

/** kategori rozetlerinin renkleri */
const CAT_COLOR: Record<Category, string> = {
  Açık: 'bg-slate-200 text-slate-800',
  Karışık: 'bg-violet-100 text-violet-800',
  Kadın: 'bg-pink-100 text-pink-800',
  Senyör: 'bg-amber-100 text-amber-900',
  Genç: 'bg-sky-100 text-sky-800',
}
/** Türkçe büyük/küçük harf ve aksan farkı gözetmeden arama için */
const fold = (t: string) =>
  t
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c] ?? c)

export default function Standings({ tournament, m, back, backLabel = 'Turlar', banner, cloudId, visibleBoards, hideBack }: {
  tournament: Tournament
  /** buluttaki turnuva kimliği (arşivden açılınca); yoksa tournament.cloud.id */
  cloudId?: string
  m: Movement
  back: () => void
  backLabel?: string
  banner?: React.ReactNode
  /** turnuva sürerken oyuncunun sonuçlarını görebileceği boardlar (yoksa hepsi) */
  visibleBoards?: Set<number>
  /** başka bir sayfanın sekmesi olarak gösterilirken geri düğmesi gizlenir */
  hideBack?: boolean
}) {
  const [side, setSide] = useState<Side>('ns')
  const [board, setBoard] = useState<number | null>(null)
  const [category, setCategory] = useState<Category | null>(null)
  const [query, setQuery] = useState('')
  // varsayılan: IMP; Magic Contest turnuvası yüzdeyle puanlanıyorsa yüzde
  const [mode, setMode] = useState<ScoringMode>(tournament.movementData?.scoring === 'imp' ? 'imp' : 'mp')
  const imp = mode === 'imp'

  const howell = isHowell(m) // tek sıralama
  const shared = sharedNumbers(m) // numaralar tekil: isimler 'NS-n' altında
  const mc = useMcBoards(cloudId ?? tournament.cloud?.id)
  const hands = useHands(cloudId ?? tournament.cloud?.id, Object.keys(tournament.results).length)
  const st = useMemo(() => officialStandings(m, tournament.results, mode, mc), [tournament.results, m, mode, mc])

  const pairSide = shared || side === 'ns' ? 'NS' : 'EW'
  const names = tournament.names
  const all = howell || side === 'ns' ? st.ns : st.ew
  // bu tarafta kullanılan kategoriler (filtre butonları için)
  const usedCategories = CATEGORIES.filter(c => all.some(s => pairCategories(names, pairSide, s.pair).includes(c)))
  const activeCategory = category && usedCategories.includes(category) ? category : null
  const ranked = activeCategory ? rankSubset(all, p => pairCategories(names, pairSide, p).includes(activeCategory), mode) : all
  // arama: isim ya da çift numarası (sıra numaraları değişmez)
  const q = fold(query.trim())
  const list = q
    ? ranked.filter(s => fold(`${pairNames(names, pairSide, s.pair)} ${s.pair}`).includes(q) || String(s.pair) === q)
    : ranked
  const prefix = shared ? 'Çift' : side === 'ns' ? 'K-G' : 'D-B'
  const allBoards = [...st.boards.keys()]
  const playedBoards = visibleBoards ? allBoards.filter(b => visibleBoards.has(b)) : allBoards
  const hiddenCount = allBoards.length - playedBoards.length
  const selected = board !== null ? st.boards.get(board) : undefined
  const anyScored = ranked.some(s => s.top > 0)

  return (
    <div className="space-y-4">
      {!hideBack && <BackButton onClick={back}>{backLabel}</BackButton>}
      {banner}

      <Card className="flex items-center justify-between gap-3">
        <div>
          <div className="text-lg font-bold">{tournament.name}</div>
          <div className="text-sm text-slate-500">
            Sıralama · {imp ? 'IMP (Butler)' : 'MP (matchpoint yüzdesi)'}
            {howell ? ' · Howell (tek sıralama)' : ''}
          </div>
          {mode === 'mp' && (mc.length > 0 || st.source.kind === 'mc') && <SourceBadge source={st.source} className="mt-1" />}
        </div>
        <ScoringToggle mode={mode} onChange={setMode} className="shrink-0" />
      </Card>

      {!howell && (
      <nav className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-sm">
        {(['ns', 'ew'] as const).map(s => (
          <button
            key={s}
            type="button"
            onClick={() => setSide(s)}
            className={`h-10 rounded-xl font-medium ${side === s ? 'bg-emerald-700 text-white' : 'text-slate-600'}`}
          >
            {s === 'ns' ? 'K-G' : 'D-B'}
          </button>
        ))}
      </nav>
      )}

      {usedCategories.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {[null, ...usedCategories].map(c => (
            <button
              key={c ?? 'tumu'}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
                activeCategory === c ? 'border-slate-800 bg-slate-800 text-white' : c ? `border-transparent ${CAT_COLOR[c]}` : 'border-slate-300 bg-white'
              }`}
            >
              {c ?? 'Tümü'}
            </button>
          ))}
        </div>
      )}

      {all.length > 2 && (
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="İsim ya da çift no ara…"
          className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3"
        />
      )}

      {!anyScored ? (
        <Card className="text-center text-sm text-slate-500">
          Sıralama için aynı boardun en az iki masada girilmiş olması gerekiyor.
        </Card>
      ) : (
        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Sıra</th>
                <th className="px-3 py-2">Oyuncular</th>
                <th className="px-3 py-2 text-right">{imp ? 'Ort.' : 'MP'}</th>
                <th className="px-3 py-2 text-right">{imp ? 'IMP' : '%'}</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-center text-sm text-slate-500">
                    “{query}” bulunamadı.
                  </td>
                </tr>
              )}
              {list.map(s => (
                <tr key={s.pair} className={`border-t border-slate-100 ${(s.place === '1' || s.place === '1=') && s.top > 0 ? 'bg-amber-50' : ''}`}>
                  <td className="px-3 py-3 font-bold">{s.top > 0 ? s.place : '–'}</td>
                  <td className="px-3 py-3">
                    <div className="font-medium leading-tight">{pairNames(names, pairSide, s.pair) || `${prefix} ${s.pair}`}</div>
                    <div className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
                      <span>
                        {prefix} {s.pair} · {s.boards} board
                      </span>
                      {pairCategories(names, pairSide, s.pair).map(c => (
                        <span key={c} className={`rounded-full px-1.5 py-px text-[11px] font-semibold ${CAT_COLOR[c]}`}>
                          {c}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right text-sm">
                    {s.top === 0 ? '–' : imp ? (s.imps / s.boards).toFixed(2) : `${s.mp}/${s.top}`}
                  </td>
                  <td className="px-3 py-3 text-right text-lg font-bold">
                    {s.top === 0 ? '–' : imp ? signedImps(s.imps) : s.percent.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <Card className="space-y-3">
        <div className="text-sm font-medium text-slate-500">Board detayları</div>
        {playedBoards.length === 0 ? (
          <div className="text-sm text-slate-500">
            {hiddenCount > 0 ? 'Boardları oynadıkça sonuçları burada görünür.' : 'Henüz skor girilmedi.'}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {playedBoards.map(b => (
              <button
                key={b}
                type="button"
                onClick={() => setBoard(board === b ? null : b)}
                className={`h-9 min-w-9 rounded-lg border px-2 text-sm font-semibold ${
                  board === b ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        )}

        {hiddenCount > 0 && (
          <p className="text-xs text-slate-500">
            Turnuva sürerken sadece oynadığınız boardların sonuçları görünür; diğerleri turnuva bitince açılır.
          </p>
        )}

        {selected && board !== null && playedBoards.includes(board) && (
          <div>
            <div className="mb-2 flex items-center gap-3">
              <BoardDiagram board={board} size="sm" />
              <span className="text-lg font-bold">Board {board}</span>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-1">K-G</th>
                  <th className="py-1">D-B</th>
                  <th className="py-1">Kontrat</th>
                  <th className="py-1 text-right">Skor</th>
                  <th className="py-1 text-right">{imp ? 'IMP' : 'MP'}</th>
                </tr>
              </thead>
              <tbody>
                {selected.map(r => (
                  <tr key={r.ns} className="border-t border-slate-100">
                    <td className="py-2">{r.ns}</td>
                    <td className="py-2">{r.ew}</td>
                    <td className="py-2">{formatWithLead(r)}</td>
                    <td className="py-2 text-right font-medium">{isArtificial(r) ? '' : r.nsScore > 0 ? `+${r.nsScore}` : r.nsScore}</td>
                    <td className="py-2 text-right text-slate-600">
                      {imp ? `${signedImps(r.nsIMP)} / ${signedImps(r.ewIMP)}` : `${r.nsMP}–${r.ewMP}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {imp && selected[0].top > 0 && (
              <p className="mt-2 text-xs text-slate-500">Datum (ortalama K-G skoru): {selected[0].datum}</p>
            )}
            {selected[0].top === 0 && (
              <p className="mt-2 text-xs text-slate-500">Bu board henüz tek masada girildi, puanlanmadı.</p>
            )}
            {hands.get(board) && (
              <div className="mt-3">
                <HandDiagram board={board} deal={hands.get(board)!} />
              </div>
            )}
          </div>
        )}
      </Card>

      <p className="px-1 text-xs text-slate-500">
        {imp
          ? 'IMP: her boardda K-G skorlarının ortalaması (datum; 5+ masada en yüksek ve en düşük hariç) alınır, skorunun datumdan farkı IMP tablosuyla puana çevrilir. Sıralama toplam IMP’ye göredir.'
          : 'MP (matchpoint): her boardda geçtiğin her skor için 2, eşit olduğun her skor için 1 puan alırsın. Yüzde = toplam MP / alınabilecek en yüksek MP; sıralama yüzdeye göredir.'}{' '}
        {howell ? 'Howell’de tüm çiftler tek listede sıralanır.' : 'K-G ve D-B ayrı sıralanır.'}
      </p>
    </div>
  )
}

// Hakem paneli · Çıktılar: sonuç listesi, board frekans tabloları, çift skor kartları, masa yön kartları.
// Ekranda önizleme, "Yazdır" ile A4'e basılır (ya da "PDF olarak kaydet").
import { useState, type ReactNode } from 'react'
import ScoringToggle from '../components/ScoringToggle'
import { movementOf, pairNumbers, sharedNumbers, type Movement } from '../tournament/movement'
import { officialStandings, sourceText, type StandingsSource } from '../tournament/standingsFor'
import { useMcBoards } from '../cloud/useMcBoards'
import { CATEGORIES, nameSide, pairCategories, pairLabel, pairNames, type PairNames, type Side } from '../tournament/pairs'
import { isArtificial, type Results } from '../tournament/results'
import {
  rankSubset,
  signedImps,
  type ScoredResult,
  type ScoringMode,
  type Standing,
  type StandingsResult,
} from '../tournament/standings'
import { boardMetaText, boardRange, contractText, guideCard, pairCard, SEAT_TR, tricksText } from './prints'
import type { TdTournament } from './tdStorage'
import { downloadExcel, downloadText, printAsPdf, resultFileName } from './exportResults'
import { useTdLive } from './useTdLive'

type Doc = 'results' | 'travelers' | 'cards' | 'guide'
const FILE_PART: Record<Doc, string> = { results: 'sonuclar', travelers: 'frekans_tablolari', cards: 'skor_kartlari', guide: 'masa_kartlari' }
const DOCS: [Doc, string, string][] = [
  ['results', 'Sonuç listesi', 'Sıralama, MP/IMP, kategoriler'],
  ['travelers', 'Board frekans tabloları', 'Her boardun bütün masalardaki sonuçları'],
  ['cards', 'Çift skor kartları', 'Her çiftin oynadığı boardlar ve puanları'],
  ['guide', 'Masa yön kartları', 'Masaya konur: her tur kim oturur, kim nereye gider'],
]
const KIND: Record<string, string> = { mitchell: 'Mitchell', 'skip-mitchell': 'Mitchell', howell: 'Howell', stationary: 'Sabit masalar', custom: 'Magic Contest hareketi' }

const th = 'border-b border-slate-300 px-1.5 py-1 text-left text-xs font-semibold text-slate-600'
const td = 'border-b border-slate-100 px-1.5 py-1'

function Head({ t, title, mode, note }: { t: TdTournament; title: string; mode?: ScoringMode; note?: string }) {
  return (
    <header className="mb-3 flex items-end justify-between border-b-2 border-slate-800 pb-1">
      <div>
        <div className="text-xs text-slate-500">
          {t.date} · {t.pairCount} çift · {KIND[movementOf(t).type] ?? ''}
          {mode && ` · ${mode === 'imp' ? 'IMP (Butler)' : 'MP (matchpoint)'}`}
          {note && ` · ${note}`}
        </div>
        <h2 className="text-xl font-bold">
          {t.name} — {title}
        </h2>
      </div>
      <div className="text-[10px] text-slate-400">Briç Skor Akdeniz</div>
    </header>
  )
}

function Page({ children, last }: { children: ReactNode; last?: boolean }) {
  return <section className={`rounded-2xl bg-white p-6 shadow-sm print:rounded-none print:p-0 print:shadow-none ${last ? '' : 'print:break-after-page'}`}>{children}</section>
}

// ---------- Sonuç listesi ----------
function RankTable({ list, side, howell, names, mode }: { list: Standing[]; side: Side; howell: boolean; names: PairNames; mode: ScoringMode }) {
  const ns = nameSide(howell, side)
  return (
    <table className="w-full text-sm">
      <thead>
        <tr>
          <th className={`${th} w-10`}>Sıra</th>
          <th className={`${th} w-16`}>Çift</th>
          <th className={th}>Oyuncular</th>
          <th className={`${th} w-20 text-right`}>{mode === 'imp' ? 'IMP' : '%'}</th>
          <th className={`${th} w-24 text-right`}>{mode === 'imp' ? 'Board' : 'Puan / Top'}</th>
        </tr>
      </thead>
      <tbody>
        {list.map(s => (
          <tr key={s.pair} className="break-inside-avoid">
            <td className={`${td} font-bold`}>{s.boards > 0 ? s.place : '–'}</td>
            <td className={`${td} font-semibold whitespace-nowrap`}>{pairLabel(howell, side, s.pair)}</td>
            <td className={td}>
              {pairNames(names, ns, s.pair) || <span className="text-slate-400">—</span>}
              {pairCategories(names, ns, s.pair).length > 0 && (
                <span className="text-xs text-slate-500"> · {pairCategories(names, ns, s.pair).join(', ')}</span>
              )}
            </td>
            <td className={`${td} text-right font-bold tabular-nums`}>
              {s.boards === 0 ? '' : mode === 'imp' ? signedImps(s.imps) : `%${s.percent.toFixed(2)}`}
            </td>
            <td className={`${td} text-right text-slate-600 tabular-nums`}>{mode === 'imp' ? s.boards : `${s.mp} / ${s.top}`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ResultsDoc({ t, st, howell, names, mode }: { t: TdTournament; st: StandingsResult & { source?: StandingsSource }; howell: boolean; names: PairNames; mode: ScoringMode }) {
  const groups: { title: string; side: Side; list: Standing[] }[] = howell && st.ew.length === 0
    ? [{ title: 'Genel sıralama', side: 'NS', list: st.ns }]
    : [
        { title: 'Kuzey-Güney', side: 'NS', list: st.ns },
        { title: 'Doğu-Batı', side: 'EW', list: st.ew },
      ]
  const cats = groups.flatMap(g =>
    CATEGORIES.filter(c => g.list.some(s => pairCategories(names, nameSide(howell, g.side), s.pair).includes(c))).map(c => ({
      title: `${c}${groups.length > 1 ? ` · ${g.title}` : ''}`,
      side: g.side,
      list: rankSubset(g.list, p => pairCategories(names, nameSide(howell, g.side), p).includes(c), mode),
    })),
  )
  return (
    <Page last>
      <Head t={t} title="Sonuç listesi" mode={mode} note={st.source?.kind === 'mc' ? `puanlar ${sourceText(st.source)}` : undefined} />
      <div className="space-y-5">
        {groups.map(g => (
          <div key={g.title}>
            {groups.length > 1 && <h3 className="mb-1 font-bold">{g.title}</h3>}
            <RankTable list={g.list} side={g.side} howell={howell} names={names} mode={mode} />
          </div>
        ))}
        {cats.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 print:grid-cols-2">
            {cats.map(g => (
              <div key={g.title} className="break-inside-avoid">
                <h3 className="mb-1 font-bold">{g.title}</h3>
                <RankTable list={g.list.slice(0, 5)} side={g.side} howell={howell} names={names} mode={mode} />
              </div>
            ))}
          </div>
        )}
      </div>
    </Page>
  )
}

// ---------- Board frekans tabloları ----------
function Traveler({ board, list, mode }: { board: number; list: ScoredResult[]; mode: ScoringMode }) {
  return (
    <div className="break-inside-avoid rounded-lg border border-slate-200 p-2 print:rounded-none">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-base font-bold">Board {board}</span>
        <span className="text-xs text-slate-500">{boardMetaText(board)}</span>
      </div>
      {list.length === 0 ? (
        <p className="text-xs text-slate-400">Sonuç yok</p>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr>
              <th className={th}>K-G</th>
              <th className={th}>D-B</th>
              <th className={th}>Kontrat</th>
              <th className={th}>Oyn.</th>
              <th className={th}>Löve</th>
              <th className={`${th} text-right`}>K-G</th>
              <th className={`${th} text-right`}>D-B</th>
              <th className={`${th} text-right`}>{mode === 'imp' ? 'IMP K-G' : 'P. K-G'}</th>
              <th className={`${th} text-right`}>{mode === 'imp' ? 'IMP D-B' : 'P. D-B'}</th>
            </tr>
          </thead>
          <tbody>
            {list.map(r => (
              <tr key={`${r.ns}-${r.ew}`}>
                <td className={td}>{r.ns}</td>
                <td className={td}>{r.ew}</td>
                <td className={`${td} font-semibold whitespace-nowrap`}>{contractText(r)}</td>
                <td className={td}>{r.declarer && !r.passed ? SEAT_TR[r.declarer] : ''}</td>
                <td className={td}>{tricksText(r)}</td>
                <td className={`${td} text-right tabular-nums`}>{!isArtificial(r) && r.nsScore > 0 ? r.nsScore : ''}</td>
                <td className={`${td} text-right tabular-nums`}>{!isArtificial(r) && r.nsScore < 0 ? -r.nsScore : ''}</td>
                <td className={`${td} text-right font-semibold tabular-nums`}>{r.top === 0 ? '–' : mode === 'imp' ? signedImps(r.nsIMP) : r.nsMP}</td>
                <td className={`${td} text-right font-semibold tabular-nums`}>{r.top === 0 ? '–' : mode === 'imp' ? signedImps(r.ewIMP) : r.ewMP}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {list.length > 0 && mode === 'imp' && list[0].top > 0 && <div className="mt-1 text-right text-[10px] text-slate-500">Datum: {list[0].datum}</div>}
      {list.length > 0 && mode === 'mp' && list[0].top > 0 && <div className="mt-1 text-right text-[10px] text-slate-500">Top: {list[0].top}</div>}
    </div>
  )
}

function TravelersDoc({ t, m, st, mode }: { t: TdTournament; m: Movement; st: StandingsResult; mode: ScoringMode }) {
  const boards = [...new Set(m.rounds.flat().flatMap(a => a.boards))].sort((a, b) => a - b)
  return (
    <Page last>
      <Head t={t} title="Board frekans tabloları" mode={mode} />
      <div className="grid gap-3 lg:grid-cols-2 print:grid-cols-2 print:gap-2">
        {boards.map(b => (
          <Traveler key={b} board={b} list={st.boards.get(b) ?? []} mode={mode} />
        ))}
      </div>
    </Page>
  )
}

// ---------- Çift skor kartları ----------
function CardsDoc({ t, m, st, results, howell, names, mode }: {
  t: TdTournament
  m: Movement
  st: StandingsResult
  results: Results
  howell: boolean
  names: PairNames
  mode: ScoringMode
}) {
  const { ns, ew } = pairNumbers(m)
  const pairs: { side: Side; pair: number }[] = [...ns.map(p => ({ side: 'NS' as Side, pair: p })), ...ew.map(p => ({ side: 'EW' as Side, pair: p }))]
  const standingOf = (side: Side, pair: number) => (howell ? [...st.ns, ...st.ew] : side === 'NS' ? st.ns : st.ew).find(s => s.pair === pair)
  return (
    <div className="space-y-4">
      {pairs.map(({ side, pair }, i) => {
        const rows = pairCard(m, pair, side, st.boards, results, mode)
        const s = standingOf(side, pair)
        const label = pairLabel(howell, side, pair)
        const opp = (r: (typeof rows)[number]) => (r.opponent === null ? 'oturur' : pairLabel(howell, r.side === 'NS' ? 'EW' : 'NS', r.opponent))
        return (
          <Page key={`${side}-${pair}`} last={i === pairs.length - 1}>
            <Head t={t} title={`${label} skor kartı`} mode={mode} />
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-base">
                <b>{label}</b> {pairNames(names, nameSide(howell, side), pair) || ''}
              </div>
              {s && s.boards > 0 && (
                <div className="font-bold">
                  {s.place}. sıra · {mode === 'imp' ? `${signedImps(s.imps)} IMP` : `%${s.percent.toFixed(2)} (${s.mp}/${s.top})`}
                </div>
              )}
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={th}>Tur</th>
                  <th className={th}>Masa</th>
                  {howell && <th className={th}>Yön</th>}
                  <th className={th}>Rakip</th>
                  <th className={th}>Board</th>
                  <th className={th}>Kontrat</th>
                  <th className={th}>Oyn.</th>
                  <th className={th}>Löve</th>
                  <th className={`${th} text-right`}>Skor</th>
                  <th className={`${th} text-right`}>{mode === 'imp' ? 'IMP' : 'Puan'}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={`${r.round}-${r.board}`}>
                    <td className={td}>{r.round}</td>
                    <td className={td}>{r.table}</td>
                    {howell && <td className={td}>{r.side === 'NS' ? 'K-G' : 'D-B'}</td>}
                    <td className={`${td} whitespace-nowrap`}>{opp(r)}</td>
                    <td className={`${td} font-semibold`}>{r.board}</td>
                    <td className={`${td} whitespace-nowrap`}>{r.result ? contractText(r.result) : ''}</td>
                    <td className={td}>{r.result?.declarer && !r.result.passed ? SEAT_TR[r.result.declarer] : ''}</td>
                    <td className={td}>{r.result ? tricksText(r.result) : ''}</td>
                    <td className={`${td} text-right tabular-nums`}>{r.score ?? ''}</td>
                    <td className={`${td} text-right font-semibold tabular-nums`}>{r.points ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Page>
        )
      })}
    </div>
  )
}

// ---------- Masa yön kartları ----------
function GuideDoc({ t, m, howell, names }: { t: TdTournament; m: Movement; howell: boolean; names: PairNames }) {
  const tables = Array.from({ length: m.tables }, (_, i) => i + 1)
  const single = m.rounds.length === 1
  return (
    <div className="grid gap-4 lg:grid-cols-2 print:block">
      {tables.map((table, i) => {
        const rows = guideCard(m, table)
        return (
          <section
            key={table}
            className={`break-inside-avoid rounded-2xl bg-white p-5 shadow-sm print:mb-6 print:rounded-none print:border print:border-slate-400 print:p-3 print:shadow-none ${(i + 1) % 2 === 0 && i < tables.length - 1 ? 'print:break-after-page' : ''}`}
          >
            <div className="mb-2 flex items-baseline justify-between">
              <div className="text-3xl font-black">Masa {table}</div>
              <div className="text-xs text-slate-500">
                {t.name} · {t.date}
              </div>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={th}>Tur</th>
                  <th className={th}>K-G</th>
                  <th className={th}>D-B</th>
                  <th className={th}>Boardlar</th>
                  {!single && <th className={th}>Tur sonunda</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.round}>
                    <td className={`${td} font-bold`}>{r.round}</td>
                    <td className={td}>
                      {r.idleEW ? (
                        <span className="text-slate-400">— (boş)</span>
                      ) : (
                        <>
                          <b>{howell ? `Çift ${r.ns}` : r.ns}</b>{' '}
                          <span className="text-xs text-slate-500">{pairNames(names, 'NS', r.ns)}</span>
                        </>
                      )}
                    </td>
                    <td className={td}>
                      {r.idleEW ? (
                        <span className="text-slate-400">
                          <b>{r.idleEW}</b> oturur
                        </span>
                      ) : r.ew === null ? (
                        <span className="text-slate-400">oturur</span>
                      ) : (
                        <>
                          <b>{howell ? `Çift ${r.ew}` : r.ew}</b>{' '}
                          <span className="text-xs text-slate-500">{pairNames(names, nameSide(howell, 'EW'), r.ew)}</span>
                        </>
                      )}
                    </td>
                    <td className={`${td} font-semibold whitespace-nowrap`}>{boardRange(r.boards)}</td>
                    {!single && (
                      <td className={`${td} text-xs`}>
                        {r.round === rows.length ? (
                          <span className="text-slate-400">son tur</span>
                        ) : (
                          <>
                            {howell && r.nsNext !== null && r.nsNext !== table && <div>Çift {r.ns} → Masa {r.nsNext}</div>}
                            {(r.ew ?? r.idleEW) != null && r.ewNext !== null && r.ewNext !== table && (
                              <div>
                                {howell ? `Çift ${r.ew}` : `D-B ${r.ew ?? r.idleEW}`} → Masa {r.ewNext}
                              </div>
                            )}
                            {r.boardsNext !== null && r.boardsNext !== table && <div>Boardlar → Masa {r.boardsNext}</div>}
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      })}
    </div>
  )
}

export default function Prints({ t }: { t: TdTournament }) {
  const m = movementOf(t)
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  const { results, names, error } = useTdLive(t.id)
  const [doc, setDoc] = useState<Doc>('results')
  const [mode, setMode] = useState<ScoringMode>(t.movementData?.scoring === 'imp' ? 'imp' : 'mp')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const mc = useMcBoards(t.id)
  const st = officialStandings(m, results, mode, mc)
  const entered = Object.keys(results).length

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm print:hidden">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {DOCS.map(([id, label, hint]) => (
            <button
              key={id}
              type="button"
              onClick={() => setDoc(id)}
              className={`rounded-xl border-2 p-3 text-left ${doc === id ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 hover:border-slate-300'}`}
            >
              <div className="font-semibold">{label}</div>
              <div className="text-xs text-slate-500">{hint}</div>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {doc !== 'guide' && <ScoringToggle mode={mode} onChange={setMode} />}
          <span className="text-sm text-slate-500">
            {doc === 'guide' ? 'Turnuvadan önce basılır; isimler girilmişse onlar da yazar.' : `${entered} skor girildi. Turnuva bitmeden basarsan ara sonuç olur.`}
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            {doc !== 'guide' && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setSaving(true)
                  setSaveError(null)
                  downloadExcel(t, results, names, mode, mc)
                    .catch(e => setSaveError(`Excel oluşturulamadı: ${(e as Error).message}`))
                    .finally(() => setSaving(false))
                }}
                className="h-11 rounded-xl border border-emerald-700 bg-white px-4 font-semibold text-emerald-800 disabled:opacity-40"
              >
                {saving ? 'Hazırlanıyor…' : '💾 Excel olarak kaydet'}
              </button>
            )}
            {doc === 'results' && (
              <button
                type="button"
                onClick={() => downloadText(t, results, names, mode, mc)}
                className="h-11 rounded-xl border border-emerald-700 bg-white px-4 font-semibold text-emerald-800"
              >
                📄 Metin (.txt) olarak kaydet
              </button>
            )}
            <button type="button" onClick={() => printAsPdf(t, FILE_PART[doc])} className="h-11 rounded-xl bg-emerald-700 px-5 font-semibold text-white">
              🖨 Yazdır / PDF
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Dosya adı tarihli gelir: <b>{resultFileName(t, FILE_PART[doc])}</b>. PDF için yazdır penceresinde hedef olarak "PDF olarak kaydet"i
          seç. Excel dosyasında sıralama ve bütün board sonuçları ayrı sayfalarda.
        </p>
        {saveError && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{saveError}</p>}
      </section>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 print:hidden">{error}</p>}

      {doc === 'results' && <ResultsDoc t={t} st={st} howell={howell} names={names} mode={mode} />}
      {doc === 'travelers' && <TravelersDoc t={t} m={m} st={st} mode={mode} />}
      {doc === 'cards' && <CardsDoc t={t} m={m} st={st} results={results} howell={howell} names={names} mode={mode} />}
      {doc === 'guide' && <GuideDoc t={t} m={m} howell={howell} names={names} />}
    </div>
  )
}

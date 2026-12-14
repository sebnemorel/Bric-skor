// Skor düzeltme ekranı: board seç → masaya dokun → düzelt/sil.
// Arşivde kulüp yöneticisi, hakem panelinde hakem kullanır; kaydetme işi `save` ile dışarıdan verilir.
import { useState } from 'react'
import type { Movement } from '../tournament/movement'
import {
  cleanAdjustment,
  DEFAULT_ENTRY,
  entryScore,
  isArtificial,
  makeArtificial,
  makeResult,
  type Adjustment,
  resultKey,
  resultToEntry,
  type BoardResult,
  type ContractEntry,
  type Results,
} from '../tournament/results'
import { BoardDiagram } from './BoardHeader'
import { BoardAllResults } from './BoardResultViews'
import ContractForm from './ContractForm'
import { BackButton, Card, ScoreBoxes } from './ui'
import { ArtificialForm, ExtrasForm } from './AdjustmentForm'
import type { ScoringMode } from '../tournament/standings'

type Slot = { round: number; table: number; ns: number }

type Kind = 'contract' | 'artificial'

export default function MasterEditor({ name, m, results, save, onResults, back, backLabel = 'Sıralama', initialBoard, mode = 'mp' }: {
  name: string
  m: Movement
  results: Results
  /** Sunucuya yazar (r = null → siler). true: kaydedildi, false: yetki reddedildi, null: vazgeçildi. */
  save: (board: number, ns: number, r: BoardResult | null) => Promise<boolean | null>
  onResults: (r: Results) => void
  back: () => void
  backLabel?: string
  initialBoard?: number
  /** ceza birimi: yüzde puanlamada % top, IMP'de IMP */
  mode?: ScoringMode
}) {
  const boards = [...new Set(m.rounds.flat().flatMap(a => a.boards))].sort((x, y) => x - y)
  const [board, setBoard] = useState(initialBoard ?? boards[0] ?? 1)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [entry, setEntry] = useState<ContractEntry>(DEFAULT_ENTRY)
  const [kind, setKind] = useState<Kind>('contract')
  const [adj, setAdj] = useState<Adjustment>({})
  const [showAdj, setShowAdj] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const write = async (s: Slot, value: ContractEntry | null) => {
    const a = m.rounds[s.round - 1][s.table - 1]
    const key = resultKey(board, a.ns)
    let r: BoardResult | null = null
    if (value) {
      if (kind === 'artificial') {
        if (!adj.ns || !adj.ew) {
          setError('Yapay skor için K-G ve D-B seçin.')
          return
        }
        r = makeArtificial(a, s.round, board, cleanAdjustment(adj) ?? {})
      } else {
        const { ns: _ns, ew: _ew, ...rest } = adj
        const extra = cleanAdjustment(rest)
        r = makeResult(a, s.round, board, value)
        if (extra) r.adj = extra
      }
    }
    setError(null)
    setBusy(true)
    try {
      const ok = await save(board, a.ns, r)
      if (ok === null) return
      if (!ok) {
        setError('Kaydedilemedi: yetki kabul edilmedi (parola/şifre ya da turnuva kilitli).')
        return
      }
      const next = { ...results }
      if (r) next[key] = r
      else delete next[key]
      onResults(next)
      setSlot(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (slot) {
    const existing = results[resultKey(board, slot.ns)]
    const a = m.rounds[slot.round - 1][slot.table - 1]
    return (
      <div className="space-y-4">
        <BackButton onClick={() => setSlot(null)}>Board {board}</BackButton>
        <Card className="flex items-center gap-4">
          <BoardDiagram board={board} />
          <div className="min-w-0">
            <div className="text-3xl font-bold">Board {board}</div>
            <div className="text-sm text-slate-500">🔑 Yönetici düzeltmesi · Masa {a.table} · K-G {a.ns} vs D-B {a.ew}</div>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200 p-1">
          {(
            [
              ['contract', 'Kontrat'],
              ['artificial', '⚖ Yapay skor'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setKind(id)}
              className={`h-10 rounded-lg text-sm font-semibold ${kind === id ? 'bg-white shadow-sm' : 'text-slate-600'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {kind === 'contract' ? (
          <>
            <ContractForm value={entry} onChange={setEntry} withLead />
            <ScoreBoxes nsScore={entryScore(board, entry)} />
            {showAdj ? (
              <ExtrasForm value={adj} onChange={setAdj} mode={mode} split />
            ) : (
              <button type="button" onClick={() => setShowAdj(true)} className="w-full rounded-xl border border-dashed border-slate-300 py-3 text-sm font-medium text-slate-600">
                ⚖ Hakem kararı ekle (bölünmüş skor / ceza)
              </button>
            )}
          </>
        ) : (
          <>
            <ArtificialForm value={adj} onChange={setAdj} />
            <ExtrasForm value={adj} onChange={setAdj} mode={mode} split={false} />
          </>
        )}
        <p className="text-xs text-slate-500">Hakem kararları Magic Contest'e otomatik gitmez; MC kullanılıyorsa orada da girin.</p>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button
          type="button"
          disabled={busy}
          className="h-14 w-full rounded-2xl bg-emerald-700 text-lg font-semibold text-white disabled:opacity-50"
          onClick={() => void write(slot, entry)}
        >
          {existing ? 'Düzeltmeyi kaydet' : 'Skoru kaydet'}
        </button>
        {existing && (
          <button
            type="button"
            disabled={busy}
            className="h-12 w-full rounded-2xl border border-red-200 bg-white font-medium text-red-700"
            onClick={() => {
              if (window.confirm(`Board ${board}, Masa ${a.table} skoru silinsin mi?`)) void write(slot, null)
            }}
          >
            Skoru sil
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <BackButton onClick={back}>{backLabel}</BackButton>
      <Card>
        <div className="text-lg font-bold">🔑 Skor düzelt</div>
        <div className="text-sm text-slate-500">{name} · Board seç, sonra düzeltilecek masaya dokun.</div>
      </Card>
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {boards.map(b => (
          <button
            key={b}
            type="button"
            onClick={() => setBoard(b)}
            className={`h-11 min-w-11 shrink-0 rounded-xl px-2 font-semibold ${
              b === board ? 'bg-emerald-700 text-white' : 'bg-white text-slate-700 shadow-sm'
            }`}
          >
            {b}
          </button>
        ))}
      </div>
      <BoardAllResults
        m={m}
        results={results}
        board={board}
        onPick={s => {
          const r = results[resultKey(board, s.ns)]
          setEntry(r && !isArtificial(r) ? resultToEntry(r) : DEFAULT_ENTRY)
          setAdj(r?.adj ?? {})
          setKind(r && isArtificial(r) ? 'artificial' : 'contract')
          setShowAdj(Boolean(r?.adj && !isArtificial(r)))
          setError(null)
          setSlot(s)
        }}
      />
    </div>
  )
}

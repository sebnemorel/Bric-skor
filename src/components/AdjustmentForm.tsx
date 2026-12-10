// Hakem kararı formu: yapay skor (A+/A/A−), bölünmüş skor ve ceza.
import { ARTIFICIAL, type Adjustment, type Artificial } from '../tournament/results'
import type { ScoringMode } from '../tournament/standings'
import { Card } from './ui'

const KINDS = Object.keys(ARTIFICIAL) as Artificial[]

const PRESETS: { label: string; hint: string; ns: Artificial; ew: Artificial }[] = [
  { label: 'İki taraf da suçsuz', hint: 'Board oynanamadı (ör. zaman yetmedi): ikisine de A+', ns: 'A+', ew: 'A+' },
  { label: 'Ortalama', hint: 'İkisine de A (%50)', ns: 'A', ew: 'A' },
  { label: 'K-G suçlu', hint: 'K-G A−, D-B A+', ns: 'A-', ew: 'A+' },
  { label: 'D-B suçlu', hint: 'K-G A+, D-B A−', ns: 'A+', ew: 'A-' },
  { label: 'İkisi de suçlu', hint: 'İkisine de A−', ns: 'A-', ew: 'A-' },
]

function NumberField({ label, value, onChange, unit, signed = false }: {
  label: string
  value: number | undefined
  onChange: (v: number | undefined) => void
  unit: string
  signed?: boolean
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="w-24 shrink-0 font-medium text-slate-600">{label}</span>
      <input
        type="text"
        inputMode={signed ? 'text' : 'numeric'}
        className="h-10 w-24 rounded-lg border border-slate-300 px-2 text-right tabular-nums"
        value={value === undefined ? '' : String(value)}
        onChange={e => {
          const raw = e.target.value.replace(',', '.').replace(/[^0-9.-]/g, '')
          if (raw === '' || raw === '-') return onChange(undefined)
          const n = Number(raw)
          if (Number.isFinite(n)) onChange(signed ? Math.round(n) : Math.abs(n))
        }}
        placeholder="–"
      />
      <span className="text-slate-500">{unit}</span>
    </label>
  )
}

/** Yapay skor seçimi (iki taraf için ayrı). */
export function ArtificialForm({ value, onChange }: { value: Adjustment; onChange: (a: Adjustment) => void }) {
  return (
    <Card className="space-y-3">
      <div className="text-sm font-medium text-slate-500">Hızlı seçim</div>
      <div className="grid gap-2 sm:grid-cols-2">
        {PRESETS.map(p => {
          const on = value.ns === p.ns && value.ew === p.ew
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => onChange({ ...value, ns: p.ns, ew: p.ew })}
              className={`rounded-xl border px-3 py-2 text-left ${on ? 'border-emerald-700 bg-emerald-50' : 'border-slate-200 bg-white'}`}
            >
              <div className="font-semibold">{p.label}</div>
              <div className="text-xs text-slate-500">{p.hint}</div>
            </button>
          )
        })}
      </div>
      {(['ns', 'ew'] as const).map(side => (
        <div key={side} className="flex flex-wrap items-center gap-2">
          <span className="w-12 font-semibold">{side === 'ns' ? 'K-G' : 'D-B'}</span>
          {KINDS.map(k => (
            <button
              key={k}
              type="button"
              onClick={() => onChange({ ...value, [side]: k })}
              className={`h-10 rounded-lg px-3 text-sm font-semibold ${value[side] === k ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'}`}
              title={ARTIFICIAL[k].label}
            >
              {k === 'A-' ? 'A−' : k} <span className="font-normal opacity-80">%{ARTIFICIAL[k].pct}</span>
            </button>
          ))}
        </div>
      ))}
      <p className="text-xs text-slate-500">
        Yüzdede A+ = %60, A = %50, A− = %40; IMP'de +3 / 0 / −3. Diğer masaların sonuçları kendi aralarında puanlanır.
      </p>
    </Card>
  )
}

/** Bölünmüş skor ve ceza (kontratlı sonuçta) ya da sadece ceza (yapay skorda). */
export function ExtrasForm({ value, onChange, mode, split }: {
  value: Adjustment
  onChange: (a: Adjustment) => void
  mode: ScoringMode
  split: boolean
}) {
  const penKey = mode === 'imp' ? ({ ns: 'nsPenImp', ew: 'ewPenImp' } as const) : ({ ns: 'nsPen', ew: 'ewPen' } as const)
  return (
    <Card className="space-y-3">
      {split && (
        <div className="space-y-1">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={value.ewScore !== undefined}
              onChange={e => onChange({ ...value, ewScore: e.target.checked ? 0 : undefined })}
            />
            Bölünmüş skor: D-B başka bir skorla puanlansın
          </label>
          {value.ewScore !== undefined && (
            <div className="pl-7">
              <NumberField label="D-B skoru" value={value.ewScore} onChange={v => onChange({ ...value, ewScore: v ?? 0 })} unit="(K-G gözüyle, ör. −50)" signed />
              <p className="mt-1 text-xs text-slate-500">K-G yukarıdaki skorla, D-B bu skorla puanlanır.</p>
            </div>
          )}
        </div>
      )}
      <div className="space-y-2">
        <div className="text-sm font-medium text-slate-500">Ceza (puandan düşülür)</div>
        <NumberField label="K-G cezası" value={value[penKey.ns]} onChange={v => onChange({ ...value, [penKey.ns]: v })} unit={mode === 'imp' ? 'IMP' : '% (board top’unun)'} />
        <NumberField label="D-B cezası" value={value[penKey.ew]} onChange={v => onChange({ ...value, [penKey.ew]: v })} unit={mode === 'imp' ? 'IMP' : '% (board top’unun)'} />
        <p className="text-xs text-slate-500">
          {mode === 'imp' ? 'Genelde 3 IMP.' : 'Genelde %25 (çeyrek top) ya da %50.'} Ceza sadece cezalı çiftin puanını düşürür.
        </p>
      </div>
    </Card>
  )
}

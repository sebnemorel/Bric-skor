// Sıralama puanlaması seçimi: MP (matchpoint yüzdesi, varsayılan) ya da IMP.
import type { ScoringMode } from '../tournament/standings'

export default function ScoringToggle({ mode, onChange, className = '' }: {
  mode: ScoringMode
  onChange: (m: ScoringMode) => void
  className?: string
}) {
  return (
    <div role="radiogroup" aria-label="Puanlama" className={`inline-flex gap-1 rounded-xl bg-slate-100 p-1 ${className}`}>
      {(
        [
          ['mp', 'MP'],
          ['imp', 'IMP'],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={mode === id}
          onClick={() => onChange(id)}
          className={`h-8 rounded-lg px-3 text-sm font-semibold ${mode === id ? 'bg-white shadow-sm' : 'text-slate-500'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}


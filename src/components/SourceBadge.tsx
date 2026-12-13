// Sıralamanın kaynağı: Magic Contest'in puanları ya da uygulamanın kendi hesabı.
import { sourceText, type StandingsSource } from '../tournament/standingsFor'

export default function SourceBadge({ source, className = '' }: { source: StandingsSource; className?: string }) {
  const mc = source.kind === 'mc'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${mc ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'} ${className}`}
      title={mc ? "Puanlar Magic Contest'in son sıralamasından alındı" : 'Puanlar uygulamanın kendi hesabı'}
    >
      {mc ? '🎩 ' : ''}
      {sourceText(source)}
    </span>
  )
}

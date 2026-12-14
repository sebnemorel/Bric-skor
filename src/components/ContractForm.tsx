// Kontrat, deklaran ve sonucu seçme formu. Hesaplayıcı ve turnuva skor girişi bunu kullanır.
import type { Contract, Seat, Strain } from '../scoring/score'
import { useState } from 'react'
import { LEAD_RANKS, LEAD_SUITS, LEADER, type ContractEntry } from '../tournament/results'
import { Card, Chip, RoundButton } from './ui'

const STRAINS: { value: Strain; label: string; color: string }[] = [
  { value: 'C', label: '♣', color: 'text-slate-900' },
  { value: 'D', label: '♦', color: 'text-red-600' },
  { value: 'H', label: '♥', color: 'text-red-600' },
  { value: 'S', label: '♠', color: 'text-slate-900' },
  { value: 'NT', label: 'NT', color: 'text-slate-900' },
]
const SEATS: { value: Seat; label: string }[] = [
  { value: 'N', label: 'Kuzey' },
  { value: 'E', label: 'Doğu' },
  { value: 'S', label: 'Güney' },
  { value: 'W', label: 'Batı' },
]

export default function ContractForm({ value, onChange, withLead = false, leadRequired = false }: {
  value: ContractEntry
  /** ilk atak kartı sorulsun (turnuvada; hesaplayıcıda yok) */
  withLead?: boolean
  /** ilk atak seçilmemişse kartta uyarı göster (oyuncu girişi: zorunlu) */
  leadRequired?: boolean
  onChange: (v: ContractEntry) => void
}) {
  const { passed, contract, declarer, result } = value
  const set = (patch: Partial<ContractEntry>) => onChange({ ...value, ...patch })
  const setContract = (patch: Partial<Contract>) => {
    const c = { ...contract, ...patch }
    // seviye değişince sonucu geçerli aralıkta tut
    const r = Math.min(Math.max(result, -(c.level + 6)), 7 - c.level)
    onChange({ ...value, passed: false, contract: c, result: r })
  }

  const tricks = contract.level + 6 + result

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="text-sm font-medium text-slate-500">Kontrat</div>
        <button
          type="button"
          onClick={() => set({ passed: !passed })}
          aria-pressed={passed}
          className={`h-14 w-full rounded-xl text-2xl font-black tracking-widest ${
            passed ? 'bg-emerald-700 text-white' : 'border-2 border-slate-300 bg-white text-slate-700'
          }`}
        >
          PAS
        </button>
        <div className={passed ? 'pointer-events-none space-y-3 opacity-30' : 'space-y-3'}>
          <div className="grid grid-cols-7 gap-1.5">
            {([1, 2, 3, 4, 5, 6, 7] as const).map(l => (
              <Chip key={l} active={!passed && contract.level === l} onClick={() => setContract({ level: l })}>
                {l}
              </Chip>
            ))}
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {STRAINS.map(s => (
              <Chip
                key={s.value}
                active={!passed && contract.strain === s.value}
                onClick={() => setContract({ strain: s.value })}
                className={s.color}
              >
                {s.label}
              </Chip>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <Chip active={!passed && contract.doubling === ''} onClick={() => setContract({ doubling: '' })}>—</Chip>
            <Chip active={!passed && contract.doubling === 'X'} onClick={() => setContract({ doubling: 'X' })}>X</Chip>
            <Chip active={!passed && contract.doubling === 'XX'} onClick={() => setContract({ doubling: 'XX' })}>XX</Chip>
          </div>
        </div>
      </Card>

      {!passed && (
        <>
          <Card className="space-y-3">
            <div className="text-sm font-medium text-slate-500">Deklaran</div>
            <div className="grid grid-cols-4 gap-1.5">
              {SEATS.map(s => (
                <Chip key={s.value} active={declarer === s.value} onClick={() => set({ declarer: s.value })} className="text-base">
                  {s.label}
                </Chip>
              ))}
            </div>
          </Card>

          {withLead && <LeadPicker value={value.lead} declarer={declarer} required={leadRequired} onChange={lead => set({ lead })} />}

          <Card>
            <div className="mb-2 text-sm font-medium text-slate-500">Sonuç</div>
            <div className="flex items-center justify-between">
              <RoundButton size="lg" disabled={result <= -(contract.level + 6)} onClick={() => set({ result: result - 1 })}>−</RoundButton>
              <div className="text-center">
                <div className="text-3xl font-bold">{result === 0 ? '=' : result > 0 ? `+${result}` : result}</div>
                <div className="text-xs text-slate-500">{tricks} levée</div>
              </div>
              <RoundButton size="lg" disabled={result >= 7 - contract.level} onClick={() => set({ result: result + 1 })}>+</RoundButton>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}

/** İlk atak: önce renk, renk seçilince kartlar açılır (yer kaplamasın diye). */
function LeadPicker({ value, declarer, required, onChange }: {
  value: string | undefined
  declarer: Seat
  required: boolean
  onChange: (lead: string | undefined) => void
}) {
  const suit = value?.[0]
  const rank = value?.slice(1)
  const [open, setOpen] = useState<string | null>(null)
  const shown = open ?? suit ?? null
  const leader = SEATS.find(s => s.value === LEADER[declarer])!.label
  return (
    <Card className={`space-y-2 ${required && !value ? 'ring-2 ring-amber-400' : ''}`}>
      <div className="flex items-baseline justify-between">
        <div className="text-sm font-medium text-slate-500">İlk atak</div>
        <div className="text-xs text-slate-500">{leader} atar</div>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {LEAD_SUITS.map(s => (
          <Chip
            key={s.value}
            active={shown === s.value}
            onClick={() => {
              setOpen(s.value)
              // renk değişince seçili kart o renge taşınır
              if (rank) onChange(`${s.value}${rank}`)
            }}
            className="flex h-14 flex-col items-center justify-center leading-none"
          >
            <span className={`text-2xl ${s.red ? 'text-red-600' : ''}`}>{s.symbol}</span>
            <span className="text-[11px] font-medium">{s.name}</span>
          </Chip>
        ))}
      </div>
      {shown && (
        <div className="grid grid-cols-7 gap-1.5">
          {LEAD_RANKS.map(r => (
            <Chip key={r} active={value === `${shown}${r}`} onClick={() => onChange(`${shown}${r}`)}>
              {r}
            </Chip>
          ))}
        </div>
      )}
      {required && !value && <p className="text-xs font-medium text-amber-700">İlk atağı seçin: önce renk, sonra kart.</p>}
    </Card>
  )
}

// Çift isimleri: düzenleme formu ve tüm çiftler listesi.

import { useState } from 'react'
import { sharedNumbers, pairNumbers, type Movement } from '../tournament/movement'
import {
  CATEGORIES,
  pairCategories,
  pairKey,
  pairLabel,
  pairNames,
  type Category,
  type PairInfo,
  type PairNames,
  type Side,
} from '../tournament/pairs'
import { BackButton, Card } from './ui'
import { personKeys } from '../td/duplicates'

// ---------------- Düzenleme formu ----------------

export function PairEditor({ howell = false, side, number, names, onSave, back, backLabel }: {
  howell?: boolean
  side: Side
  number: number
  names: PairNames | undefined
  onSave: (key: string, info: PairInfo) => void
  back: () => void
  backLabel: string
}) {
  const key = pairKey(side, number)
  const current = names?.[key]
  const [player1, setPlayer1] = useState(current?.player1 ?? '')
  const [player2, setPlayer2] = useState(current?.player2 ?? '')
  const [mp1, setMp1] = useState(current?.mp1 ?? '')
  const [mp2, setMp2] = useState(current?.mp2 ?? '')
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 10)
  const [categories, setCategories] = useState<Category[]>(current?.categories ?? [])
  const toggle = (c: Category) =>
    setCategories(prev => CATEGORIES.filter(x => (x === c ? !prev.includes(c) : prev.includes(x))))

  const input = 'mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-lg'
  const [error, setError] = useState<string | null>(null)
  // aynı oyuncu başka bir çiftte kayıtlıysa kaydedilmez
  const clashWith = () => {
    const mine = [...personKeys(mp1, player1), ...personKeys(mp2, player2)]
    for (const [k, p] of Object.entries(names ?? {})) {
      if (k === key || !p) continue
      const theirs = new Set([...personKeys(p.mp1, p.player1), ...personKeys(p.mp2, p.player2)])
      if (mine.some(x => theirs.has(x))) {
        const [s, n] = k.split('-')
        return pairLabel(howell, s as Side, Number(n))
      }
    }
    return null
  }

  return (
    <div className="space-y-4">
      <BackButton onClick={back}>{backLabel}</BackButton>

      <Card className="text-center">
        <div className="text-sm text-slate-500">Çift</div>
        <div className="text-3xl font-bold">{pairLabel(howell, side, number)}</div>
      </Card>

      <Card className="space-y-3">
        <p className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-900">
          Lisans (masterpoint) numaranızı yazmanız yeterli; isim hakem bilgisayarından birkaç saniyede gelir. Numarası olmayan
          misafir için sadece ismi yazın.
        </p>
        {(
          [
            ['1. oyuncu', mp1, setMp1, player1, setPlayer1],
            ['2. oyuncu', mp2, setMp2, player2, setPlayer2],
          ] as const
        ).map(([title, mp, setMp, name, setName]) => (
          <div key={title} className="grid grid-cols-[7.5rem_1fr] gap-2">
            <label className="block">
              <span className="text-sm font-medium text-slate-500">Lisans no</span>
              <input
                className={input}
                inputMode="numeric"
                value={mp}
                onChange={e => setMp(digits(e.target.value))}
                placeholder="070598"
                autoComplete="off"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-500">{title}</span>
              <input className={input} value={name} onChange={e => setName(e.target.value)} placeholder={mp ? 'hakemden gelecek' : 'Ad Soyad'} autoComplete="off" />
            </label>
          </div>
        ))}

        <div>
          <span className="text-sm font-medium text-slate-500">Kategoriler (birden fazla seçilebilir)</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {CATEGORIES.map(c => (
              <button
                key={c}
                type="button"
                aria-pressed={categories.includes(c)}
                onClick={() => toggle(c)}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
                  categories.includes(c) ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white'
                }`}
              >
                {categories.includes(c) && '✓ '}
                {c}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{error}</p>}
      <button
        type="button"
        className="h-14 w-full rounded-2xl bg-emerald-700 text-lg font-semibold text-white"
        onClick={() => {
          const other = clashWith()
          if (other) {
            setError(`Bu oyuncu zaten ${other} çiftinde kayıtlı. Numarayı kontrol edin ya da hakeme söyleyin.`)
            return
          }
          // numara değiştiyse ve isim elle değiştirilmediyse eski isim silinir: hakem bilgisayarı yenisini yazar
          const n1 = mp1 !== (current?.mp1 ?? '') && player1 === (current?.player1 ?? '') ? '' : player1
          const n2 = mp2 !== (current?.mp2 ?? '') && player2 === (current?.player2 ?? '') ? '' : player2
          onSave(key, { ...current, player1: n1, player2: n2, categories, mp1: mp1 || undefined, mp2: mp2 || undefined })
          back()
        }}
      >
        Kaydet
      </button>
      <p className="px-1 text-xs text-slate-500">
        İsim yanlış çıkarsa hakeme söyleyin; düzeltmeyi hakem yapar.
      </p>
    </div>
  )
}

// ---------------- Tüm çiftler ----------------

function PairList({ howell, split = false, side, pairs, names, openPair }: {
  howell: boolean
  split?: boolean
  side: Side
  pairs: number[]
  names: PairNames | undefined
  openPair: (side: Side, number: number) => void
}) {
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
      <div className="bg-slate-50 px-4 py-2 text-xs font-semibold uppercase text-slate-500">
        {howell && !split ? 'Çiftler' : side === 'NS' ? 'Kuzey-Güney' : 'Doğu-Batı'}
      </div>
      {pairs.map(n => {
        const label = pairNames(names, side, n)
        const cat = pairCategories(names, side, n).join(', ')
        return (
          <button
            key={n}
            type="button"
            onClick={() => openPair(side, n)}
            className="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-3 text-left active:bg-emerald-50"
          >
            <span className="w-14 shrink-0 text-sm font-bold text-slate-500">{pairLabel(howell, side, n)}</span>
            <span className={`flex-1 ${label ? 'font-medium' : 'text-sm text-slate-400'}`}>{label || 'İsim girilmedi'}</span>
            {cat && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{cat}</span>}
            <span className="text-slate-400">›</span>
          </button>
        )
      })}
    </section>
  )
}


export function PairsView({ m, names, openPair, back }: {
  m: Movement
  names: PairNames | undefined
  openPair: (side: Side, number: number) => void
  back: () => void
}) {
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  const { ns, ew } = pairNumbers(m)
  const filled = [...ns.map(n => pairNames(names, 'NS', n)), ...ew.map(n => pairNames(names, 'EW', n))].filter(Boolean).length

  return (
    <div className="space-y-4">
      <BackButton onClick={back}>Turlar</BackButton>
      <Card>
        <div className="text-lg font-bold">Çiftler ve isimler</div>
        <div className="text-sm text-slate-500">
          {filled} / {ns.length + ew.length} çiftin ismi girildi. Düzenlemek için çifte dokun.
        </div>
      </Card>
      <PairList howell={howell} split={ew.length > 0} side="NS" pairs={ns} names={names} openPair={openPair} />
      {ew.length > 0 && <PairList howell={howell} split side="EW" pairs={ew} names={names} openPair={openPair} />}
    </div>
  )
}

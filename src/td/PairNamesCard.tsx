// Hakem paneli · turnuva sürerken çiftlerin isimlerini görme ve düzeltme (lisans no → isim vize listesinden).
import { useState } from 'react'
import { upsertPair, type Player } from '../cloud/api'
import { isHowell, pairNumbers, type Movement } from '../tournament/movement'
import { nameSide, pairCategoriesFromPlayers, pairKey, pairLabel, type PairInfo, type PairNames, type Side } from '../tournament/pairs'
import { buildLookup, loadVize } from './vize'

type Draft = { mp1: string; player1: string; mp2: string; player2: string }

const toDraft = (p: PairInfo | undefined): Draft => ({ mp1: p?.mp1 ?? '', player1: p?.player1 ?? '', mp2: p?.mp2 ?? '', player2: p?.player2 ?? '' })

function Row({ tid, side, n, howell, info, find }: {
  tid: string
  side: Side
  n: number
  howell: boolean
  info: PairInfo | undefined
  find: ReturnType<typeof buildLookup>
}) {
  const [d, setD] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const key = pairKey(nameSide(howell, side), n)
  const names = [info?.player1, info?.player2].filter(s => s?.trim()).join(' – ')

  if (!d) {
    return (
      <button type="button" onClick={() => setD(toDraft(info))} className="flex w-full items-center gap-3 border-t border-slate-100 px-2 py-2 text-left hover:bg-emerald-50">
        <span className="w-14 shrink-0 font-semibold">{pairLabel(howell, side, n)}</span>
        <span className={`flex-1 ${names ? '' : 'text-slate-400'}`}>{names || 'isim yok'}</span>
        <span className="text-xs text-emerald-800">✏️ düzelt</span>
      </button>
    )
  }

  const hint = (no: string) => (no.trim() ? find(no.trim())?.name : undefined)
  const save = async () => {
    setBusy(true)
    setErr(null)
    try {
      const a = d.mp1.trim()
      const b = d.mp2.trim()
      const player1 = d.player1.trim() || hint(a) || ''
      const player2 = d.player2.trim() || hint(b) || ''
      const cats = info?.categories?.length ? info.categories : pairCategoriesFromPlayers(find(a)?.categories, find(b)?.categories)
      await upsertPair(tid, key, { ...(info ?? {}), player1, player2, mp1: a || undefined, mp2: b || undefined, categories: cats })
      setD(null)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const field = (k: keyof Draft, placeholder: string, cls: string) => (
    <input
      value={d[k]}
      onChange={e => setD({ ...d, [k]: k.startsWith('mp') ? e.target.value.replace(/\D/g, '') : e.target.value })}
      placeholder={placeholder}
      inputMode={k.startsWith('mp') ? 'numeric' : 'text'}
      className={`h-10 rounded-lg border border-slate-300 px-2 ${cls}`}
    />
  )
  return (
    <div className="space-y-2 border-t border-slate-100 bg-emerald-50/50 px-2 py-3">
      <div className="font-semibold">{pairLabel(howell, side, n)}</div>
      {([1, 2] as const).map(i => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          {field(`mp${i}`, 'Lisans no', 'w-28')}
          {field(`player${i}`, hint(d[`mp${i}`]) ?? `${i}. oyuncu`, 'min-w-48 flex-1')}
          {d[`mp${i}`] && !d[`player${i}`] && (
            <span className="text-xs text-slate-500">{hint(d[`mp${i}`]) ? '← vize listesinden gelecek' : 'vize listesinde yok: ismi yazın'}</span>
          )}
        </div>
      ))}
      {err && <p className="text-sm text-red-700">{err}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => void save()} className="h-10 rounded-lg bg-emerald-700 px-4 font-semibold text-white disabled:opacity-50">
          {busy ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
        <button type="button" onClick={() => setD(null)} className="h-10 rounded-lg bg-slate-100 px-4">
          Vazgeç
        </button>
      </div>
    </div>
  )
}

export default function PairNamesCard({ tid, m, names, players }: { tid: string; m: Movement; names: PairNames; players: Player[] }) {
  const [open, setOpen] = useState(false)
  const howell = isHowell(m)
  const { ns, ew } = pairNumbers(m)
  const find = buildLookup(players, loadVize()?.map ?? null)
  const all: { side: Side; n: number }[] = [...ns.map(n => ({ side: 'NS' as Side, n })), ...ew.map(n => ({ side: 'EW' as Side, n }))]
  const missing = all.filter(({ side, n }) => {
    const p = names[pairKey(nameSide(howell, side), n)]
    return !p?.player1?.trim() || !p?.player2?.trim()
  }).length
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-left">
        <span>
          <span className="text-lg font-bold">👥 Çiftler ve isimler</span>{' '}
          <span className="text-sm text-slate-500">{missing > 0 ? `· ${missing} çiftte eksik isim` : '· hepsi tamam'}</span>
        </span>
        <span className="text-slate-400">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="mt-3">
          <p className="mb-2 text-sm text-slate-500">Bir çifte tıkla: lisans numarasını yaz, isim vize listesinden gelir; listede yoksa ismi elle yaz.</p>
          {all.map(({ side, n }) => (
            <Row key={`${side}-${n}`} tid={tid} side={side} n={n} howell={howell} info={names[pairKey(nameSide(howell, side), n)]} find={find} />
          ))}
        </div>
      )}
    </section>
  )
}

// Hakem paneli · turnuva sürerken çiftlerin isimlerini görme ve düzeltme (lisans no → isim vize listesinden).
import { useState } from 'react'
import { upsertPair, type Player } from '../cloud/api'
import { isHowell, pairNumbers, type Movement } from '../tournament/movement'
import { nameSide, pairCategoriesFromPlayers, pairKey, pairLabel, type PairInfo, type PairNames, type Side } from '../tournament/pairs'
import { buildLookup, loadVize } from './vize'

/** Aynı kişi: lisans no (baştaki sıfırsız) ya da büyük harfli isim. */
const personKeys = (no: string | undefined, name: string | undefined) => {
  const out: string[] = []
  const n = (no ?? '').replace(/^0+/, '')
  if (n) out.push(`#${n}`)
  const nm = (name ?? '').trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ')
  if (nm) out.push(`@${nm}`)
  return out
}

/** Birden fazla çiftte geçen oyuncular: isim → çift etiketleri */
export function duplicatePlayers(entries: { label: string; info: PairInfo | undefined }[]): { name: string; pairs: string[] }[] {
  const seen = new Map<string, { name: string; pairs: Set<string> }>()
  for (const { label, info } of entries) {
    if (!info) continue
    for (const [no, name] of [[info.mp1, info.player1], [info.mp2, info.player2]] as const) {
      for (const k of personKeys(no, name)) {
        const e = seen.get(k) ?? { name: name?.trim() || `Lisans ${no}`, pairs: new Set<string>() }
        e.pairs.add(label)
        seen.set(k, e)
      }
    }
  }
  const out = new Map<string, { name: string; pairs: string[] }>()
  for (const e of seen.values()) if (e.pairs.size > 1) out.set([...e.pairs].sort().join('|') + e.name, { name: e.name, pairs: [...e.pairs] })
  return [...out.values()]
}

type Draft = { mp1: string; player1: string; mp2: string; player2: string }

const toDraft = (p: PairInfo | undefined): Draft => ({ mp1: p?.mp1 ?? '', player1: p?.player1 ?? '', mp2: p?.mp2 ?? '', player2: p?.player2 ?? '' })

function Row({ tid, side, n, howell, info, find, others, dup }: {
  tid: string
  side: Side
  n: number
  howell: boolean
  info: PairInfo | undefined
  find: ReturnType<typeof buildLookup>
  /** diğer çiftlerdeki oyuncular: kişi anahtarı → çift etiketi */
  others: Map<string, string>
  dup: boolean
}) {
  const [d, setD] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const key = pairKey(nameSide(howell, side), n)
  const names = [info?.player1, info?.player2].filter(s => s?.trim()).join(' – ')

  if (!d) {
    return (
      <button type="button" onClick={() => setD(toDraft(info))} className={`flex w-full items-center gap-3 border-t border-slate-100 px-2 py-2 text-left hover:bg-emerald-50 ${dup ? 'bg-red-50' : ''}`}>
        <span className="w-14 shrink-0 font-semibold">{pairLabel(howell, side, n)}</span>
        <span className={`flex-1 ${names ? '' : 'text-slate-400'}`}>{names || 'isim yok'}</span>
        {dup && <span className="text-xs font-semibold text-red-700">aynı oyuncu başka çiftte</span>}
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
      const clash = [
        ...personKeys(a, player1).map(k => others.get(k)),
        ...personKeys(b, player2).map(k => others.get(k)),
      ].filter(Boolean)
      if (clash.length > 0 && !window.confirm(`Bu oyuncu zaten ${[...new Set(clash)].join(', ')} çiftinde kayıtlı. Yine de kaydedilsin mi?`)) {
        setBusy(false)
        return
      }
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
  const label = (side: Side, n: number) => pairLabel(howell, side, n)
  const infoOf = (side: Side, n: number) => names[pairKey(nameSide(howell, side), n)]
  const dups = duplicatePlayers(all.map(({ side, n }) => ({ label: label(side, n), info: infoOf(side, n) })))
  const dupPairs = new Set(dups.flatMap(d => d.pairs))
  const othersFor = (side: Side, n: number) => {
    const m = new Map<string, string>()
    for (const o of all) {
      if (o.side === side && o.n === n) continue
      const p = infoOf(o.side, o.n)
      if (!p) continue
      for (const k of [...personKeys(p.mp1, p.player1), ...personKeys(p.mp2, p.player2)]) m.set(k, label(o.side, o.n))
    }
    return m
  }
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
      {dups.length > 0 && (
        <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          <b>⚠ Aynı oyuncu birden fazla çiftte:</b>
          <ul className="mt-1 list-disc pl-5">
            {dups.map(d => (
              <li key={d.name + d.pairs.join()}>
                {d.name}: {d.pairs.join(', ')}
              </li>
            ))}
          </ul>
          <span className="text-xs">Yanlış olan çifte tıklayıp düzelt.</span>
        </div>
      )}
      {open && (
        <div className="mt-3">
          <p className="mb-2 text-sm text-slate-500">Bir çifte tıkla: lisans numarasını yaz, isim vize listesinden gelir; listede yoksa ismi elle yaz.</p>
          {all.map(({ side, n }) => (
            <Row key={`${side}-${n}`} tid={tid} side={side} n={n} howell={howell} info={infoOf(side, n)} find={find} others={othersFor(side, n)} dup={dupPairs.has(label(side, n))} />
          ))}
        </div>
      )}
    </section>
  )
}

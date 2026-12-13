// Hakem paneli · turnuva sürerken çiftlerin isimlerini görme ve düzeltme (lisans no → isim vize listesinden).
import { useCallback, useEffect, useState } from 'react'
import { tdListClaims, tdReleaseClaim, tdWritePair, upsertPair, type Player } from '../cloud/api'
import { sharedNumbers, pairNumbers, type Movement } from '../tournament/movement'
import { nameSide, pairCategoriesFromPlayers, pairKey, pairLabel, type PairInfo, type PairNames, type Side } from '../tournament/pairs'
import { buildLookup, loadVize } from './vize'
import { duplicatePlayers, personKeys } from './duplicates'

type Draft = { mp1: string; player1: string; mp2: string; player2: string }

const toDraft = (p: PairInfo | undefined): Draft => ({ mp1: p?.mp1 ?? '', player1: p?.player1 ?? '', mp2: p?.mp2 ?? '', player2: p?.player2 ?? '' })

function Row({ savePair, side, n, howell, info, find, others, dup, claimed, onRelease }: {
  savePair: (key: string, info: PairInfo) => Promise<void>
  side: Side
  n: number
  howell: boolean
  info: PairInfo | undefined
  find: ReturnType<typeof buildLookup>
  /** diğer çiftlerdeki oyuncular: kişi anahtarı → çift etiketi */
  others: Map<string, string>
  dup: boolean
  /** telefona bağlı oyuncular (1 / 2) */
  claimed: Set<1 | 2>
  onRelease: (idx: 1 | 2) => Promise<void>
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
        {claimed.size > 0 && (
          <span className="text-xs text-slate-500" title="Bu çiftten telefona bağlı oyuncu sayısı">
            📱 {claimed.size}
          </span>
        )}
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
      if (clash.length > 0) {
        setErr(`Bu oyuncu zaten ${[...new Set(clash)].join(', ')} çiftinde kayıtlı. Aynı oyuncu iki çiftte olamaz; önce diğer çifti düzeltin.`)
        setBusy(false)
        return
      }
      const cats = info?.categories?.length ? info.categories : pairCategoriesFromPlayers(find(a)?.categories, find(b)?.categories)
      await savePair(key, { ...(info ?? {}), player1, player2, mp1: a || undefined, mp2: b || undefined, categories: cats })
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
      {claimed.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-600">Telefona bağlı:</span>
          {([1, 2] as const)
            .filter(i => claimed.has(i))
            .map(i => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  const who = (i === 1 ? info?.player1 : info?.player2) || `${i}. oyuncu`
                  if (window.confirm(`${who} telefon bağlantısı kaldırılsın mı? Sonra başka bir telefondan girebilir.`)) void onRelease(i)
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1"
              >
                📱 {(i === 1 ? info?.player1 : info?.player2) || `${i}. oyuncu`} · bağlantıyı kaldır
              </button>
            ))}
        </div>
      )}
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

export default function PairNamesCard({ tid, secret, m, names, players, finished = false, mc = false }: {
  tid: string
  secret: string
  /** bitmiş turnuva: isimler hakem anahtarıyla yazılır (telefonlar kilitli) */
  finished?: boolean
  /** Magic Contest'li turnuva */
  mc?: boolean
  m: Movement
  names: PairNames
  players: Player[]
}) {
  const [open, setOpen] = useState(false)
  const savePair = (key: string, info: PairInfo) => (finished ? tdWritePair(tid, secret, key, info) : upsertPair(tid, key, info))
  const [claims, setClaims] = useState<string[]>([])
  const loadClaims = useCallback(() => {
    tdListClaims(tid, secret)
      .then(list => setClaims(list.map(c => c.slot)))
      .catch(() => {
        // 16_oyuncu_baglama.sql çalıştırılmadıysa liste boş kalır
      })
  }, [tid, secret])
  useEffect(() => {
    loadClaims()
    const t = window.setInterval(loadClaims, 15000)
    return () => window.clearInterval(t)
  }, [loadClaims])
  const claimedOf = (key: string) => new Set(([1, 2] as const).filter(i => claims.includes(`${key}-${i}`)))
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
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
          <span className="text-sm text-slate-500">
            {missing > 0 ? `· ${missing} çiftte eksik isim` : '· hepsi tamam'}
            {claims.length > 0 && ` · 📱 ${claims.length} oyuncu telefona bağlı`}
          </span>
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
          {finished && (
            <p className="mb-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
              Turnuva bitti: isimleri masterpoint için 7 gün boyunca buradan düzeltebilirsin; sonuç linki, arşiv ve çıktılar
              da güncellenir.
              {mc && " Köprü kapalıysa ismi Magic Contest'te de düzeltmeyi unutma."}
            </p>
          )}
          {all.map(({ side, n }) => (
            <Row key={`${side}-${n}`} savePair={savePair} side={side} n={n} howell={howell} info={infoOf(side, n)}
              find={find}
              others={othersFor(side, n)}
              dup={dupPairs.has(label(side, n))}
              claimed={claimedOf(pairKey(nameSide(howell, side), n))}
              onRelease={async idx => {
                await tdReleaseClaim(tid, secret, `${pairKey(nameSide(howell, side), n)}-${idx}`)
                loadClaims()
              }}
            />
          ))}
        </div>
      )}
    </section>
  )
}

// Hakem paneli · Turnuva kurulumu: hareket, çift/board sayısı ve çiftlerin oyuncuları (numarayla).
import { useState } from 'react'
import { createTournament, newAdminSecret, setBye, upsertPair, type Player } from '../cloud/api'
import { isHowell, MAX_PAIRS, MAX_STATIONARY_BOARDS, MIN_PAIRS, pairNumbers } from '../tournament/movement'
import { buildMovement, movementOptions, type MovementOption, type OptionId } from '../tournament/options'
import {
  CATEGORIES,
  pairCategoriesFromPlayers,
  pairKey,
  pairLabel,
  type Category,
  type PairInfo,
  type Side,
} from '../tournament/pairs'
import type { TdTournament } from './tdStorage'
import { buildLookup, loadVize, normNo, type LookupPlayer } from './vize'

interface Slot {
  text: string
}

type Finder = (no: string) => LookupPlayer | undefined

function resolve(text: string, byNo: Finder): { mp?: string; name: string; player?: LookupPlayer; unknownNo?: boolean } {
  const t = text.trim()
  const m = t.match(/^([0-9]{1,10})(?:\s*·.*)?$/)
  if (m) {
    const player = byNo(m[1])
    return player ? { mp: m[1], name: player.name, player } : { name: '', unknownNo: true }
  }
  return { name: t.replace(/\s+/g, ' ').slice(0, 60) }
}

function PlayerInput({ value, onChange, byNo, label, vizeLoaded }: {
  vizeLoaded: boolean
  value: Slot
  onChange: (s: Slot) => void
  byNo: Finder
  label: string
}) {
  const r = resolve(value.text, byNo)
  return (
    <div className="min-w-0 flex-1">
      <input
        aria-label={label}
        list="td-players"
        className={`w-full rounded-lg border px-2 py-1.5 ${r.unknownNo ? 'border-red-300 bg-red-50' : 'border-slate-300'}`}
        placeholder="Numara ya da isim"
        value={value.text}
        onChange={e => onChange({ text: e.target.value })}
      />
      <div className="mt-0.5 h-4 truncate text-xs">
        {r.player ? (
          <span className="text-emerald-800">
            ✓ {r.player.name}
            {r.player.points !== undefined && <span className="text-slate-500"> · {r.player.points.toLocaleString('tr-TR')} MP</span>}
            {r.player.categories.length > 0 && <span className="text-slate-500"> · {r.player.categories.join(', ')}</span>}
          </span>
        ) : r.unknownNo ? (
          <span className="text-red-700">Bu numara kayıtlı değil{vizeLoaded ? '' : ' (vize listesi yüklenmedi)'}</span>
        ) : r.name ? (
          <span className="text-slate-500">Misafir (kayıtsız)</span>
        ) : null}
      </div>
    </div>
  )
}

interface PairForm {
  p1: Slot
  p2: Slot
  categories: Category[] | null
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

export default function SetupTab({ players, onCreated }: { players: Player[]; onCreated: (t: Omit<TdTournament, 'createdAt'>) => void }) {
  const [name, setName] = useState('Kulüp Turnuvası')
  const [date, setDate] = useState(() => new Date().toLocaleDateString('tr-TR'))
  const [pairText, setPairText] = useState('8')
  const [optId, setOptId] = useState<OptionId>('stationary')
  const [totalBoardsText, setTotalBoardsText] = useState('24') // sabit masalar: toplam board
  const [bprText, setBprText] = useState('3')
  const [totalText, setTotalText] = useState('') // diğer hareketler: istenen toplam board (boş = tam hareket)
  const [pin, setPin] = useState('')
  const [byeSide, setByeSide] = useState<'NS' | 'EW'>('EW')
  const [pairs, setPairs] = useState<Record<string, PairForm>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pairCount = Number(pairText)
  const pairValid = Number.isInteger(pairCount) && pairCount >= MIN_PAIRS && pairCount <= MAX_PAIRS
  const totalBoards = clamp(Number(totalBoardsText) || 1, 1, MAX_STATIONARY_BOARDS)
  const boardsPerRound = clamp(Number(bprText) || 1, 1, 8)

  const vize = loadVize()
  const byNo = buildLookup(players, vize?.map ?? null)
  const options = pairValid ? movementOptions(pairCount) : []
  // istenen toplam boarda göre her hareketin tur sayısı (boşsa tam hareket)
  const wanted = totalText === '' ? null : Number(totalText)
  const fit = (o: MovementOption): { rounds: number; why?: string } => {
    if (o.id === 'stationary' || wanted === null) return { rounds: o.maxRounds }
    if (wanted % boardsPerRound !== 0) return { rounds: 0, why: `${wanted} board, turda ${boardsPerRound} board'a bölünmüyor` }
    const r = wanted / boardsPerRound
    if (r < 1) return { rounds: 0, why: 'en az 1 tur' }
    if (r > o.maxRounds) return { rounds: 0, why: `en fazla ${o.maxRounds} tur (${o.maxRounds * boardsPerRound} board)` }
    return { rounds: r }
  }
  const opt = options.find(o => o.id === optId && fit(o).rounds > 0) ?? null
  const rounds = opt ? fit(opt).rounds : 0
  const built = opt ? buildMovement(opt, pairCount, boardsPerRound, rounds, byeSide, totalBoards) : null
  const m = built?.m ?? null
  const howell = m ? isHowell(m) : false
  const isShortened = Boolean(opt && opt.id !== 'stationary' && rounds < opt.maxRounds)

  const rows: { key: string; side: Side; n: number }[] = []
  if (m) {
    const { ns, ew } = pairNumbers(m)
    ns.forEach(n => rows.push({ key: pairKey('NS', n), side: 'NS', n }))
    ew.forEach(n => rows.push({ key: pairKey('EW', n), side: 'EW', n }))
  }

  const pf = (key: string): PairForm => pairs[key] ?? { p1: { text: '' }, p2: { text: '' }, categories: null }
  const setPf = (key: string, f: Partial<PairForm>) => setPairs(prev => ({ ...prev, [key]: { ...pf(key), ...f } }))

  const info = (key: string): PairInfo | null => {
    const f = pf(key)
    const a = resolve(f.p1.text, byNo)
    const b = resolve(f.p2.text, byNo)
    if (!a.name && !b.name) return null
    return {
      player1: a.name,
      player2: b.name,
      mp1: a.mp,
      mp2: b.mp,
      categories: f.categories ?? pairCategoriesFromPlayers(a.player?.categories, b.player?.categories),
    }
  }

  const used = new Map<string, number>()
  for (const r of rows) {
    const i = info(r.key)
    for (const no of [i?.mp1, i?.mp2]) if (no) used.set(normNo(no), (used.get(normNo(no)) ?? 0) + 1)
  }
  const duplicates = [...used].filter(([, c]) => c > 1).map(([no]) => `${byNo(no)?.name ?? no} (${no})`)
  const unknown = rows.some(r => {
    const f = pf(r.key)
    return resolve(f.p1.text, byNo).unknownNo || resolve(f.p2.text, byNo).unknownNo
  })
  const pinOk = pin === '' || /^[0-9]{4,6}$/.test(pin)
  const canCreate = Boolean(m) && name.trim() !== '' && pinOk && duplicates.length === 0 && !unknown && !busy

  const create = async () => {
    if (!m) return
    setBusy(true)
    setError(null)
    try {
      if (!built) return
      const adminSecret = newAdminSecret()
      const input = {
        name: name.trim(),
        date: date.trim(),
        pairCount,
        boardsPerRound: built.boardsPerRound,
        movement: built.movement,
        ...(built.movementData ? { movementData: built.movementData } : {}),
      }
      const { id, code } = await createTournament({ ...input, adminSecret, pin: pin || undefined })
      if (built.bye?.side === 'NS') await setBye(id, adminSecret, { side: 'NS', arrived: null })
      for (const r of rows) {
        const i = info(r.key)
        if (i) await upsertPair(id, r.key, i)
      }
      onCreated({ ...input, id, code, adminSecret, ...(built.bye ? { bye: built.bye } : {}) })
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <datalist id="td-players">
        {players.map(p => (
          <option key={p.mpNo} value={`${p.mpNo} · ${p.name}`} />
        ))}
      </datalist>

      <section className="h-fit space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold">Yeni turnuva</h2>
        <div className="grid grid-cols-[1fr_120px] gap-2">
          <label className="block">
            <span className="text-sm text-slate-500">Turnuva adı</span>
            <input className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" value={name} onChange={e => setName(e.target.value)} />
          </label>
          <label className="block">
            <span className="text-sm text-slate-500">Tarih</span>
            <input className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" value={date} onChange={e => setDate(e.target.value)} />
          </label>
        </div>

        <label className="block">
          <span className="text-sm text-slate-500">Çift sayısı ({MIN_PAIRS}–{MAX_PAIRS})</span>
          <input
            type="text"
            inputMode="numeric"
            className={`mt-1 w-full rounded-xl border px-3 py-2 text-lg ${pairText && !pairValid ? 'border-red-300 bg-red-50' : 'border-slate-300'}`}
            value={pairText}
            onChange={e => {
              setPairText(e.target.value.replace(/\D/g, '').slice(0, 2))
            }}
            onBlur={() => {
              if (!pairText) setPairText(String(MIN_PAIRS))
              else setPairText(String(clamp(Number(pairText), MIN_PAIRS, MAX_PAIRS)))
            }}
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-sm text-slate-500">Tur başına board</span>
            <input
              type="text"
              inputMode="numeric"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-lg"
              value={bprText}
              onChange={e => setBprText(e.target.value.replace(/\D/g, '').slice(0, 1))}
              onBlur={() => setBprText(String(clamp(Number(bprText) || 1, 1, 8)))}
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-500">Toplam board</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="tam"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-lg"
              value={totalText}
              onChange={e => setTotalText(e.target.value.replace(/\D/g, '').slice(0, 3))}
            />
          </label>
        </div>

        <div>
          <span className="text-sm text-slate-500">Hareket ({pairValid ? `${Math.ceil(pairCount / 2)} masa` : '—'})</span>
          {!pairValid && <p className="mt-1 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Çift sayısı {MIN_PAIRS}–{MAX_PAIRS} arasında olmalı.</p>}
          <div className="mt-1 space-y-1.5">
            {options.map(o => {
              const f = fit(o)
              const selected = opt?.id === o.id
              const r = f.rounds
              const short = o.id !== 'stationary' && r > 0 && r < o.maxRounds
              return (
                <button
                  key={o.id}
                  type="button"
                  disabled={r === 0}
                  onClick={() => setOptId(o.id)}
                  className={`block w-full rounded-xl border p-2.5 text-left ${
                    selected ? 'border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700' : r === 0 ? 'border-slate-200 opacity-50' : 'border-slate-300 bg-white hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">
                      {o.label}
                      {short && <span className="ml-1 text-xs font-medium text-amber-700">· kısaltılmış</span>}
                    </span>
                    <span className="text-xs whitespace-nowrap text-slate-500">
                      {o.id === 'stationary'
                        ? `1 tur · ${totalBoards} board`
                        : r > 0
                          ? `${r} tur · ${r * boardsPerRound} board`
                          : f.why}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">{o.hint}</div>
                </button>
              )
            })}
          </div>
          {pairValid && !opt && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Bir hareket seç.</p>}
        </div>

        {opt?.id === 'stationary' && (
          <label className="block">
            <span className="text-sm text-slate-500">Toplam board (her masa hepsini oynar)</span>
            <input
              type="text"
              inputMode="numeric"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-lg"
              value={totalBoardsText}
              onChange={e => setTotalBoardsText(e.target.value.replace(/\D/g, '').slice(0, 2))}
              onBlur={() => setTotalBoardsText(String(clamp(Number(totalBoardsText) || 1, 1, MAX_STATIONARY_BOARDS)))}
            />
          </label>
        )}

        {opt?.byeSide && (
          <div>
            <span className="text-sm text-slate-500">Çift sayısı tek: hangi tarafta eksik çift var?</span>
            <div className="mt-1 grid grid-cols-2 gap-1.5">
              {(
                [
                  ['EW', 'D-B eksik', 'her tur bir K-G çifti oturur'],
                  ['NS', 'K-G eksik', 'her tur bir D-B çifti oturur'],
                ] as const
              ).map(([id, label, hint]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setByeSide(id)}
                  className={`rounded-xl border p-2 text-left ${byeSide === id ? 'border-emerald-700 bg-emerald-50' : 'border-slate-300 bg-white'}`}
                >
                  <div className="text-sm font-semibold">{label}</div>
                  <div className="text-xs text-slate-500">{hint}</div>
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">Eksik çift sonradan gelirse Canlı kontrol'den "Eksik çift geldi" ile eklenir.</p>
          </div>
        )}
        {m && opt && (
          <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            <div className="font-semibold text-slate-900">
              {opt.label}
              {isShortened ? ` · kısaltılmış (${rounds}/${opt.maxRounds} tur)` : ''}
            </div>
            <div>
              {m.tables} masa · {m.rounds.length} tur · her masa {m.rounds.length * (opt.id === 'stationary' ? totalBoards : boardsPerRound)} board ·{' '}
              {howell ? 'tek sıralama' : 'K-G ve D-B ayrı sıralama'}
            </div>
            {isShortened && <div className="mt-1 text-xs text-amber-800">Kısaltılmış harekette "Eksik çift geldi" kullanılamaz.</div>}
          </div>
        )}

        <label className="block">
          <span className="text-sm text-slate-500">Hakem şifresi (isteğe bağlı, 4–6 rakam)</span>
          <input
            className={`mt-1 w-full rounded-xl border px-3 py-2 tracking-widest ${pinOk ? 'border-slate-300' : 'border-red-300 bg-red-50'}`}
            value={pin}
            inputMode="numeric"
            onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <span className="text-xs text-slate-500">Telefondan hakem yetkisi almak için. Bu bilgisayar zaten hakemdir.</span>
        </label>
      </section>

      <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="flex items-baseline gap-3 border-b border-slate-100 p-4">
          <h2 className="text-lg font-bold">Çiftler</h2>
          <span className="text-sm text-slate-500">
            Master point numarasını yaz ya da isimle ara. Kayıtsız misafir için sadece ismini yaz. Boş bırakılan çiftleri masada da
            girebilirler.
          </span>
        </div>
        {!m ? (
          <p className="p-6 text-center text-slate-500">Önce geçerli bir hareket seç.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {rows.map(r => {
              const f = pf(r.key)
              const auto = pairCategoriesFromPlayers(resolve(f.p1.text, byNo).player?.categories, resolve(f.p2.text, byNo).player?.categories)
              const cats = f.categories ?? auto
              return (
                <div key={r.key} className="flex items-start gap-3 px-4 py-2">
                  <div className="w-20 shrink-0 pt-2 font-semibold">{pairLabel(howell, r.side, r.n)}</div>
                  <PlayerInput vizeLoaded={Boolean(vize)} label={`${pairLabel(howell, r.side, r.n)} 1. oyuncu`} value={f.p1} byNo={byNo} onChange={s => setPf(r.key, { p1: s })} />
                  <PlayerInput vizeLoaded={Boolean(vize)} label={`${pairLabel(howell, r.side, r.n)} 2. oyuncu`} value={f.p2} byNo={byNo} onChange={s => setPf(r.key, { p2: s })} />
                  <div className="flex w-64 shrink-0 flex-wrap items-center gap-1 pt-1" aria-label={`${pairLabel(howell, r.side, r.n)} kategoriler`}>
                    {CATEGORIES.filter(c => c !== 'Açık').map(c => {
                      const on = cats.includes(c)
                      return (
                        <button
                          key={c}
                          type="button"
                          aria-pressed={on}
                          title={f.categories ? 'Elle seçildi' : 'Oyunculardan otomatik'}
                          onClick={() => setPf(r.key, { categories: CATEGORIES.filter(x => (x === c ? !on : cats.includes(x))) })}
                          className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                            on ? (f.categories ? 'border-slate-800 bg-slate-800 text-white' : 'border-emerald-600 bg-emerald-600 text-white') : 'border-slate-200 text-slate-400'
                          }`}
                        >
                          {c}
                        </button>
                      )
                    })}
                    {f.categories && (
                      <button type="button" className="text-xs text-slate-500 underline" onClick={() => setPf(r.key, { categories: null })}>
                        otomatik
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div className="space-y-2 border-t border-slate-100 p-4">
          {duplicates.length > 0 && (
            <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">Aynı oyuncu birden fazla çiftte: {duplicates.join(', ')}</p>
          )}
          {unknown && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">Kayıtlı olmayan numara var. Oyuncular sekmesinden ekle ya da ismini yaz.</p>}
          {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
          <button
            type="button"
            disabled={!canCreate}
            onClick={() => void create()}
            className="h-12 w-full rounded-xl bg-emerald-700 text-lg font-semibold text-white disabled:opacity-40"
          >
            {busy ? 'Kuruluyor…' : "Turnuvayı kur ve masa QR'larını hazırla"}
          </button>
        </div>
      </section>
    </div>
  )
}

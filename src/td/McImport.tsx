// Hakem paneli · Magic Contest (.bws) dosyasından turnuva açma.
// Hareket (hangi turda hangi masada kim, hangi boardlar) dosyadan aynen alınır.
import { useState } from 'react'
import { createTournament, newAdminSecret, upsertPair } from '../cloud/api'
import { parseBws, readBwsFile, type BwsSection } from '../mc/bws'
import { customMovement } from '../tournament/movement'
import { pairNames } from '../tournament/pairs'
import type { TdTournament } from './tdStorage'

const SCORING_LABEL = { mp: 'Yüzde (MP)', imp: 'IMP (Butler)', cross: 'Çapraz IMP' } as const

export default function McImport({ onCreated }: { onCreated: (t: Omit<TdTournament, 'createdAt'>) => void }) {
  const [fileName, setFileName] = useState<string | null>(null)
  const [sections, setSections] = useState<BwsSection[] | null>(null)
  const [sectionId, setSectionId] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [date, setDate] = useState(() => new Date().toLocaleDateString('tr-TR'))
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const s = sections?.find(x => x.id === sectionId) ?? sections?.[0] ?? null
  const pinOk = pin === '' || /^[0-9]{4,6}$/.test(pin)

  const load = async (file: File) => {
    setError(null)
    setSections(null)
    setFileName(file.name)
    if (!name) setName(file.name.replace(/\.(bws|mdb)$/i, ''))
    try {
      const parsed = parseBws(await readBwsFile(file))
      if (parsed.length === 0) throw new Error('Dosyada hareket bilgisi (RoundData) bulunamadı. Magic Contest\'te turnuvayı Bridgemate seçeneğiyle kurduğundan emin ol.')
      setSections(parsed)
      setSectionId(parsed[0].id)
    } catch (e) {
      const msg = (e as Error).message
      setError(msg.includes('RoundData') ? msg : `Dosya okunamadı: bu bir .bws (Access) dosyası mı? (${msg})`)
    }
  }

  const create = async () => {
    if (!s) return
    setBusy(true)
    setError(null)
    try {
      const m = customMovement(s.data)
      const adminSecret = newAdminSecret()
      const input = {
        name: name.trim() || 'Magic Contest turnuvası',
        date: date.trim(),
        pairCount: Math.max(4, Math.min(60, s.pairCount)),
        boardsPerRound: Math.max(1, Math.min(40, m.boardsPerRound)),
        movement: 'custom' as const,
        movementData: s.data,
      }
      const { id, code } = await createTournament({ ...input, adminSecret, pin: pin || undefined })
      for (const [key, info] of Object.entries(s.names)) await upsertPair(id, key, info)
      onCreated({ ...input, id, code, adminSecret, mc: { file: fileName ?? '', section: s.id, letter: s.letter } })
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <section className="h-fit space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-bold">Magic Contest dosyasından</h2>
          <p className="text-sm text-slate-500">
            Turnuvayı Magic Contest'te <b>Bridgemate</b> seçeneğiyle kur, oluşan <b>.bws</b> dosyasını burada seç. Hareket
            (Mitchell, Howell, Appendix…) dosyadan aynen alınır; masalarda Bridgemate yerine telefonlar kullanılır.
          </p>
        </div>
        <label className="block cursor-pointer rounded-xl border-2 border-dashed border-slate-300 p-4 text-center hover:border-emerald-600">
          <span className="font-semibold text-emerald-800">{fileName ? `📄 ${fileName}` : '📂 .bws dosyasını seç'}</span>
          <input
            type="file"
            accept=".bws,.mdb"
            className="hidden"
            onChange={e => {
              const f = e.target.files?.[0]
              if (f) void load(f)
              e.target.value = ''
            }}
          />
          <span className="mt-1 block text-xs text-slate-500">Genelde Belgeler\Magic Contest Inbox klasöründe olur (Magic Contest’in “Use Bridgemate” uyarısında yolu yazar).</span>
        </label>

        {sections && sections.length > 1 && (
          <label className="block">
            <span className="text-sm text-slate-500">Bölüm</span>
            <select
              className="mt-1 block h-11 w-full rounded-xl border border-slate-300 px-2"
              value={s?.id}
              onChange={e => setSectionId(Number(e.target.value))}
            >
              {sections.map(x => (
                <option key={x.id} value={x.id}>
                  Bölüm {x.letter} · {x.tables} masa
                </option>
              ))}
            </select>
          </label>
        )}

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
          <span className="text-sm text-slate-500">Hakem şifresi (isteğe bağlı, 4–6 rakam)</span>
          <input
            className={`mt-1 w-full rounded-xl border px-3 py-2 tracking-widest ${pinOk ? 'border-slate-300' : 'border-red-300 bg-red-50'}`}
            value={pin}
            inputMode="numeric"
            onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </label>
        {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        <button
          type="button"
          disabled={!s || s.errors.length > 0 || !pinOk || busy}
          onClick={() => void create()}
          className="h-12 w-full rounded-xl bg-emerald-700 text-lg font-semibold text-white disabled:opacity-40"
        >
          {busy ? 'Kuruluyor…' : 'Turnuvayı aç ve masa QR\'larını hazırla'}
        </button>
      </section>

      <section className="space-y-4">
        {!s ? (
          <div className="rounded-2xl bg-white p-6 text-center text-slate-500 shadow-sm">Dosya seçilince hareket burada görünür.</div>
        ) : (
          <>
            <div className="flex flex-wrap gap-3 rounded-2xl bg-white p-5 shadow-sm">
              {(
                [
                  ['Bölüm', s.letter],
                  ['Masa', s.tables],
                  ['Tur', s.rounds],
                  ['Board', s.boards.length],
                  ['Çift', s.pairCount],
                  ['Sıralama', s.data.oneWinner ? 'Tek (Howell gibi)' : s.mixed ? 'K-G ve D-B ayrı (çiftler yön değiştiriyor; Magic Contest gibi gruplanır)' : 'K-G ve D-B ayrı'],
                  ['Puanlama', s.data.scoring ? SCORING_LABEL[s.data.scoring] : '–'],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="min-w-24 rounded-xl bg-slate-50 px-3 py-2">
                  <div className="text-xs text-slate-500">{k}</div>
                  <div className="text-lg font-bold">{v}</div>
                </div>
              ))}
            </div>
            {s.errors.map(e => (
              <p key={e} className="rounded-xl bg-red-50 p-3 text-sm text-red-700">⛔ {e}</p>
            ))}
            {s.warnings.map(w => (
              <p key={w} className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">⚠️ {w}</p>
            ))}
            <div className="overflow-x-auto rounded-2xl bg-white p-4 shadow-sm">
              <h3 className="mb-2 font-bold">Hareket (dosyadan)</h3>
              <table className="text-sm">
                <thead>
                  <tr className="text-xs text-slate-500">
                    <th className="px-2 py-1 text-left">Tur</th>
                    {Array.from({ length: s.tables }, (_, i) => (
                      <th key={i} className="px-2 py-1">
                        Masa {i + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.data.rounds.map((round, r) => (
                    <tr key={r} className="border-t border-slate-100">
                      <td className="px-2 py-1 font-semibold">{r + 1}</td>
                      {Array.from({ length: s.tables }, (_, i) => {
                        const row = round.find(x => x.t === i + 1)
                        return (
                          <td key={i} className="px-2 py-1 text-center whitespace-nowrap">
                            {row && row.ns ? (
                              <>
                                <span className="font-medium">
                                  {row.ns}–{row.ew ?? '·'}
                                </span>
                                <span className="block text-xs text-slate-400">
                                  {row.b.length > 1 ? `${row.b[0]}–${row.b[row.b.length - 1]}` : row.b[0]}
                                </span>
                              </>
                            ) : (
                              <span className="text-slate-300">boş</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-slate-500">Her hücre: K-G çifti – D-B çifti, altında boardlar.</p>
            </div>
            {Object.keys(s.names).length > 0 && (
              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <h3 className="mb-2 font-bold">Dosyadaki isimler</h3>
                <ul className="grid gap-1 text-sm sm:grid-cols-2">
                  {Object.entries(s.names).map(([key]) => {
                    const [side, n] = key.split('-')
                    return (
                      <li key={key}>
                        <b>{s.data.oneWinner || s.mixed ? 'Çift' : side === 'NS' ? 'K-G' : 'D-B'} {n}</b>{' '}
                        {pairNames(s.names, side as 'NS' | 'EW', Number(n))}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}

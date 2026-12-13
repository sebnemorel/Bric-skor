// Hakem paneli · Federasyon vize listesi: Excel'i yükle, SADECE bu bilgisayarda sakla.
import { useState } from 'react'
import { clearVize, loadVize, readVizeFile, saveVize, type VizeInfo } from './vize'

export default function VizeCard({ onChange }: { onChange?: () => void }) {
  const [info, setInfo] = useState<VizeInfo | null>(() => loadVize()?.info ?? null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = async (file: File) => {
    setBusy(true)
    setMsg(null)
    try {
      const list = await readVizeFile(file)
      const i = saveVize(file.name, list)
      setInfo(i)
      setMsg({ ok: true, text: `${i.count.toLocaleString('tr-TR')} oyuncu yüklendi.` })
      onChange?.()
    } catch (e) {
      const err = e as Error
      setMsg({ ok: false, text: err.name === 'QuotaExceededError' ? 'Tarayıcıda yer kalmadı.' : err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-bold">Federasyon vize listesi</h2>
        <p className="text-sm text-slate-500">
          Lisans numarası yazınca isim, kategori ve masterpoint puanı buradan gelir. Liste <b>sadece bu bilgisayarda</b> saklanır,
          internete gönderilmez. Yeni vize listesi gelince tekrar yükle.
        </p>
      </div>
      {info ? (
        <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          <div className="font-semibold">✓ {info.count.toLocaleString('tr-TR')} oyuncu</div>
          <div className="text-xs">
            {info.file} · {new Date(info.loadedAt).toLocaleDateString('tr-TR')} tarihinde yüklendi
          </div>
        </div>
      ) : (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Bu bilgisayarda vize listesi yok.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <label className={`inline-flex h-11 cursor-pointer items-center rounded-xl bg-emerald-700 px-4 font-semibold text-white ${busy ? 'opacity-50' : ''}`}>
          {busy ? 'Okunuyor…' : info ? '📥 Yeni listeyi yükle' : '📥 Vize listesini yükle (Excel)'}
          <input
            type="file"
            accept=".xlsx,.xlsm,.xls,.csv,.txt,.htm,.html"
            className="hidden"
            disabled={busy}
            onChange={e => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void load(f)
            }}
          />
        </label>
        {info && (
          <button
            type="button"
            onClick={() => {
              if (!window.confirm('Vize listesi bu bilgisayardan silinsin mi?')) return
              clearVize()
              setInfo(null)
              setMsg(null)
              onChange?.()
            }}
            className="h-11 rounded-xl border border-slate-300 px-4 font-medium"
          >
            Sil
          </button>
        )}
      </div>
      {msg && <p className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</p>}
    </section>
  )
}

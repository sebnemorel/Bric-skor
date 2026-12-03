// Hakem paneli · Magic Contest köprüsü: turnuvaya özel köprü programını indirme ve kullanım adımları.
import { useState } from 'react'
import { buildBridgeScript } from '../mc/bridgeScript'
import type { TdTournament } from './tdStorage'

export default function McBridgeCard({ t }: { t: TdTournament }) {
  const [busy, setBusy] = useState(false)
  const download = async () => {
    setBusy(true)
    // Köprünün en güncel hâlini her seferinde siteden al (uygulama önbellekte eski kalsa bile köprü yeni olsun)
    let template: string | undefined
    try {
      const res = await fetch(`/kopru.ps1?v=${Date.now()}`, { cache: 'no-store' })
      const text = res.ok ? await res.text() : ''
      if (text.includes('__TID__')) template = text
    } catch {
      // internet yoksa uygulamanın içindeki kopya kullanılır
    }
    const script = buildBridgeScript(t, import.meta.env.VITE_SUPABASE_URL ?? '', import.meta.env.VITE_SUPABASE_ANON_KEY ?? '', template)
    // BOM: Windows PowerShell Türkçe karakterleri doğru okusun
    const blob = new Blob(['\uFEFF' + script.replace(/^\uFEFF/, '').replace(/\r?\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'kopru.ps1'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    setBusy(false)
  }
  return (
    <section className="space-y-3 rounded-2xl border-2 border-indigo-200 bg-white p-5 shadow-sm print:hidden">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h2 className="text-lg font-bold">🎩 Magic Contest köprüsü</h2>
          <p className="text-sm text-slate-500">
            {t.mc?.file} · Bölüm {t.mc?.letter}: telefonlardaki onaylı skorlar Magic Contest'e Bridgemate gibi gider.
          </p>
        </div>
        <button type="button" onClick={() => void download()} disabled={busy} className="ml-auto h-11 rounded-xl bg-indigo-700 px-5 font-semibold text-white">
          {busy ? 'Hazırlanıyor…' : '⬇️ Köprü programını indir (Windows)'}
        </button>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
        <li>
          Programı indir, Magic Contest'in çalıştığı bilgisayarda PowerShell aç. (Eski kopru.ps1 dosyalarını önce sil ki yenisi
          aynı adla insin.)
        </li>
        <li>
          Şunu yaz:{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5">cd "$HOME\Downloads"; powershell -ExecutionPolicy Bypass -File .\kopru.ps1</code>
        </li>
        <li>Açılan pencerede bu turnuvanın <b>.bws</b> dosyasını seç. "Bağlantı tamam" yazınca köprü çalışıyor demektir.</li>
        <li>Masalarda skor girildikçe pencerede "Masa 3 · Board 7: 4 S = yazıldı" gibi satırlar çıkar; Magic Contest skorları okur.</li>
        <li>Turnuva bitene kadar pencereyi kapatma. Kapanırsa aynı komutla tekrar başlat, kaldığı yerden devam eder.</li>
      </ol>
      <p className="text-xs text-slate-500">
        Magic Contest'te sonuç ekranında sağ üstteki <b>Bridgemate</b> kutusu işaretli olmalı ("Importing Bridgemate results…").
        "Lock file bulunamadı / BCS" uyarısına <b>Evet</b> de; BCS'yi açmaya gerek yok, köprü onun yerine geçer.
      </p>
      <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
        <b>Düzeltmeler:</b> Magic Contest, bir kez aldığı skorun sonradan değişmesini kendisi almaz (gerçek Bridgemate'te de
        düzeltmeyi hakem Magic Contest'te yapar). Burada bir skoru düzeltir ya da silersen, Magic Contest'in sonuç ekranında da
        o masa/board'u <b>Edit</b> ile elle düzelt. Köprü penceresi hangi masa ve board olduğunu yazar.
      </p>
    </section>
  )
}

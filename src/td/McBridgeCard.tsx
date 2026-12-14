// Hakem paneli · Magic Contest köprüsü: turnuvaya özel köprü programını indirme ve kullanım adımları.
import { useState } from 'react'
import { buildBridgeCmd, buildBridgeScript } from '../mc/bridgeScript'
import type { TdTournament } from './tdStorage'

export default function McBridgeCard({ t }: { t: TdTournament }) {
  const [busy, setBusy] = useState(false)
  const download = async (kind: 'cmd' | 'ps1') => {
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
    const a = document.createElement('a')
    if (kind === 'cmd') {
      // Çift tıklanır: BOM'suz (CMD ilk satırı okuyabilsin), içindeki program UTF-8 olarak çıkarılır
      const blob = new Blob([buildBridgeCmd(script, t.id)], { type: 'application/octet-stream' })
      a.href = URL.createObjectURL(blob)
      a.download = 'kopru.cmd'
    } else {
      // BOM: Windows PowerShell Türkçe karakterleri doğru okusun
      const blob = new Blob(['\uFEFF' + script.replace(/^\uFEFF/, '').replace(/\r?\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' })
      a.href = URL.createObjectURL(blob)
      a.download = 'kopru.ps1'
    }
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
        <button type="button" onClick={() => void download('cmd')} disabled={busy} className="ml-auto h-11 rounded-xl bg-indigo-700 px-5 font-semibold text-white">
          {busy ? 'Hazırlanıyor…' : '⬇️ Köprüyü indir (çift tıkla çalışır)'}
        </button>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
        <li>
          <b>kopru.cmd</b>'yi indir. Chrome "zararlı olabilir" derse <b>Sakla</b>'ya bas.
        </li>
        <li>
          İndirilenler klasöründe <b>kopru.cmd</b>'ye çift tıkla. Windows mavi bir uyarı gösterirse <b>Ek bilgi → Yine de çalıştır</b>.
        </li>
        <li>Açılan pencerede bu turnuvanın <b>.bws</b> dosyasını seç. "Bağlantı tamam" yazınca köprü çalışıyor demektir.</li>
        <li>Masalarda skor girildikçe pencerede "Masa 3 · Board 7: 4 S = yazıldı" gibi satırlar çıkar; Magic Contest skorları okur.</li>
        <li>
          <b>Bir kez (sonra hep açık kalır):</b> Magic Contest'te <b>Result menu → Current standing → Create current standing → OK</b>
          ("Do not show this message again" kutusunu işaretle). Sonra Magic Contest board değiştirdikçe sıralamayı kendisi
          günceller, köprü uygulamaya gönderir: canlı sıralama, oyuncu ekranları ve sonuç linki Magic Contest'in puanlarını gösterir.
        </li>
        <li>Turnuva bitene kadar pencereyi kapatma. Kapanırsa kopru.cmd'ye tekrar çift tıkla, kaldığı yerden devam eder.</li>
      </ol>
      <details className="text-xs text-slate-500">
        <summary className="cursor-pointer">Çift tıklama çalışmazsa (eski yöntem)</summary>
        <div className="mt-2 space-y-1">
          <button type="button" onClick={() => void download('ps1')} disabled={busy} className="rounded-lg border border-indigo-300 px-3 py-1 font-medium text-indigo-800">
            ⬇️ kopru.ps1 indir
          </button>
          <p>
            PowerShell aç ve şunu yaz:{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5">cd "$HOME\Downloads"; powershell -ExecutionPolicy Bypass -File .\kopru.ps1</code>
          </p>
        </div>
      </details>
      <p className="text-xs text-slate-500">
        Magic Contest'te sonuç ekranında sağ üstteki <b>Bridgemate</b> kutusu işaretli olmalı ("Importing Bridgemate results…").
        "Lock file bulunamadı / BCS" uyarısına <b>Evet</b> de; BCS'yi açmaya gerek yok, köprü onun yerine geçer.
      </p>
      <p className="text-xs text-slate-500">
        Köprü dosyası bu turnuvanın hakem kodunu içerir (Magic Contest sonuçlarını yazabilmek için): başkasıyla paylaşma.
      </p>
      <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
        <b>Düzeltmeler:</b> Burada bir skoru düzeltirsen köprü dosyadaki eski skoru siler, doğrusunu yazar. Magic Contest dolu
        bir sonucu kendiliğinden değiştirmez: sonuç ekranında o masa/board'un sonucunu <b>sil</b>, doğrusu kendiliğinden gelir.
        Köprü penceresi hangi masa ve board olduğunu yazar.
      </p>
    </section>
  )
}

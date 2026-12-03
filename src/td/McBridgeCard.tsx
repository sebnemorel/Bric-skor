// Hakem paneli · Magic Contest köprüsü: turnuvaya özel köprü programını indirme ve kullanım adımları.
import { buildBridgeScript } from '../mc/bridgeScript'
import type { TdTournament } from './tdStorage'

export default function McBridgeCard({ t }: { t: TdTournament }) {
  const download = () => {
    // BOM: Windows PowerShell Türkçe karakterleri doğru okusun
    const blob = new Blob(['﻿' + buildBridgeScript(t, import.meta.env.VITE_SUPABASE_URL ?? '', import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').replace(/\r?\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'kopru.ps1'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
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
        <button type="button" onClick={download} className="ml-auto h-11 rounded-xl bg-indigo-700 px-5 font-semibold text-white">
          ⬇️ Köprü programını indir (Windows)
        </button>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
        <li>
          Programı indir, Magic Contest'in çalıştığı bilgisayarda <b>İndirilenler</b> klasöründe PowerShell aç.
        </li>
        <li>
          Şunu yaz: <code className="rounded bg-slate-100 px-1.5 py-0.5">powershell -ExecutionPolicy Bypass -File .\kopru.ps1</code>
        </li>
        <li>Açılan pencerede bu turnuvanın <b>.bws</b> dosyasını seç. "Bağlantı tamam" yazınca köprü çalışıyor demektir.</li>
        <li>Masalarda skor girildikçe pencerede "Masa 3 · Board 7: 4 S = yazıldı" gibi satırlar çıkar; Magic Contest skorları okur.</li>
        <li>Turnuva bitene kadar pencereyi kapatma. Kapanırsa aynı komutla tekrar başlat, kaldığı yerden devam eder.</li>
      </ol>
      <p className="text-xs text-slate-500">
        Not: Magic Contest Bridgemate programını (BCS) da başlatmak isteyebilir; Bridgemate cihazı olmadığı için sunucu hatası
        verebilir. İlk denemede bunu birlikte göreceğiz.
      </p>
    </section>
  )
}

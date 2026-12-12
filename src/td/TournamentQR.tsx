// Hakem paneli · tek QR: bütün oyuncular bunu okutur, lisans no ya da adıyla kendini seçer.
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { tournamentLink, type TdTournament } from './tdStorage'

export default function TournamentQR({ t, missingNames }: { t: TdTournament; missingNames: number }) {
  const [src, setSrc] = useState<string | null>(null)
  const link = tournamentLink(t.code)
  useEffect(() => {
    let cancelled = false
    void QRCode.toDataURL(link, { width: 720, margin: 1, color: { dark: '#1e2f6b', light: '#ffffff' } }).then(s => {
      if (!cancelled) setSrc(s)
    })
    return () => {
      cancelled = true
    }
  }, [link])
  return (
    <article className="mx-auto max-w-xl rounded-2xl border-2 border-slate-200 bg-white p-6 text-center print:max-w-none print:border-0">
      <div className="text-sm text-slate-500">
        {t.name} · {t.date}
      </div>
      <div className="mt-1 text-3xl font-black">Telefonunuzla okutun</div>
      {src ? <img src={src} alt="Turnuva QR kodu" className="mx-auto my-4 w-80 print:w-[14cm]" /> : <div className="mx-auto my-4 h-80 w-80 animate-pulse rounded-xl bg-slate-100" />}
      <div className="text-lg">
        Lisans numaranızı ya da adınızı yazın; telefon her turda <b>hangi masaya</b> gideceğinizi ve <b>rakibinizi</b> gösterir.
      </div>
      <div className="mt-3 text-sm text-slate-500">
        QR okumazsa: <b>{window.location.host}</b> → Kod / QR ile katıl → <span className="font-mono text-base font-bold text-slate-800">{t.code}</span>
      </div>
      {missingNames > 0 && (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 print:hidden">
          ⚠ {missingNames} çiftin ismi eksik. Oyuncular kendilerini ancak listede bulursa girebilir: isimleri Canlı kontrol → "Çiftler ve isimler"den tamamla.
        </p>
      )}
    </article>
  )
}

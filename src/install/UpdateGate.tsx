// Güncelleme kontrolü.
//
// Uygulama açılınca sunucudaki version.json'a bakılır. Yeni sürüm varsa uygulamanın önüne bir pencere çıkar:
// "Güncelle" ile yeni sürüme geçilir. "Daha sonra" denirse üstte kapanmayan bir uyarı şeridi kalır.
// Uygulama açıkken yeni sürüm yayınlanırsa (telefon tekrar öne gelince) sadece şerit çıkar; skor girerken ekran değişmez.
// İnternet yoksa ya da sunucu geç cevap verirse hiçbir şey beklenmez, uygulama açılır.

import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useUpdate } from './useUpdate'

const CHECK_EVERY_MS = 30 * 60 * 1000
export default function UpdateGate() {
  // service worker'ı kaydeder (internetsiz çalışma ve güncelleme için)
  useRegisterSW()
  const { status, check, update } = useUpdate()
  // açılıştaki kontrol: yeni sürüm varsa pencere; sonradan bulunursa sadece şerit
  const [modal, setModal] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    void check().then(found => {
      if (found) setModal(true)
    })
    const onVisible = () => document.visibilityState === 'visible' && void check()
    document.addEventListener('visibilitychange', onVisible)
    const t = window.setInterval(() => void check(), CHECK_EVERY_MS)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.clearInterval(t)
    }
  }, [check])

  const busy = status === 'updating'

  if (modal && (status === 'available' || status === 'updating')) {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/70 p-4" role="dialog" aria-modal="true">
        <div className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 text-center text-slate-900 shadow-2xl">
          <div className="text-5xl">{busy ? '⏳' : '🔄'}</div>
          <h2 className="text-xl font-bold">{busy ? 'Güncelleniyor…' : 'Yeni güncelleme var'}</h2>
          {!busy && (
            <p className="text-sm text-slate-600">
              Uygulamanın yeni sürümü yayınlandı. <b>Güncellemeyi yapmazsanız uygulama düzgün çalışmayabilir.</b> Girdiğiniz
              skorlar kaybolmaz.
            </p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void update()}
            className="h-14 w-full rounded-2xl bg-emerald-700 text-lg font-bold text-white disabled:opacity-60"
          >
            {busy ? 'Bekleyin…' : 'Güncelle'}
          </button>
          {!busy && (
            <button type="button" onClick={() => setModal(false)} className="text-sm text-slate-500 underline">
              Daha sonra
            </button>
          )}
        </div>
      </div>
    )
  }

  if (status === 'available' || status === 'updating' || status === 'stuck') {
    return (
      <div className="sticky top-0 z-50 bg-amber-400 px-3 py-2 text-slate-900 shadow-md print:hidden" role="alert">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <span className="text-xl">⚠️</span>
          <div className="flex-1 text-sm leading-tight">
            {status === 'stuck' ? (
              <>
                <b>Güncelleme tamamlanamadı.</b> Uygulamayı tamamen kapatıp yeniden açın.
              </>
            ) : (
              <>
                <b>Güncelleme var.</b> Yapmazsanız uygulama düzgün çalışmayabilir.
              </>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void update()}
            className="shrink-0 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'Güncelleniyor…' : status === 'stuck' ? 'Tekrar dene' : 'Güncelle'}
          </button>
        </div>
      </div>
    )
  }
  return null
}

/** Sürüm yazısının yanındaki "Güncellemeleri denetle" düğmesi. */
export function CheckUpdateButton() {
  const { status, check, update } = useUpdate()
  const label =
    status === 'checking'
      ? 'Denetleniyor…'
      : status === 'latest'
        ? 'En son sürüm sende ✓'
        : status === 'available' || status === 'stuck'
          ? 'Güncelle'
          : status === 'updating'
            ? 'Güncelleniyor…'
            : 'Güncellemeleri denetle'
  return (
    <button
      type="button"
      disabled={status === 'checking' || status === 'updating'}
      onClick={() => {
        if (status === 'available' || status === 'stuck') void update()
        else void check()
      }}
      className={`underline ${status === 'available' ? 'font-semibold text-emerald-800' : ''}`}
    >
      {label}
    </button>
  )
}

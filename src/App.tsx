import { useState } from 'react'
import { cloudEnabled } from './cloud/api'
import Archive from './components/Archive'
import { readResultLink } from './cloud/resultLink'
import { resetApp } from './install/resetApp'
import Notice from './components/Notice'
import Calculator from './components/Calculator'
import Tournament from './components/Tournament'
import InstallBanner from './install/InstallBanner'
import InstallQR from './install/InstallQR'
import TdPanel from './td/TdPanel'
import UpdateGate, { CheckUpdateButton } from './install/UpdateGate'

type Tab = 'tournament' | 'archive' | 'calculator'

// Arşiv oyuncuların uygulamasında sekme olarak görünmez; sonuç linkiyle ya da hakem panelinden (/?arsiv=1) açılır.
const showArchiveTab = cloudEnabled && new URLSearchParams(window.location.search).has('arsiv')
const linkedResult = cloudEnabled ? readResultLink() : null
const TABS: { id: Tab; label: string }[] = [
  { id: 'tournament', label: 'Turnuva' },
  ...(showArchiveTab || linkedResult ? [{ id: 'archive' as const, label: showArchiveTab ? 'Arşiv' : 'Sonuçlar' }] : []),
  { id: 'calculator', label: 'Hesaplayıcı' },
]

// /hakem adresi: bilgisayardaki hakem paneli
const isTdPanel = window.location.pathname.replace(/\/+$/, '') === '/hakem'

export default function App() {
  return (
    <>
      <UpdateGate />
      {isTdPanel ? <TdPanel /> : <PhoneApp />}
    </>
  )
}

function PhoneApp() {
  const resultId = linkedResult
  const [tab, setTab] = useState<Tab>(resultId || showArchiveTab ? 'archive' : 'tournament')
  const [showQR, setShowQR] = useState(false)

  if (showQR) {
    return (
      <main className="mx-auto min-h-screen max-w-md bg-emerald-50 p-4 text-slate-900 print:bg-white">
        <InstallQR back={() => setShowQR(false)} />
      </main>
    )
  }

  return (
    <main className="mx-auto min-h-screen max-w-md bg-emerald-50 p-4 text-slate-900">
      <Notice />
      <h1 className="mb-3 text-center text-2xl font-bold">Briç Skor Akdeniz</h1>

      <InstallBanner />

      <nav
        className="mb-4 grid gap-1 rounded-2xl bg-white p-1 shadow-sm"
        style={{ gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))` }}
      >
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-10 rounded-xl font-medium transition ${
              tab === t.id ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'tournament' ? <Tournament /> : tab === 'archive' ? <Archive initialId={resultId} /> : <Calculator />}

      <div className="mt-8 pb-4 text-center text-xs text-slate-400">
        <button type="button" onClick={() => setShowQR(true)} className="mb-2 font-medium text-emerald-800">
          📲 Telefona kur
        </button>
        {cloudEnabled && (
          <a href="/hakem" className="mb-2 ml-4 font-medium text-emerald-800">
            🖥 Hakem paneli
          </a>
        )}
        <p>
          Sürüm: {__BUILD_TIME__} · <CheckUpdateButton />
        </p>
        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(
                'Uygulama bu telefonda sıfırlansın mı?\n\nYazı yazılamıyorsa, ekran takılıyorsa ya da eski sürüm görünüyorsa işe yarar. Telefondaki turnuva kaydı silinir; sunucudaki skorlar silinmez, kodla tekrar girersiniz.',
              )
            )
              void resetApp()
          }}
          className="mt-3 font-medium text-slate-500 underline"
        >
          🔧 Sorun mu var? Uygulamayı sıfırla
        </button>
      </div>

    </main>
  )
}

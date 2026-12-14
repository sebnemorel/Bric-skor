// Hakem paneli (bilgisayar): /hakem adresinde açılır.
// Kulüp hakem şifresiyle girilir; şifre sadece bu sayfa açıkken bellekte tutulur.
import { useCallback, useEffect, useState } from 'react'
import { cloudEnabled, fetchPairs, listPlayers, verifyTd, type Player } from '../cloud/api'
import { nameSide, pairNames, type PairNames } from '../tournament/pairs'
import PlayersTab from './PlayersTab'
import McBridgeCard from './McBridgeCard'
import McImport from './McImport'
import SetupTab from './SetupTab'
import LiveTab from './LiveTab'
import { loadVize } from './vize'
import { sharedNumbers, movementOf, pairNumbers, type ByeInfo } from '../tournament/movement'
import BigScreen from './BigScreen'
import Prints from './Prints'
import TournamentQR from './TournamentQR'
import OpenExisting from './OpenExisting'
import { loadTd, saveTd, type TdTournament } from './tdStorage'
import { CheckUpdateButton } from '../install/UpdateGate'

const KIND_LABEL = { stationary: 'Sabit masalar', howell: 'Howell', mitchell: 'Mitchell', custom: 'Magic Contest' } as const

function Login({ onLogin }: { onLogin: (password: string) => void }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <form
      className="mx-auto mt-16 max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-sm"
      onSubmit={async e => {
        e.preventDefault()
        setBusy(true)
        setMsg(null)
        try {
          const r = await verifyTd(pw)
          if (r.ok) onLogin(pw)
          else if (r.locked) setMsg('Çok fazla yanlış deneme: hakem girişi kilitlendi. Kulüp yöneticisi Supabase panelinden açabilir.')
          else if (!r.configured) setMsg('Kulüp hakem şifresi henüz ayarlanmamış.')
          else setMsg('Şifre yanlış.')
        } catch (err) {
          setMsg((err as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      <div>
        <h2 className="text-xl font-bold">Hakem girişi</h2>
        <p className="text-sm text-slate-500">Kulüp hakem şifresini gir.</p>
      </div>
      <input
        type="password"
        autoFocus
        autoComplete="off"
        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-lg"
        value={pw}
        onChange={e => {
          setPw(e.target.value)
          setMsg(null)
        }}
      />
      {msg && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{msg}</p>}
      <button type="submit" disabled={!pw || busy} className="h-11 w-full rounded-xl bg-emerald-700 font-semibold text-white disabled:opacity-40">
        {busy ? '…' : 'Giriş'}
      </button>
    </form>
  )
}

function QrView({ t }: { t: TdTournament }) {
  const [names, setNames] = useState<PairNames>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchPairs(t.id)
      .then(setNames)
      .catch(e => setError((e as Error).message))
  }, [t.id])

  const m = movementOf(t)
  const { ns, ew } = pairNumbers(m)
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  const missing = [...ns.map(n => ['NS', n] as const), ...ew.map(n => ['EW', n] as const)].filter(
    ([side, n]) => !pairNames(names, nameSide(howell, side), n),
  ).length

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 print:hidden">
        <p className="flex-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          <b>Tek QR / tek kod:</b> bunu yazdırıp girişe ya da masalara koy. Oyuncu QR'ı okutur ya da turnuva kodunu yazar, kendini seçer;
          telefon her turda masasını, yönünü ve rakibini gösterir. Turnuvada adı olmayan giremez.
        </p>
        <button type="button" onClick={() => window.print()} className="h-11 rounded-xl bg-emerald-700 px-5 font-semibold text-white">
          🖨 Yazdır
        </button>
      </div>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 print:hidden">{error}</p>}
      <TournamentQR t={t} missingNames={missing} />
    </div>
  )
}

function Ready({ t, players, onNew, onFinished, onBye }: {
  t: TdTournament
  players: Player[]
  onNew: () => void
  onFinished: () => void
  onBye: (bye: ByeInfo) => void
}) {
  const [view, setView] = useState<'live' | 'qr' | 'print'>('live')

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center gap-6 rounded-2xl bg-white p-5 shadow-sm print:hidden">
        <div>
          <div className="text-sm text-slate-500">
            {t.date} · {t.pairCount} çift · {KIND_LABEL[t.movement]}
          </div>
          <h2 className="text-2xl font-bold">{t.name}</h2>
        </div>
        <div className="rounded-xl bg-slate-100 px-4 py-2 text-center">
          <div className="text-xs text-slate-500">Turnuva kodu</div>
          <div className="font-mono text-2xl font-bold tracking-widest">{t.code}</div>
        </div>
        {t.hakemCode && (
          <div className="rounded-xl bg-amber-50 px-4 py-2 text-center" title="Başka bir cihazda bu turnuvayı hakem olarak açmak için">
            <div className="text-xs text-amber-800">Hakem kodu</div>
            <div className="font-mono text-lg font-bold tracking-wider text-amber-950">{t.hakemCode}</div>
          </div>
        )}
        <nav className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {(
            [
              ['live', '📊 Canlı kontrol'],
              ['qr', '🔳 QR kodu'],
              ['print', '🖨 Çıktılar'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`h-9 rounded-lg px-4 text-sm font-medium ${view === id ? 'bg-white shadow-sm' : 'text-slate-600'}`}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Yeni turnuva kurulsun mu? Bu turnuva silinmez, telefonlarda ve arşivde kalır; sadece bu bilgisayarın ekranından kalkar.',
                )
              )
                onNew()
            }}
            className="h-11 rounded-xl border border-slate-300 bg-white px-4 font-medium"
          >
            Yeni turnuva
          </button>
        </div>
      </section>

      {t.mc && <McBridgeCard t={t} />}
      {view === 'live' ? <LiveTab td={t} players={players} onFinished={onFinished} onBye={onBye} /> : view === 'qr' ? <QrView t={t} /> : <Prints t={t} />}
    </div>
  )
}

const params = new URLSearchParams(window.location.search)
const bigScreen = params.get('ekran') === '1'

export default function TdPanel() {
  if (bigScreen) {
    const t = loadTd()
    return t ? (
      <BigScreen td={t} initialMode={params.get('puan') === 'imp' ? 'imp' : 'mp'} />
    ) : (
      <p className="p-10 text-center text-lg">Bu bilgisayarda açık turnuva yok. Büyük ekranı hakem panelinden aç.</p>
    )
  }
  return <TdPanelMain />
}

function TdPanelMain() {
  const [password, setPassword] = useState<string | null>(null)
  const [tab, setTab] = useState<'tournament' | 'players'>('tournament')
  const [players, setPlayers] = useState<Player[]>([])
  const vizeCount = loadVize()?.info.count ?? 0
  const [td, setTd] = useState<TdTournament | null>(loadTd)
  const [error, setError] = useState<string | null>(null)
  const [source, setSource] = useState<'own' | 'mc'>('own')
  const created = (c: Omit<TdTournament, 'createdAt'>) => {
    const t = { ...c, createdAt: Date.now() }
    saveTd(t)
    setTd(t)
  }

  const reload = useCallback(async () => {
    try {
      setPlayers(await listPlayers())
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])


  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 print:bg-white">
      <header className="flex items-center gap-4 border-b border-slate-200 bg-white px-6 py-3 print:hidden">
        <img src="/icon-192-v2.png" alt="" className="h-9 w-9 rounded-lg" />
        <h1 className="text-lg font-bold">
          Briç Skor Akdeniz <span className="font-normal text-slate-500">· Hakem Paneli</span>
        </h1>
        {password && (
          <nav className="ml-6 flex gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                ['tournament', 'Turnuva'],
                ['players', `Oyuncular (${players.length}${vizeCount ? ` · vize ${vizeCount.toLocaleString('tr-TR')}` : ''})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`h-9 rounded-lg px-4 text-sm font-medium ${tab === id ? 'bg-white shadow-sm' : 'text-slate-600'}`}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-4 text-sm">
          {password && (
            <button type="button" onClick={() => setPassword(null)} className="font-medium text-slate-600">
              Çıkış
            </button>
          )}
          <a href="/?arsiv=1" className="font-medium text-slate-600">
            📚 Arşiv
          </a>
          <a href="/" className="font-medium text-emerald-800">
            Uygulamaya dön
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-7xl p-6 print:p-0">
        {!cloudEnabled ? (
          <p className="rounded-xl bg-amber-50 p-4 text-amber-900">Hakem paneli için sunucu bağlantısı gerekli.</p>
        ) : !password ? (
          <Login
            onLogin={pw => {
              setPassword(pw)
              void reload()
            }}
          />
        ) : (
          <>
            {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {tab === 'players' ? (
              <PlayersTab players={players} password={password} reload={reload} />
            ) : td ? (
              <Ready
                players={players}
                t={td}
                onNew={() => {
                  saveTd(null)
                  setTd(null)
                }}
                onFinished={() => {
                  const t = { ...td, finished: true }
                  saveTd(t)
                  setTd(t)
                }}
                onBye={bye => {
                  const t = { ...td, bye }
                  saveTd(t)
                  setTd(t)
                }}
              />
            ) : (
              <div className="space-y-4">
                <OpenExisting
                  password={password}
                  onOpened={t => {
                    saveTd(t)
                    setTd(t)
                  }}
                />
                <nav className="inline-flex gap-1 rounded-xl bg-white p-1 shadow-sm">
                  {(
                    [
                      ['own', 'Yeni turnuva (bu panelde)'],
                      ['mc', '🎩 Magic Contest dosyasından'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSource(id)}
                      className={`h-10 rounded-lg px-4 text-sm font-semibold ${source === id ? 'bg-emerald-700 text-white' : 'text-slate-600'}`}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
                {source === 'mc' ? (
                  <McImport onCreated={created} />
                ) : (
                  <SetupTab players={players} onCreated={created} />
                )}
              </div>
            )}
          </>
        )}
        <p className="mt-8 text-center text-xs text-slate-400 print:hidden">
          Sürüm: {__BUILD_TIME__} · <CheckUpdateButton />
        </p>
      </div>
    </main>
  )
}

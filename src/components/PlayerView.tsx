// "Oyuncu" modu: herkes tek QR'ı okutur, kendini bulur; telefon her turda nereye gideceğini ve rakibini gösterir.

import { useEffect, useRef, useState } from 'react'
import { claimPlayer, myClaim } from '../cloud/api'
import { sharedNumbers, type Movement } from '../tournament/movement'
import { roundDone } from '../tournament/myTable'
import { useTimerRound } from '../timer/useTimer'
import { allPlayers, findPlayers, pairCurrentRound, pairSeat, parseSlot, slotOf, type MyPair, type PlayerMatch } from '../tournament/myPair'
import { pairLabel, pairNames } from '../tournament/pairs'
import { formatWithLead, isArtificial, resultKey } from '../tournament/results'
import type { Tournament } from '../tournament/storage'
import { dative } from '../tr'
import { Card, RoundButton } from './ui'
import TdCallButton from './TdCallButton'
import { RemainingBoards } from './RoundSummary'

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`)
const range = (b: number[]) => (b.length === 1 ? `${b[0]}` : `${b[0]}–${b[b.length - 1]}`)
const DIR = { NS: 'Kuzey-Güney', EW: 'Doğu-Batı' } as const

// ---------------- Kimsiniz? ----------------

export function PlayerPicker({ tournament, m, onPick, noNames, onLeave, adminClaim }: {
  tournament: Tournament
  m: Movement
  onPick: (p: MyPair) => void
  /** yanlış turnuvaya girildiyse çıkış */
  onLeave: () => void
  adminClaim?: React.ReactNode
  /** hakem henüz isimleri girmediyse */
  noNames: boolean
}) {
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  const code = tournament.cloud?.code
  const onPickRef = useRef(onPick)
  useEffect(() => {
    onPickRef.current = onPick
  })

  // Bu telefon bu turnuvada zaten bir oyuncuya bağlıysa (ör. uygulama sıfırlandı) doğrudan ona dön
  useEffect(() => {
    if (!code) return
    let cancelled = false
    void myClaim(code).then(slot => {
      const p = slot ? parseSlot(slot) : null
      if (!cancelled && p) onPickRef.current(p.pair)
    })
    return () => {
      cancelled = true
    }
  }, [code])

  let hits: PlayerMatch[] = []
  let everyone: PlayerMatch[] = []
  try {
    hits = findPlayers(m, tournament.names, q)
    everyone = allPlayers(m, tournament.names)
  } catch {
    // bozuk bir isim kaydı ekranı bozmasın
  }
  const searching = q.trim().length > 0
  const digits = /^\d+$/.test(q.trim())
  const list = searching ? hits : everyone

  const pick = async (h: PlayerMatch) => {
    if (busy) return
    if (!window.confirm(`${h.player} (${pairLabel(howell, h.pair.side, h.pair.number)}) olarak girilsin mi?\n\nBu telefon size bağlanır; değiştirmek için hakem gerekir.`)) return
    if (!code) return onPick(h.pair)
    setBusy(true)
    setMsg(null)
    try {
      const r = await claimPlayer(code, slotOf(h.pair, h.idx))
      if (r.ok) {
        onPick(h.pair)
      } else if (r.reason === 'device') {
        const p = parseSlot(r.slot)
        if (p) {
          window.alert('Bu telefon bu turnuvaya zaten başka bir oyuncu olarak girilmiş; o oyuncuya dönülüyor. Yanlışsa hakeme söyleyin.')
          onPick(p.pair)
        }
      } else if (r.reason === 'taken') {
        setMsg(`${h.player} başka bir telefondan girilmiş. Siz değilseniz ya da telefon değiştirdiyseniz hakeme söyleyin; hakem bağlantıyı kaldırınca girebilirsiniz.`)
      } else {
        setMsg('Bu turnuva kapanmış ya da bulunamadı.')
      }
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="text-center">
        <div className="text-sm text-slate-500">{tournament.name}</div>
        <div className="text-2xl font-bold">Kimsiniz?</div>
        <p className="mt-1 text-sm text-slate-500">Listeden adınıza dokunun. Telefon her turda hangi masaya gideceğinizi gösterir.</p>
      </Card>

      {noNames ? (
        <Card className="bg-amber-50 text-center text-amber-900">
          Hakem çift listesini henüz hazırlamadı. Birkaç dakika sonra tekrar deneyin ya da hakeme başvurun.
        </Card>
      ) : (
        <>
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="🔍 Ara: lisans no ya da ad"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-12 w-full rounded-2xl border border-slate-300 bg-white px-4 text-lg text-slate-900"
          />
          {list.length > 0 && (
            <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
              {list.map(h => (
                <button
                  key={`${h.pair.side}-${h.pair.number}-${h.idx}`}
                  type="button"
                  onClick={() => void pick(h)}
                  disabled={busy}
                  className="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-4 text-left first:border-t-0 active:bg-emerald-50"
                >
                  <span className="flex-1">
                    <span className="block text-lg font-semibold">{h.player}</span>
                    <span className="block text-sm text-slate-500">
                      {pairLabel(howell, h.pair.side, h.pair.number)}
                      {h.partner && <> · eşi: {h.partner}</>}
                    </span>
                  </span>
                  <span className="text-slate-400">›</span>
                </button>
              ))}
            </section>
          )}
          {searching && q.trim().length >= (digits ? 1 : 3) && hits.length === 0 && (
            <Card className="text-center text-sm text-slate-600">
              Bu turnuvada <b>{q.trim()}</b> bulunamadı. Listede yoksanız hakeme başvurun.
            </Card>
          )}
          {searching && q.trim().length < 3 && !digits && (
            <p className="px-1 text-center text-sm text-slate-500">Aramak için en az 3 harf yazın.</p>
          )}
        </>
      )}

      {msg && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{msg}</p>}

      {adminClaim}

      <button
        type="button"
        className="h-12 w-full rounded-2xl bg-white text-sm font-medium text-red-700 shadow-sm"
        onClick={() => {
          if (window.confirm(`"${tournament.name}" turnuvasından çıkılsın mı? Başka bir kodla girebilirsiniz.`)) onLeave()
        }}
      >
        ← Bu turnuvadan çık (yanlış turnuva)
      </button>
    </div>
  )
}

// ---------------- Oyuncunun ekranı ----------------

export function PlayerView({ tournament, m, me, openBoard, openStandings, openMyGame, onLeave, codeBox, adminClaim }: {
  tournament: Tournament
  m: Movement
  me: MyPair
  openBoard: (round: number, table: number, board: number) => void
  openStandings: () => void
  /** "Benim turnuvam": skor kartı ve performans */
  openMyGame?: () => void
  onLeave: () => void
  codeBox?: React.ReactNode
  adminClaim?: React.ReactNode
}) {
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  const total = m.rounds.length
  // Şu anki tur: hakem süreyi başlattıysa onun turu (herkes aynı anda masa değiştirir);
  // yoksa çiftin skoru eksik ilk turu.
  const timerRound = useTimerRound(tournament.cloud?.id)
  const auto = pairCurrentRound(m, tournament.results, me)
  const live = timerRound ? Math.min(Math.max(timerRound, 1), total) : (auto ?? total)
  // elle seçilen tur, seçildiği andaki canlı tura bağlı; hakem yeni turu
  // başlatınca seçim kendiliğinden düşer ve ekran yeni masaya geçer
  const [pick, setPick] = useState<{ round: number; at: number } | null>(null)
  const manual = pick && pick.at === live ? pick.round : null
  const setManual = (r: number | null) => setPick(r === null ? null : { round: r, at: live })
  const round = manual ?? live
  const finished = auto === null
  /** Sadece şu anki tur ve oynanmış turlar girilebilir; ileri turlara skor girilmez. */
  const canEnter = round <= live
  // hakem çağrısı: şu anki turdaki masamız
  const liveSeat = pairSeat(m, live, me)
  // geçmiş turlarda eksik kalan skorlar (çiftin o turdaki masası)
  const missingRounds: { r: number; table: number }[] = []
  for (let r = 1; r < live; r++) {
    const ps = pairSeat(m, r, me)
    if (ps && ps.opponent !== null && !roundDone(m, tournament.results, r, ps.table)) missingRounds.push({ r, table: ps.table })
  }
  const s = pairSeat(m, round, me)
  const prev = round > 1 ? pairSeat(m, round - 1, me) : null
  const next = round < m.rounds.length ? pairSeat(m, round + 1, me) : null
  const myNames = pairNames(tournament.names, me.side, me.number)
  const oppLabel = (n: number, dir: 'NS' | 'EW') => {
    const side = howell ? 'NS' : dir
    const names = pairNames(tournament.names, side, n)
    return { label: pairLabel(howell, side, n), names }
  }

  return (
    <div className="space-y-4">
      {codeBox}

      <Card className="text-center">
        <div className="text-sm text-slate-500">{tournament.name}</div>
        <div className="text-lg font-bold">{myNames || pairLabel(howell, me.side, me.number)}</div>
        <div className="text-sm text-slate-500">{pairLabel(howell, me.side, me.number)}</div>
        <div className="mt-3 flex items-center justify-between">
          <RoundButton disabled={round <= 1} onClick={() => setManual(round - 1)}>−</RoundButton>
          <div>
            <div className="text-xs text-slate-500">Tur</div>
            <div className="text-2xl font-bold">
              {round}
              <span className="text-base text-slate-400"> / {m.rounds.length}</span>
            </div>
          </div>
          <RoundButton disabled={round >= m.rounds.length} onClick={() => setManual(round + 1)}>+</RoundButton>
        </div>
        {manual !== null && manual !== live && (
          <button type="button" onClick={() => setManual(null)} className="mt-2 text-sm font-medium text-emerald-800">
            Şu anki tura dön (Tur {live})
          </button>
        )}
      </Card>

      {missingRounds
        .filter(x => x.r !== round)
        .map(x => (
          <button
            key={x.r}
            type="button"
            onClick={() => setManual(x.r)}
            className="w-full rounded-2xl bg-amber-50 p-3 text-left text-sm text-amber-900 ring-1 ring-amber-200"
          >
            ⚠️ <b>{x.r}. turda</b> (Masa {x.table}) girilmemiş skor var. Girmek için dokunun.
          </button>
        ))}

      {finished && manual === null && round >= total ? (
        <Card className="space-y-3 text-center">
          <div className="text-4xl">🎉</div>
          <div className="text-lg font-bold">Bütün turlarınız bitti</div>
          <p className="text-sm text-slate-500">Diğer masalar bitince sıralama kesinleşir.</p>
          <button type="button" onClick={openStandings} className="h-12 w-full rounded-xl bg-amber-400 font-semibold text-slate-900">
            🏆 Sıralama ve sonuçlar
          </button>
        </Card>
      ) : !s || s.opponent === null ? (
        <Card className="text-center">
          <div className="text-lg font-bold">Bu tur oturuyorsunuz</div>
          <p className="text-sm text-slate-500">Bu turda oynamıyorsunuz. Sıradaki turu + ile görebilirsiniz.</p>
        </Card>
      ) : (
        <>
          <Card className="space-y-3 border-2 border-emerald-600">
            {prev && prev.table !== s.table && round === live && manual === null && (
              <div className="rounded-xl bg-emerald-50 p-2 text-center font-semibold text-emerald-900">🚶 Masa {dative(s.table)} geçin</div>
            )}
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500">Masanız</div>
                <div className="text-5xl font-black leading-none">{s.table}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">Oturacağınız yön</div>
                <div className="text-xl font-bold">{DIR[s.dir]}</div>
              </div>
            </div>
            <div className="border-t border-slate-100 pt-2">
              <div className="text-xs text-slate-500">Rakibiniz · {oppLabel(s.opponent, s.dir === 'NS' ? 'EW' : 'NS').label}</div>
              <div className="text-lg font-semibold">{oppLabel(s.opponent, s.dir === 'NS' ? 'EW' : 'NS').names || 'İsim girilmedi'}</div>
            </div>
            <div className="text-sm text-slate-500">
              Boardlar: <b className="text-slate-900">{range(s.a.boards)}</b>
            </div>
          </Card>

          {canEnter && <RemainingBoards boards={s.a.boards} ns={s.a.ns} results={tournament.results} />}

          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            {s.a.boards.map(b => {
              const r = tournament.results[resultKey(b, s.a.ns)]
              return (
                <button
                  key={b}
                  type="button"
                  disabled={!canEnter}
                  onClick={() => canEnter && openBoard(round, s.table, b)}
                  className="flex w-full items-center justify-between border-t border-slate-100 px-4 py-4 text-left first:border-t-0 active:bg-emerald-50"
                >
                  <div className="text-lg font-bold">Board {b}</div>
                  {r ? (
                    <div className="text-right">
                      <div className="font-medium">{formatWithLead(r)}</div>
                      {!isArtificial(r) && <div className="text-sm text-slate-500">K-G {signed(r.nsScore)}</div>}
                    </div>
                  ) : canEnter ? (
                    <span className="rounded-full bg-emerald-700 px-4 py-1.5 text-sm font-semibold text-white">Gir</span>
                  ) : (
                    <span className="text-sm text-slate-400">henüz değil</span>
                  )}
                </button>
              )
            })}
          </section>
        </>
      )}

      {!(finished && manual === null) && round < m.rounds.length && (
        <Card className="text-sm text-slate-600">
          <div className="text-xs font-semibold uppercase text-slate-400">Sonraki tur (Tur {round + 1})</div>
          {!next || next.opponent === null ? (
            <div>Oturuyorsunuz.</div>
          ) : (
            <div>
              <b>Masa {next.table}</b> · {DIR[next.dir]} · Rakip {oppLabel(next.opponent, next.dir === 'NS' ? 'EW' : 'NS').label}
              {oppLabel(next.opponent, next.dir === 'NS' ? 'EW' : 'NS').names && <> ({oppLabel(next.opponent, next.dir === 'NS' ? 'EW' : 'NS').names})</>}
            </div>
          )}
        </Card>
      )}

      {!tournament.finished && liveSeat && liveSeat.opponent !== null && <TdCallButton tid={tournament.cloud?.id} table={liveSeat.table} />}

      <div className={`grid gap-2 ${openMyGame && !(finished && manual === null) ? 'grid-cols-2' : ''}`}>
        {openMyGame && (
          <button type="button" onClick={openMyGame} className="h-11 w-full rounded-2xl bg-white text-sm font-semibold text-emerald-800 shadow-sm ring-1 ring-emerald-200">
            📋 Benim turnuvam
          </button>
        )}
        {!(finished && manual === null) && (
          <button type="button" onClick={openStandings} className="h-11 w-full rounded-2xl bg-amber-400 text-sm font-semibold text-slate-900">
            🏆 Ara sıralama
          </button>
        )}
      </div>

      {adminClaim}

      <button
        type="button"
        className="h-11 w-full rounded-2xl text-sm font-medium text-red-700"
        onClick={() => {
          if (window.confirm('Turnuvadan çıkılsın mı? Skorlar silinmez, QR ile tekrar girebilirsiniz.')) onLeave()
        }}
      >
        Turnuvadan çık
      </button>
    </div>
  )
}

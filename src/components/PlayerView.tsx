// "Oyuncu" modu: herkes tek QR'ı okutur, kendini bulur; telefon her turda nereye gideceğini ve rakibini gösterir.

import { useEffect, useRef, useState } from 'react'
import { isHowell, type Movement } from '../tournament/movement'
import { findPlayers, pairCurrentRound, pairSeat, type MyPair } from '../tournament/myPair'
import { pairLabel, pairNames } from '../tournament/pairs'
import { formatResult, isArtificial, resultKey } from '../tournament/results'
import type { Tournament } from '../tournament/storage'
import { dative } from '../tr'
import { Card, RoundButton } from './ui'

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
  // GEÇİCİ tanı: bazı telefonlarda harfler kutuya düşmüyor; hangi olayların geldiğini say
  const [dbg, setDbg] = useState({ kd: 0, bi: 0, inp: 0, ch: 0, cs: 0, ce: 0, last: '' })
  const renders = useRef(0)
  renders.current++
  const mountedAt = useRef(Date.now())
  const [, tick] = useState(0)
  const [fb, setFb] = useState({ fo: 0, bl: 0 })
  // tanı satırını saniyede bir tazele (kaç çizim oldu görünsün)
  useEffect(() => {
    const t = window.setInterval(() => tick(x => x + 1), 1000)
    return () => window.clearInterval(t)
  }, [])
  const bump = (k: 'kd' | 'bi' | 'inp' | 'ch' | 'cs' | 'ce', extra = '') =>
    setDbg(d => ({ ...d, [k]: d[k] + 1, last: extra || d.last }))
  let hits: ReturnType<typeof findPlayers> = []
  try {
    hits = findPlayers(m, tournament.names, q)
  } catch {
    hits = [] // bozuk bir isim kaydı yazmayı engellemesin
  }
  const digits = /^\d+$/.test(q.trim())
  return (
    <div className="space-y-4">
      <Card className="text-center">
        <div className="text-sm text-slate-500">{tournament.name}</div>
        <div className="text-2xl font-bold">Kimsiniz?</div>
        <p className="mt-1 text-sm text-slate-500">Lisans numaranızı ya da adınızı yazın. Telefon her turda hangi masaya gideceğinizi gösterir.</p>
      </Card>

      {noNames ? (
        <Card className="bg-amber-50 text-center text-amber-900">
          Hakem çift listesini henüz hazırlamadı. Birkaç dakika sonra tekrar deneyin ya da hakeme başvurun.
        </Card>
      ) : (
        <>
          <input
            // Kontrolsüz kutu: bazı telefon klavyelerinde (ör. Samsung) kontrollü kutu harfleri yutabiliyor;
            // yazılan harf her durumda kutuda kalır, arama input/keyup olaylarından da güncellenir
            defaultValue={q}
            onChange={e => {
              bump('ch')
              setQ(e.currentTarget.value)
            }}
            onInput={e => {
              bump('inp', `v=${JSON.stringify(e.currentTarget.value)}`)
              setQ(e.currentTarget.value)
            }}
            onKeyDown={e => bump('kd', `key=${e.key} prevented=${e.defaultPrevented}`)}
            onBeforeInput={e => bump('bi', `bi=${JSON.stringify((e.nativeEvent as InputEvent).data)}`)}
            onKeyUp={e => setQ(e.currentTarget.value)}
            onCompositionStart={() => bump('cs')}
            onFocus={() => setFb(f => ({ ...f, fo: f.fo + 1 }))}
            onBlur={() => setFb(f => ({ ...f, bl: f.bl + 1 }))}
            onCompositionEnd={e => {
              bump('ce')
              setQ(e.currentTarget.value)
            }}
            placeholder="Lisans no ya da ad soyad"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            type="search"
            className="h-14 w-full rounded-2xl border border-slate-300 bg-white px-4 text-xl text-slate-900"
          />
          <p className="px-1 font-mono text-[11px] text-slate-400">
            tanı: kd{dbg.kd} bi{dbg.bi} in{dbg.inp} ch{dbg.ch} cs{dbg.cs} ce{dbg.ce} fo{fb.fo} bl{fb.bl} çizim{renders.current}/
            {Math.round((Date.now() - mountedAt.current) / 1000)}sn q={JSON.stringify(q)} {dbg.last}
          </p>
          {hits.length > 0 && (
            <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
              {hits.map(h => (
                <button
                  key={`${h.pair.side}-${h.pair.number}`}
                  type="button"
                  onClick={() => {
                    if (window.confirm(`${h.player} (${pairLabel(isHowell(m), h.pair.side, h.pair.number)}) olarak girilsin mi?`)) onPick(h.pair)
                  }}
                  className="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-4 text-left first:border-t-0 active:bg-emerald-50"
                >
                  <span className="w-16 shrink-0 text-sm font-bold text-slate-500">{pairLabel(isHowell(m), h.pair.side, h.pair.number)}</span>
                  <span className="flex-1">
                    <span className="block text-lg font-semibold">{h.player}</span>
                    <span className="block text-sm text-slate-500">{h.names}</span>
                  </span>
                  <span className="text-slate-400">›</span>
                </button>
              ))}
            </section>
          )}
          {q.trim().length >= (digits ? 1 : 3) && hits.length === 0 && (
            <Card className="text-center text-sm text-slate-600">
              Bu turnuvada <b>{q.trim()}</b> bulunamadı. Numarayı kontrol edin; listede yoksanız hakeme başvurun.
            </Card>
          )}
          {q.trim().length > 0 && q.trim().length < 3 && !digits && (
            <p className="px-1 text-center text-sm text-slate-500">Adınızın en az 3 harfini yazın.</p>
          )}
        </>
      )}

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

export function PlayerView({ tournament, m, me, openBoard, openStandings, onLeave, codeBox, adminClaim }: {
  tournament: Tournament
  m: Movement
  me: MyPair
  openBoard: (round: number, table: number, board: number) => void
  openStandings: () => void
  onLeave: () => void
  codeBox?: React.ReactNode
  adminClaim?: React.ReactNode
}) {
  const howell = isHowell(m)
  const auto = pairCurrentRound(m, tournament.results, me)
  const [manual, setManual] = useState<number | null>(null)
  const round = manual ?? auto ?? m.rounds.length
  const finished = auto === null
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
        {manual !== null && manual !== auto && (
          <button type="button" onClick={() => setManual(null)} className="mt-2 text-sm font-medium text-emerald-800">
            {finished ? 'Son tura dön' : `Şu anki tura dön (Tur ${auto})`}
          </button>
        )}
      </Card>

      {finished && manual === null ? (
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
            {prev && prev.table !== s.table && round === auto && (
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

          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            {s.a.boards.map(b => {
              const r = tournament.results[resultKey(b, s.a.ns)]
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => openBoard(round, s.table, b)}
                  className="flex w-full items-center justify-between border-t border-slate-100 px-4 py-4 text-left first:border-t-0 active:bg-emerald-50"
                >
                  <div className="text-lg font-bold">Board {b}</div>
                  {r ? (
                    <div className="text-right">
                      <div className="font-medium">{formatResult(r)}</div>
                      {!isArtificial(r) && <div className="text-sm text-slate-500">K-G {signed(r.nsScore)}</div>}
                    </div>
                  ) : (
                    <span className="rounded-full bg-emerald-700 px-4 py-1.5 text-sm font-semibold text-white">Gir</span>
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

      {!(finished && manual === null) && (
        <button type="button" onClick={openStandings} className="h-11 w-full rounded-2xl bg-amber-400 text-sm font-semibold text-slate-900">
          🏆 Ara sıralama
        </button>
      )}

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

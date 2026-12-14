// "Oyna": eli kart kart oynatma (bricskor'daki gibi). Her yasal kartın altında, o kart oynanırsa deklaranın
// en iyi oyunla toplam kaç levée alacağı (double dummy) yazar.
import { useEffect, useMemo, useState } from 'react'
import type { Seat } from '../scoring/score'
import { solvePlay, type Strain } from '../hands/analysis'
import { legalCards, playState, rankValue, remainingPbn, sideOf, SUITS, type Card, type Played } from '../hands/play'

const TR: Record<Seat, string> = { N: 'Kuzey', E: 'Doğu', S: 'Güney', W: 'Batı' }
const SYM: Record<string, string> = { S: '♠', H: '♥', D: '♦', C: '♣', NT: 'SA' }
const red = (s: string) => s === 'H' || s === 'D'
const rankTxt = (c: Card) => (c[1] === 'T' ? '10' : c[1])
const STRAIN_LIST: Strain[] = ['C', 'D', 'H', 'S', 'NT']

export default function PlayBoard({ deal, declarer: decl0, strain: strain0, names }: {
  deal: string
  /** bizim masadaki kontrat (yoksa kullanıcı seçer) */
  declarer?: Seat
  strain?: Strain
  names?: Partial<Record<Seat, string>>
}) {
  const [declarer, setDeclarer] = useState<Seat>(decl0 ?? 'S')
  const [strain, setStrain] = useState<Strain>(strain0 ?? 'NT')
  const [plays, setPlays] = useState<Card[]>([])
  const [showDD, setShowDD] = useState(true)
  const st = useMemo(() => playState(deal, declarer, strain, plays), [deal, declarer, strain, plays])

  // double dummy: sıradaki oyuncunun her yasal kartı için
  const [dd, setDd] = useState<{ key: string; map: Map<string, number> } | null>(null)
  const [ddErr, setDdErr] = useState(false)
  const ddKey = `${declarer}|${strain}|${plays.join(',')}`
  useEffect(() => {
    if (!showDD || !st || !st.toPlay) return
    let off = false
    const first = st.current[0]?.seat ?? st.toPlay
    // ekran önce çizilsin, hesap sonra (DDS tarayıcıyı kısa süre meşgul eder)
    const t = setTimeout(() => {
      solvePlay(remainingPbn(st), strain, first, st.current.map(p => p.card))
        .then(map => !off && setDd({ key: ddKey, map }))
        .catch(() => !off && setDdErr(true))
    }, 30)
    return () => {
      off = true
      clearTimeout(t)
    }
  }, [showDD, st, strain, ddKey])

  if (!st) return null
  const declSide = sideOf(declarer)
  const done = st.toPlay === null
  const remaining = 13 - st.tricks.length
  const ddMap = showDD && dd?.key === ddKey ? dd.map : null
  // kartın deklarana göre değeri: sıradaki taraf kalanlardan `score` alır
  const declTotal = (score: number) =>
    st.won[declSide] + (st.toPlay && sideOf(st.toPlay) === declSide ? score : remaining - score)
  const best = ddMap && ddMap.size ? (st.toPlay && sideOf(st.toPlay) === declSide ? Math.max : Math.min)(...[...ddMap.values()].map(declTotal)) : null
  const legal = st.toPlay ? legalCards(st.hands[st.toPlay], st.current) : []
  // masada gösterilecek levée: oynanan, yoksa son biten
  const shown: Played[] = st.current.length ? st.current : (st.tricks.at(-1)?.cards ?? [])
  const shownWinner = st.current.length ? null : st.tricks.at(-1)?.winner

  const play = (c: Card) => setPlays(p => [...p, c])
  const reset = (fn: () => void) => {
    fn()
    setPlays([])
  }

  const hand = (seat: Seat) => {
    const mine = st.toPlay === seat
    return (
      <div className={`rounded-lg p-1 ${mine ? 'bg-amber-50 ring-2 ring-amber-400' : ''}`}>
        <div className="mb-0.5 text-xs font-semibold text-slate-500">
          {TR[seat]}
          {seat === declarer ? ' · deklaran' : ''}
        </div>
        {names?.[seat] && <div className="mb-0.5 max-w-[8rem] truncate text-xs font-bold text-slate-800">{names[seat]}</div>}
        {SUITS.map(s => {
          const cards = st.hands[seat].filter(c => c[0] === s).sort((a, b) => rankValue(b) - rankValue(a))
          return (
            <div key={s} className="flex min-h-6 items-start gap-x-[3px]">
              <span className={`w-3.5 shrink-0 pt-0.5 ${red(s) ? 'text-red-600' : ''}`}>{SYM[s]}</span>
              {/* kartlar kendi kutusunda: alt satıra geçen kartlar ilk kartın hizasından başlar */}
              <div className="flex min-w-0 flex-wrap gap-x-[3px] gap-y-0.5">
              {cards.length === 0 && <span className="pt-0.5 text-slate-300">–</span>}
              {cards.map(c => {
                const ok = mine && legal.includes(c)
                const v = ok && ddMap?.has(c) ? declTotal(ddMap.get(c)!) : null
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={!ok}
                    onClick={() => play(c)}
                    className={`flex flex-col items-center rounded leading-tight ${
                      ok ? 'min-w-[1.35rem] bg-white px-0.5 font-bold shadow-sm ring-1 ring-slate-300 active:bg-amber-100' : mine ? 'text-slate-300' : 'font-medium'
                    }`}
                  >
                    <span>{rankTxt(c)}</span>
                    {v !== null && (
                      <span className={`text-[10px] font-semibold ${v === best ? 'text-emerald-700' : 'text-red-600'}`}>{v}</span>
                    )}
                  </button>
                )
              })}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const trickCard = (seat: Seat) => {
    const p = shown.find(x => x.seat === seat)
    if (!p) return null
    const pos = { N: 'left-1/2 top-1 -translate-x-1/2', S: 'bottom-1 left-1/2 -translate-x-1/2', W: 'left-1 top-1/2 -translate-y-1/2', E: 'right-1 top-1/2 -translate-y-1/2' }[seat]
    return (
      <span
        className={`absolute ${pos} flex h-7 w-9 items-center justify-center rounded border bg-white text-sm font-bold ${
          red(p.card[0]) ? 'text-red-600' : ''
        } ${shownWinner === seat ? 'border-emerald-600 ring-2 ring-emerald-500' : 'border-slate-300'} ${st.current.length ? '' : 'opacity-70'}`}
      >
        {SYM[p.card[0]]}
        {rankTxt(p.card)}
      </span>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 text-sm shadow-sm">
        <span className="text-slate-500">Kontrat:</span>
        <select
          value={strain}
          onChange={e => reset(() => setStrain(e.target.value as Strain))}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2 font-semibold"
        >
          {STRAIN_LIST.map(s => (
            <option key={s} value={s}>
              {SYM[s]}
            </option>
          ))}
        </select>
        <span className="text-slate-500">Deklaran:</span>
        <select
          value={declarer}
          onChange={e => reset(() => setDeclarer(e.target.value as Seat))}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2 font-semibold"
        >
          {(['N', 'E', 'S', 'W'] as Seat[]).map(s => (
            <option key={s} value={s}>
              {TR[s]}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-1.5 text-[15px]">
        <div className="grid grid-cols-[minmax(0,1fr)_7rem_minmax(0,1fr)] items-center gap-1">
          <div className="text-xs text-slate-500">
            Levée {Math.min(st.tricks.length + 1, 13)}/13
            <br />
            <b className="text-slate-800">K-G {st.won.NS}</b> · <b className="text-slate-800">D-B {st.won.EW}</b>
          </div>
          <div className="justify-self-center">{hand('N')}</div>
          <div />
          <div className="self-start">{hand('W')}</div>
          <div className="relative h-28 w-28 rounded-lg bg-emerald-700">
            {(['N', 'W', 'E', 'S'] as Seat[]).map(x => (
              <span key={x}>{trickCard(x)}</span>
            ))}
          </div>
          <div className="self-start justify-self-end">{hand('E')}</div>
          <div />
          <div className="justify-self-center">{hand('S')}</div>
          <div />
        </div>
      </div>

      <div className="rounded-xl bg-white p-3 text-sm shadow-sm">
        {done ? (
          <div className="font-semibold">
            Oyun bitti: {TR[declarer]} {SYM[strain]} — deklaran {st.won[declSide]} levée aldı.
          </div>
        ) : (
          <div>
            Sıra: <b>{TR[st.toPlay!]}</b>
            {st.current.length === 0 && st.tricks.length === 0 ? ' (ilk atak)' : ''}
          </div>
        )}
        {showDD && !done && (
          <div className="mt-1 text-slate-600">
            {ddErr
              ? 'Double dummy hesaplanamadı.'
              : best === null
                ? 'Double dummy hesaplanıyor…'
                : `En iyi oyunla deklaran toplam ${best} levée alır. Kartların altındaki sayı: o kart oynanırsa deklaranın alacağı levée (yeşil en iyisi).`}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={plays.length === 0}
          onClick={() => setPlays(p => p.slice(0, -1))}
          className="h-11 rounded-xl border border-slate-300 bg-white font-semibold disabled:opacity-40"
        >
          ‹ Geri al
        </button>
        <button
          type="button"
          disabled={plays.length === 0}
          onClick={() => setPlays([])}
          className="h-11 rounded-xl border border-slate-300 bg-white font-semibold disabled:opacity-40"
        >
          Baştan
        </button>
        <button
          type="button"
          onClick={() => setShowDD(x => !x)}
          className={`h-11 rounded-xl border font-semibold ${showDD ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 bg-white'}`}
        >
          DD {showDD ? 'açık' : 'kapalı'}
        </button>
      </div>
    </div>
  )
}

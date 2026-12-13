// Bir turnuvanın tur süresini canlı izler; her saniye yeniden çizer.
// Dönen süre "şu anki" durumdur: süre bitince sonraki tur / ara kendiliğinden hesaplanır.
import { useEffect, useRef, useState } from 'react'
import { cloudEnabled, getTimer, subscribeTimer } from '../cloud/api'
import { current, fromServer, nextChange, type TimerState } from './timer'

export function useTimer(tournamentId: string | undefined) {
  const [timer, setTimerState] = useState<TimerState | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const offset = useRef(0) // sunucu saati - bu cihazın saati

  useEffect(() => {
    if (!tournamentId || !cloudEnabled) return
    let cancelled = false
    const load = () =>
      getTimer(tournamentId)
        .then(r => {
          if (cancelled) return
          offset.current = Date.parse(r.now) - Date.now()
          setTimerState(r.timer ? fromServer(r.timer, offset.current) : null)
        })
        .catch(() => {
          // süre özelliği sunucuda yoksa (eski SQL) sessizce gösterme
        })
    void load()
    const stop = subscribeTimer(tournamentId, row => setTimerState(fromServer(row, offset.current)))
    // telefon uykudan uyanınca yeniden çek (canlı bağlantı kopmuş olabilir)
    const onVisible = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      stop()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [tournamentId])

  useEffect(() => {
    if (!timer) return
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [timer])

  return { timer: timer && current(timer, now), now, setLocal: setTimerState }
}

/** Hakemin başlattığı / sıradaki tur (süre yoksa null). Saniye saymaz; sadece tur değişince yeniden çizer. */
export function useTimerRound(tournamentId: string | undefined): number | null {
  const [timer, setTimer] = useState<TimerState | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!tournamentId || !cloudEnabled) return
    let cancelled = false
    let offset = 0
    const load = () =>
      getTimer(tournamentId)
        .then(r => {
          if (cancelled) return
          offset = Date.parse(r.now) - Date.now()
          setTimer(r.timer ? fromServer(r.timer, offset) : null)
          setNow(Date.now())
        })
        .catch(() => {
          // süre özelliği yoksa tur skorlardan tahmin edilir
        })
    void load()
    const stop = subscribeTimer(tournamentId, row => {
      setTimer(fromServer(row, offset))
      setNow(Date.now())
    })
    const onVisible = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      stop()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [tournamentId])
  // süre bitince (tur ya da ara değişince) yeniden çiz
  useEffect(() => {
    if (!timer) return
    let id = 0
    const arm = () => {
      const at = nextChange(timer, Date.now())
      if (at === null) return
      id = window.setTimeout(() => {
        setNow(Date.now())
        arm()
      }, Math.min(Math.max(at - Date.now() + 300, 200), 2 ** 31 - 1))
    }
    arm()
    return () => window.clearTimeout(id)
  }, [timer])
  return timer ? current(timer, now).round : null
}

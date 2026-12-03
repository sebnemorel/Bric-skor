// Bir turnuvanın eksik çift bilgisini (taraf, geç gelen çiftin turu) canlı izler.
import { useEffect, useRef } from 'react'
import { cloudEnabled, getBye, subscribeBye } from './api'
import type { ByeInfo } from '../tournament/movement'

export function useBye(tournamentId: string | undefined, onChange: (bye: ByeInfo) => void) {
  const cb = useRef(onChange)
  useEffect(() => {
    cb.current = onChange
  })
  useEffect(() => {
    if (!tournamentId || !cloudEnabled) return
    let cancelled = false
    const load = () =>
      getBye(tournamentId).then(b => {
        if (!cancelled && b) cb.current(b)
      })
    void load()
    const stop = subscribeBye(tournamentId, b => cb.current(b))
    // telefon uykudan uyanınca yeniden çek (canlı bağlantı kopmuş olabilir)
    const onVisible = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      stop()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [tournamentId])
}

export const sameBye = (a?: ByeInfo | null, b?: ByeInfo | null) =>
  (a?.side ?? 'EW') === (b?.side ?? 'EW') && (a?.arrived ?? null) === (b?.arrived ?? null)

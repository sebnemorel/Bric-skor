// Hakem çağrılarını canlı izler. 15 dakikadan eski çağrılar düşer.
import { useEffect, useState } from 'react'
import { cloudEnabled, fetchTdCalls, subscribeTdCalls, type TdCall } from './api'

export const CALL_MINUTES = 15

export function useTdCalls(tournamentId: string | undefined): { calls: TdCall[]; reload: () => void; now: number } {
  const [state, setState] = useState<{ id?: string; calls: TdCall[] }>({ calls: [] })
  const [now, setNow] = useState(() => Date.now())
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!tournamentId || !cloudEnabled) return
    let off = false
    const load = () =>
      fetchTdCalls(tournamentId).then(calls => {
        if (!off) setState({ id: tournamentId, calls })
      })
    void load()
    const stop = subscribeTdCalls(tournamentId, () => void load())
    // realtime kaçarsa ve süre göstergesi için
    const t = window.setInterval(() => {
      setNow(Date.now())
      void load()
    }, 20000)
    return () => {
      off = true
      stop()
      window.clearInterval(t)
    }
  }, [tournamentId, tick])
  const calls = state.id === tournamentId ? state.calls.filter(c => now - Date.parse(c.calledAt) < CALL_MINUTES * 60000) : []
  return { calls: calls.sort((a, b) => a.calledAt.localeCompare(b.calledAt)), reload: () => setTick(t => t + 1), now }
}

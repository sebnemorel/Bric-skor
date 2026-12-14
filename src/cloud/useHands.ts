// Açılmış elleri getirir. Skorlar değiştikçe (bir board herkesçe bitince) yeniden sorar.
import { useEffect, useState } from 'react'
import { cloudEnabled, fetchHands, tdFetchHands } from './api'

export function useHands(tournamentId: string | undefined, resultsCount: number, secret?: string): Map<number, string> {
  const [state, setState] = useState<{ key: string; hands: Map<number, string> }>({ key: '', hands: new Map() })
  const key = `${tournamentId}|${secret ? 'td' : ''}`
  useEffect(() => {
    if (!tournamentId || !cloudEnabled) return
    let off = false
    const t = window.setTimeout(() => {
      void (secret ? tdFetchHands(tournamentId, secret) : fetchHands(tournamentId)).then(hands => {
        if (!off) setState({ key: `${tournamentId}|${secret ? 'td' : ''}`, hands })
      })
    }, 300) // skorlar art arda gelirse bir kez sor
    return () => {
      off = true
      window.clearTimeout(t)
    }
  }, [tournamentId, secret, resultsCount])
  return state.key === key ? state.hands : new Map()
}

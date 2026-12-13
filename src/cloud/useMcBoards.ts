// Köprünün gönderdiği Magic Contest board sayfalarını canlı izler (MC'den kurulan turnuvalar).
import { useEffect, useState } from 'react'
import { cloudEnabled, fetchMcBoards, subscribeMcBoards } from './api'
import type { McBoardPage } from '../mc/mcPages'

export function useMcBoards(tournamentId: string | undefined, enabled = true): McBoardPage[] {
  const [pages, setPages] = useState<{ id?: string; list: McBoardPage[] }>({ list: [] })
  useEffect(() => {
    if (!tournamentId || !enabled || !cloudEnabled) return
    let cancelled = false
    const load = () =>
      fetchMcBoards(tournamentId).then(list => {
        if (!cancelled) setPages({ id: tournamentId, list })
      })
    void load()
    const stop = subscribeMcBoards(tournamentId, page => {
      if (!page) return void load()
      setPages(prev => ({ id: tournamentId, list: [...(prev.id === tournamentId ? prev.list : []).filter(p => p.board !== page.board), page] }))
    })
    const onVisible = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      stop()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [tournamentId, enabled])
  return pages.id === tournamentId && enabled ? pages.list : []
}

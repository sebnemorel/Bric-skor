// Bulut turnuvasını canlı tutan React kancası.
//
// Akış:
//  1. Açılışta sunucudaki tüm skorlar çekilir, henüz gönderilmemiş yerel değişikliklerle birleştirilir.
//  2. Başka telefonların girdiği skorlar canlı olarak gelir (Supabase Realtime).
//  3. Bu telefonda girilen skor önce yerelde kaydedilir ("bekleyen"), sonra sunucuya gönderilir.
//     İnternet yoksa bekler; bağlantı gelince kendiliğinden gönderilir.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cleanPair, type PairInfo } from '../tournament/pairs'
import { resultKey, type BoardResult } from '../tournament/results'
import { saveTournament, type Tournament } from '../tournament/storage'
import {
  adminWriteResult,
  cloudEnabled,
  deleteResult,
  fetchPairs,
  fetchResults,
  joinTournament,
  LockedError,
  subscribeResults,
  upsertPair,
  upsertResult,
} from './api'
import { applyRemoteChange, mergeNames, mergeResults } from './sync'

export type SyncStatus = 'local' | 'connecting' | 'live' | 'offline'

type Setter = (fn: (prev: Tournament | null) => Tournament | null) => void

export function useCloudSync(tournament: Tournament | null, setTournament: Setter) {
  const [connected, setConnected] = useState(false)
  const [reachable, setReachable] = useState(true)
  const ref = useRef(tournament)
  useLayoutEffect(() => {
    ref.current = tournament
  })
  const flushing = useRef(false)

  const cloudId = cloudEnabled ? tournament?.cloud?.id : undefined
  const pendingCount =
    Object.keys(tournament?.pending ?? {}).length + Object.keys(tournament?.pendingNames ?? {}).length

  /** Kaydedip state'i güncelleyen yardımcı. */
  const modify = useCallback(
    (fn: (prev: Tournament) => Tournament) =>
      setTournament(prev => {
        if (!prev) return prev
        const next = fn(prev)
        if (next !== prev) saveTournament(next)
        return next
      }),
    [setTournament],
  )

  /** Sunucudaki skorları ve turnuvanın bitip bitmediğini yeniden çeker. */
  const resync = useCallback(
    async (cloudId: string) => {
      try {
        const [server, info] = await Promise.all([
          fetchResults(cloudId),
          ref.current?.cloud?.code ? joinTournament(ref.current.cloud.code) : Promise.resolve(null),
        ])
        modify(prev => ({
          ...prev,
          results: mergeResults(server, prev.pending ?? {}),
          finished: prev.finished || Boolean(info?.finishedAt),
        }))
      } catch {
        // bir sonraki açılışta tekrar denenir
      }
    },
    [modify],
  )

  /** Tek bir değişikliği sunucuya gönderir; başarılıysa bekleyenlerden çıkarır. */
  const send = useCallback(
    async (cloudId: string, key: string, value: BoardResult | null): Promise<boolean> => {
      try {
        const [board, ns] = key.split('-').map(Number)
        const secret = ref.current?.cloud?.adminSecret
        if (secret) {
          // hakem: onaylı skorları da değiştirebilir (sunucu turnuva açıksa izin verir)
          if (!(await adminWriteResult(cloudId, secret, board, ns, value))) throw new LockedError('Hakem yetkisi kabul edilmedi.')
        } else if (value) {
          await upsertResult(cloudId, value)
        } else {
          await deleteResult(cloudId, board, ns)
        }
        // bu arada aynı skor tekrar değişmediyse bekleyenlerden çıkar
        modify(prev => {
          if (!prev.pending || prev.pending[key] !== value) return prev
          const pending = { ...prev.pending }
          delete pending[key]
          return { ...prev, pending }
        })
        setReachable(true)
        return true
      } catch (e) {
        if (e instanceof LockedError) {
          // skor kilitli (başka telefon önce onayladı ya da turnuva bitti):
          // bu değişiklik gönderilemez; bekleyenlerden çıkar, sunucudaki doğru hali çek.
          // İlk girilen skor geçerlidir: oyuncuya haber ver.
          const [board] = key.split('-')
          window.dispatchEvent(
            new CustomEvent('bric-notice', {
              detail: `Board ${board}: bu skor başka bir telefondan önce girilmiş; geçerli olan o. Yanlışsa hakeme söyleyin.`,
            }),
          )
          modify(prev => {
            const pending = { ...(prev.pending ?? {}) }
            delete pending[key]
            return { ...prev, pending }
          })
          void resync(cloudId)
          return true
        }
        setReachable(false)
        return false
      }
    },
    [modify, resync],
  )

  /** Bir çiftin isimlerini sunucuya gönderir; başarılıysa bekleyenlerden çıkarır. */
  const sendPair = useCallback(
    async (cloudId: string, key: string, info: PairInfo): Promise<boolean> => {
      try {
        await upsertPair(cloudId, key, info)
        modify(prev => {
          if (!prev.pendingNames || prev.pendingNames[key] !== info) return prev
          const pendingNames = { ...prev.pendingNames }
          delete pendingNames[key]
          return { ...prev, pendingNames }
        })
        setReachable(true)
        return true
      } catch (e) {
        if (e instanceof LockedError) {
          modify(prev => {
            const pendingNames = { ...(prev.pendingNames ?? {}) }
            delete pendingNames[key]
            return { ...prev, pendingNames, finished: true }
          })
          return true
        }
        setReachable(false)
        return false
      }
    },
    [modify],
  )

  /** Bekleyen tüm değişiklikleri sırayla göndermeyi dener. */
  const flush = useCallback(async () => {
    if (flushing.current) return
    const t = ref.current
    if (!t?.cloud) return
    flushing.current = true
    try {
      for (const [key, value] of Object.entries(t.pending ?? {})) {
        if (!(await send(t.cloud.id, key, value))) return // bağlantı yoksa diğerlerini deneme
      }
      for (const [key, info] of Object.entries(t.pendingNames ?? {})) {
        if (!(await sendPair(t.cloud.id, key, info))) return
      }
    } finally {
      flushing.current = false
    }
  }, [send, sendPair])

  // 1) İlk yükleme + 2) canlı dinleme
  useEffect(() => {
    if (!cloudId) return
    let cancelled = false

    fetchResults(cloudId)
      .then(server => {
        if (cancelled) return
        modify(prev => ({ ...prev, results: mergeResults(server, prev.pending ?? {}) }))
        setReachable(true)
        void flush()
      })
      .catch(() => !cancelled && setReachable(false))

    fetchPairs(cloudId)
      .then(server => {
        if (cancelled) return
        modify(prev => ({ ...prev, names: mergeNames(server, prev.pendingNames ?? {}) }))
      })
      .catch(() => {
        // isimler alınamazsa skorlar yine çalışır; bir sonraki açılışta tekrar denenir
      })

    const unsubscribe = subscribeResults(
      cloudId,
      change => modify(prev => ({ ...prev, results: applyRemoteChange(prev.results, prev.pending ?? {}, change) })),
      ok => {
        setConnected(ok)
        if (ok) void flush()
      },
      ({ key, info }) =>
        modify(prev => {
          if (prev.pendingNames && key in prev.pendingNames) return prev // yereldeki gönderilmemiş değişiklik kazanır
          return { ...prev, names: { ...(prev.names ?? {}), [key]: info } }
        }),
    )

    return () => {
      cancelled = true
      unsubscribe()
      setConnected(false)
    }
  }, [cloudId, modify, flush])

  // Turnuva bitince son hali sunucudan bir kez daha çek (canlı yayını kaçıran telefonlar için)
  const finished = Boolean(tournament?.finished)
  useEffect(() => {
    if (!cloudId || !finished) return
    let cancelled = false
    Promise.all([fetchResults(cloudId), fetchPairs(cloudId)])
      .then(([results, names]) => {
        if (!cancelled) modify(prev => ({ ...prev, results, names, pending: {}, pendingNames: {} }))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [cloudId, finished, modify])

  // 3) İnternet geri gelince ve belirli aralıklarla tekrar dene
  useEffect(() => {
    if (!cloudId) return
    const onOnline = () => void flush()
    window.addEventListener('online', onOnline)
    const timer = pendingCount > 0 ? window.setInterval(() => void flush(), 15000) : undefined
    return () => {
      window.removeEventListener('online', onOnline)
      if (timer) window.clearInterval(timer)
    }
  }, [cloudId, pendingCount, flush])

  /** Bu telefonda bir skor kaydet ya da sil (null). */
  const setResult = useCallback(
    (board: number, ns: number, result: BoardResult | null) => {
      const key = resultKey(board, ns)
      modify(prev => {
        const results = { ...prev.results }
        if (result) results[key] = result
        else delete results[key]
        if (!prev.cloud) return { ...prev, results }
        return { ...prev, results, pending: { ...(prev.pending ?? {}), [key]: result } }
      })
      const cloudId = ref.current?.cloud?.id
      if (cloudEnabled && cloudId) void send(cloudId, key, result)
    },
    [modify, send],
  )

  /** Bir çiftin isimlerini/kategorisini kaydet. */
  const setPair = useCallback(
    (key: string, info: PairInfo) => {
      const clean = cleanPair(info)
      modify(prev => {
        const names = { ...(prev.names ?? {}), [key]: clean }
        if (!prev.cloud) return { ...prev, names }
        return { ...prev, names, pendingNames: { ...(prev.pendingNames ?? {}), [key]: clean } }
      })
      const cloudId = ref.current?.cloud?.id
      if (cloudEnabled && cloudId) void sendPair(cloudId, key, clean)
    },
    [modify, sendPair],
  )

  const status: SyncStatus = !cloudId ? 'local' : !reachable ? 'offline' : connected ? 'live' : 'connecting'

  return { status, pendingCount, setResult, setPair }
}

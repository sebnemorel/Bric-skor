// Sunucudaki version.json ile bu sürümü karşılaştırır ve yeni sürüme geçer (UpdateGate.tsx).
import { useCallback, useState } from 'react'

const TIMEOUT_MS = 3000
const TRIED = 'bric-skor:update-tried'

export type Status = 'idle' | 'checking' | 'latest' | 'available' | 'updating' | 'stuck'

async function remoteVersion(): Promise<string | null> {
  if (!navigator.onLine) return null
  const ctl = new AbortController()
  const t = window.setTimeout(() => ctl.abort(), TIMEOUT_MS)
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store', signal: ctl.signal })
    if (!r.ok) return null
    const v = (await r.json()) as { id?: string }
    return typeof v.id === 'string' ? v.id : null
  } catch {
    return null
  } finally {
    window.clearTimeout(t)
  }
}

export function useUpdate() {
  const [status, setStatus] = useState<Status>('idle')
  const [remote, setRemote] = useState<string | null>(null)

  const check = useCallback(async (): Promise<boolean> => {
    setStatus(s => (s === 'available' || s === 'stuck' ? s : 'checking'))
    const v = await remoteVersion()
    if (v && v !== __BUILD_ID__) {
      setRemote(v)
      // az önce bu sürüme geçmeyi denedik ama hâlâ eski sürümdeyiz: döngüye girme
      let tried: string | null = null
      try {
        tried = sessionStorage.getItem(TRIED)
      } catch {
        /* yok */
      }
      setStatus(tried === v ? 'stuck' : 'available')
      return true
    }
    setStatus(v ? 'latest' : 'idle')
    return false
  }, [])

  const update = useCallback(async () => {
    setStatus('updating')
    try {
      if (remote) sessionStorage.setItem(TRIED, remote)
    } catch {
      /* yok */
    }
    try {
      const r = await navigator.serviceWorker?.getRegistration()
      if (r) {
        await r.update().catch(() => {})
        if (r.waiting) {
          // bekleyen yeni sürümü devreye sok (vite-plugin-pwa'nın beklediği mesaj), sonra yenile
          const w = r.waiting
          await new Promise<void>(res => {
            navigator.serviceWorker.addEventListener('controllerchange', () => res(), { once: true })
            w.postMessage({ type: 'SKIP_WAITING' })
            window.setTimeout(res, 5000)
          })
          window.location.reload()
          return
        }
        // yeni sürüm iniyorsa bitmesini kısa bir süre bekle (skipWaiting ile kendiliğinden devreye girer)
        const sw = r.installing
        if (sw) {
          await new Promise<void>(res => {
            const done = () => sw.state === 'activated' || sw.state === 'redundant'
            if (done()) return res()
            sw.addEventListener('statechange', () => done() && res())
            window.setTimeout(res, 8000)
          })
        }
      }
    } catch {
      /* yine de yenile */
    }
    window.location.reload()
  }, [remote])

  return { status, check, update }
}


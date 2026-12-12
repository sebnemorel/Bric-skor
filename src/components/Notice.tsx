// Uygulamanın her yerinden gelen kısa uyarılar (ör. "bu skor başka telefondan önce girilmiş").
import { useEffect, useState } from 'react'

export default function Notice() {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    let timer = 0
    const on = (e: Event) => {
      setText(String((e as CustomEvent).detail ?? ''))
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setText(null), 15000)
    }
    window.addEventListener('bric-notice', on)
    return () => {
      window.removeEventListener('bric-notice', on)
      window.clearTimeout(timer)
    }
  }, [])
  if (!text) return null
  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-50 mx-auto max-w-md p-3">
      <div className="flex items-start gap-3 rounded-2xl bg-amber-100 p-4 text-amber-950 shadow-lg ring-1 ring-amber-300">
        <span className="text-xl">⚠️</span>
        <p className="flex-1 text-sm font-medium">{text}</p>
        <button type="button" onClick={() => setText(null)} className="text-lg font-bold" aria-label="Kapat">
          ×
        </button>
      </div>
    </div>
  )
}

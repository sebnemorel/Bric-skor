// Uygulama içi QR okuyucu: kamerayı açar, turnuva QR'ını okuyunca kodu (ve varsa masa numarasını) verir.
// Chrome/Android'de tarayıcının kendi okuyucusu (BarcodeDetector), yoksa (iPhone) jsQR kullanılır.
import { useEffect, useRef, useState } from 'react'
import { parseJoinCode } from '../cloud/sync'

/** Okunan metinden turnuva kodu: site linki (?kod=ABC234&masa=3) ya da düz kod (ABC234 / ABC234-3). */
export function codeFromScan(text: string): { code: string; table: number | null } | null {
  const t = text.trim()
  try {
    const u = new URL(t)
    const kod = u.searchParams.get('kod')
    if (!kod) return null
    const masa = u.searchParams.get('masa')
    return parseJoinCode(masa ? `${kod}-${masa}` : kod)
  } catch {
    return parseJoinCode(t)
  }
}

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }

export default function QrScanner({ onCode, onClose }: {
  onCode: (code: string, table: number | null) => void
  onClose: () => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [wrong, setWrong] = useState(false)
  // her çizimde yeni fonksiyon gelse de kamera yeniden başlamasın
  const onCodeRef = useRef(onCode)
  useEffect(() => {
    onCodeRef.current = onCode
  })

  useEffect(() => {
    let stream: MediaStream | null = null
    let stopped = false
    let timer = 0
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Bu tarayıcı kameraya erişemiyor. Kodu elle yazın ya da telefonun kamerasıyla QR\'ı okutun.')
        return
      }
      setError(null)
      setBlocked(false)
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      } catch (e) {
        const name = (e as Error).name
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setBlocked(true)
          setError('Kamera izni verilmedi.')
        } else {
          setError('Kamera açılamadı (başka bir uygulama kullanıyor olabilir). Tekrar deneyin ya da kodu elle yazın.')
        }
        return
      }
      if (stopped) return stream.getTracks().forEach(t => t.stop())
      const v = video.current!
      v.srcObject = stream
      await v.play().catch(() => {})

      const Native = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector
      const native = Native ? new Native({ formats: ['qr_code'] }) : null
      const jsQR = native ? null : (await import('jsqr')).default

      const tick = async () => {
        if (stopped) return
        if (v.readyState >= 2 && v.videoWidth > 0) {
          let text: string | null = null
          try {
            if (native) {
              text = (await native.detect(v))[0]?.rawValue ?? null
            } else if (jsQR && ctx) {
              const w = 480
              const h = Math.round((v.videoHeight / v.videoWidth) * w)
              canvas.width = w
              canvas.height = h
              ctx.drawImage(v, 0, 0, w, h)
              text = jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data ?? null
            }
          } catch {
            text = null
          }
          if (text) {
            const hit = codeFromScan(text)
            if (hit) {
              stopped = true
              onCodeRef.current(hit.code, hit.table)
              return
            }
            setWrong(true)
          }
        }
        timer = window.setTimeout(() => void tick(), 200)
      }
      void tick()
    }
    void start()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach(t => t.stop())
    }
  }, [attempt])

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between p-4">
        <div className="text-lg font-semibold">Turnuva QR'ını okutun</div>
        <button type="button" onClick={onClose} className="h-10 rounded-full bg-white/15 px-4 font-semibold">
          Kapat
        </button>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted className="h-full w-full object-cover" />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-64 w-64 rounded-3xl border-4 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
        </div>
      </div>
      <div className="space-y-2 p-4 text-center text-sm">
        {error ? (
          <div className="space-y-3 rounded-xl bg-white p-4 text-left text-slate-900">
            <p className="font-semibold text-red-700">{error}</p>
            {blocked && (
              <div className="space-y-2 text-sm">
                <p>Kamerayı açmak için:</p>
                <p>
                  <b>Android (Chrome):</b> adres çubuğundaki <b>kilit / ayar simgesi</b> → <b>İzinler</b> → <b>Kamera</b> → <b>İzin ver</b>.
                </p>
                <p>
                  <b>iPhone (Safari):</b> adres çubuğundaki <b>aA</b> → <b>Web Sitesi Ayarları</b> → <b>Kamera</b> → <b>İzin Ver</b>.
                </p>
                <p className="text-slate-500">Sonra aşağıdaki düğmeye basın.</p>
              </div>
            )}
            <button type="button" onClick={() => setAttempt(a => a + 1)} className="h-12 w-full rounded-xl bg-emerald-700 font-semibold text-white">
              🔄 Tekrar dene
            </button>
            <button type="button" onClick={onClose} className="h-10 w-full rounded-xl bg-slate-100 font-medium">
              Kodu elle yazacağım
            </button>
          </div>
        ) : wrong ? (
          <p className="rounded-xl bg-amber-500/90 p-3 text-slate-900">Bu QR bir turnuva QR'ı değil. Hakemin verdiği QR'ı okutun.</p>
        ) : (
          <p className="opacity-80">QR'ı kare içine getirin; okununca kendiliğinden devam eder.</p>
        )}
      </div>
    </div>
  )
}

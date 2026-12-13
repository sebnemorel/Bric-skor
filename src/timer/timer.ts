// Tur süresi: hakemin ayarladığı geri sayım. Sunucuda saklanır, herkes canlı görür.

export interface Break {
  /** bu turdan sonra */
  after: number
  minutes: number
}

export type Phase = 'round' | 'break'

export interface TimerState {
  /** oynanan tur; aradaysa aradan önceki tur */
  round: number
  phase: Phase
  /** önceden planlanan aralar */
  breaks: Break[]
  /** son tur (bilinmiyorsa null: otomatik geçiş yok) */
  lastRound: number | null
  roundMinutes: number
  /** çalışıyorsa bitiş anı (ms, sunucu saatine göre düzeltilmiş) */
  endsAt: number | null
  /** durdurulmuşsa kalan saniye */
  remainingSec: number | null
}

/** Sunucuya gönderilecek ayar: süre şimdi başlar (running) ya da durur. */
export interface TimerCommand {
  round: number
  phase: Phase
  breaks: Break[]
  lastRound: number | null
  minutes: number
  running: boolean
  seconds: number
}

export const isRunning = (t: TimerState) => t.endsAt !== null

/** Kalan saniye (bittiyse 0 ya da eksi). */
export function remainingSec(t: TimerState, now: number): number {
  if (t.endsAt !== null) return Math.ceil((t.endsAt - now) / 1000)
  return t.remainingSec ?? t.roundMinutes * 60
}

/** 754 → "12:34", 3725 → "1:02:05", bitti → "0:00" */
export function formatClock(sec: number): string {
  const s = Math.max(0, sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`
}

/** Renk: yeşil, son 2 dakika sarı, bitti kırmızı. */
export function urgency(sec: number): 'ok' | 'warn' | 'over' {
  if (sec <= 0) return 'over'
  if (sec <= 120) return 'warn'
  return 'ok'
}

/**
 * Şu anki durum: süre bitince sonraki tur (varsa önce planlı ara) kendiliğinden başlar.
 * Son turun süresi bitince orada kalır (kalan süre eksiye düşer: "Süre doldu").
 */
export function current(t: TimerState, now: number): TimerState {
  if (t.endsAt === null || t.lastRound === null) return t
  let c = t
  for (let i = 0; i < 200 && c.endsAt !== null && now >= c.endsAt; i++) {
    const end: number = c.endsAt
    if (c.phase === 'round') {
      if (c.round >= c.lastRound!) break
      const b = c.breaks.find(x => x.after === c.round)
      c = b
        ? { ...c, phase: 'break', endsAt: end + b.minutes * 60_000 }
        : { ...c, round: c.round + 1, endsAt: end + c.roundMinutes * 60_000 }
    } else {
      c = { ...c, phase: 'round', round: c.round + 1, endsAt: end + c.roundMinutes * 60_000 }
    }
  }
  return c
}

/** Sıradaki değişimin anı (yoksa null) — ekranın ne zaman yenileneceği. */
export function nextChange(t: TimerState, now: number): number | null {
  const c = current(t, now)
  if (c.endsAt === null || (c.phase === 'round' && c.round >= (c.lastRound ?? 0))) return null
  return c.endsAt
}

/** Kaç tur kaldı (oynanan dahil değil). */
export const roundsLeft = (t: TimerState, total: number) => Math.max(0, total - t.round)

const base = (t: TimerState) => ({ round: t.round, phase: t.phase, breaks: t.breaks, lastRound: t.lastRound, minutes: t.roundMinutes })

export const startRound = (round: number, minutes: number, breaks: Break[] = [], lastRound: number | null = null): TimerCommand => ({
  round,
  phase: 'round',
  breaks,
  lastRound,
  minutes,
  running: true,
  seconds: minutes * 60,
})

/** Hakem şimdi ara verir: oynanan tur biter, ara bitince sonraki tur başlar. */
export const startBreak = (t: TimerState, now: number, minutes: number): TimerCommand => ({
  ...base(current(t, now)),
  phase: 'break',
  running: true,
  seconds: minutes * 60,
})

export const pause = (t0: TimerState, now: number): TimerCommand => {
  const t = current(t0, now)
  return { ...base(t), running: false, seconds: Math.max(0, remainingSec(t, now)) }
}

export const resume = (t0: TimerState, now: number): TimerCommand => {
  const t = current(t0, now)
  return { ...base(t), running: true, seconds: Math.max(0, remainingSec(t, now)) }
}

/** Süreye dakika ekle/çıkar (çalışma durumu değişmez). */
export const addMinutes = (t0: TimerState, now: number, minutes: number): TimerCommand => {
  const t = current(t0, now)
  return { ...base(t), running: isRunning(t), seconds: Math.max(0, remainingSec(t, now) + minutes * 60) }
}

/** Planlı araları değiştir; saat olduğu gibi devam eder. */
export const setBreaks = (t0: TimerState, now: number, breaks: Break[]): TimerCommand => {
  const t = current(t0, now)
  return { ...base(t), breaks, running: isRunning(t), seconds: Math.max(0, remainingSec(t, now)) }
}

/** Komutun hemen ekrana yansıyan hali (sunucu onayı gelmeden). */
export const fromCommand = (c: TimerCommand, now: number): TimerState => ({
  round: c.round,
  phase: c.phase,
  breaks: c.breaks,
  lastRound: c.lastRound,
  roundMinutes: c.minutes,
  endsAt: c.running ? now + c.seconds * 1000 : null,
  remainingSec: c.running ? null : c.seconds,
})

/** Sunucu satırından (realtime ya da get_timer) duruma çevirir; offset = sunucu saati - telefon saati. */
export interface TimerRow {
  round: number
  roundMinutes: number
  endsAt: string | null
  remainingSec: number | null
  phase?: string | null
  breaks?: unknown
  lastRound?: number | null
}

const cleanBreaks = (x: unknown): Break[] =>
  Array.isArray(x)
    ? x
        .filter((b): b is Break => b && Number.isInteger(b.after) && Number.isFinite(b.minutes) && b.minutes > 0)
        .map(b => ({ after: b.after, minutes: b.minutes }))
    : []

export function fromServer(row: TimerRow, offsetMs: number): TimerState {
  return {
    round: row.round,
    phase: row.phase === 'break' ? 'break' : 'round',
    breaks: cleanBreaks(row.breaks),
    lastRound: row.lastRound ?? null,
    roundMinutes: row.roundMinutes,
    endsAt: row.endsAt ? Date.parse(row.endsAt) - offsetMs : null,
    remainingSec: row.remainingSec,
  }
}

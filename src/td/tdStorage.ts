// Hakem bilgisayarında kurulan turnuva (bu bilgisayar o turnuvanın hakemidir).
import type { ByeInfo, CustomMovementData, MovementKind } from '../tournament/movement'

export interface TdTournament {
  id: string
  code: string
  adminSecret: string
  name: string
  date: string
  pairCount: number
  boardsPerRound: number
  movement: MovementKind
  movementData?: CustomMovementData
  bye?: ByeInfo
  /** Magic Contest dosyasından açıldıysa: dosya adı ve bölüm (köprü programı skorları bu bölüme yazar) */
  mc?: { file: string; section: number; letter: string }
  createdAt: number
  finished?: boolean
  /** başka cihazdan açılınca üretilen hakem kodu (üçüncü bir cihaz bu kodla açabilir) */
  hakemCode?: string
}

/** Turnuva kurulduktan sonra hakemin skor düzeltebildiği süre (sunucuda da aynı: SQL 19). */
export const FIX_DAYS = 7

const KEY = 'bric-skor:td'

/** Masa QR'ının bağlantısı: okutan telefon bu turnuvaya ve bu masaya bağlanır. */
/** Tek QR: herkes okutur, kendini seçer. */
export function tournamentLink(code: string, origin = window.location.origin) {
  return `${origin}/?kod=${code}`
}


export function loadTd(): TdTournament | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as TdTournament) : null
  } catch {
    return null
  }
}

export function saveTd(t: TdTournament | null) {
  try {
    if (t) localStorage.setItem(KEY, JSON.stringify(t))
    else localStorage.removeItem(KEY)
  } catch {
    // depolama kapalıysa önemli değil
  }
}

/** Büyük ekran penceresini açar (projeksiyona sürüklenir). */
export function openBigScreen(mode: 'imp' | 'mp') {
  const url = `${window.location.origin}/hakem?ekran=1&puan=${mode}`
  const w = window.open(url, 'bric-buyuk-ekran', 'popup,width=1280,height=800')
  if (!w) window.location.href = url // açılır pencere engellendiyse aynı sekmede aç
  else w.focus()
}

/** Bu turnuvada eksik çift kavramı var mı (tek sayıda çift, hazır hareket)? */
export function hasBye(t: TdTournament) {
  return t.pairCount % 2 === 1 && (t.movement === 'mitchell' || t.movement === 'howell') && t.pairCount > 4
}

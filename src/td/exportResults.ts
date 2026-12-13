// Sonuçları tarihli dosya olarak kaydetme: dosya adı ve Excel sayfalarının satırları.
import { isHowell, movementOf, sharedNumbers } from '../tournament/movement'
import { officialStandings, sourceText } from '../tournament/standingsFor'
import type { McBoardPage } from '../mc/mcPages'
import { CATEGORIES, nameSide, pairCategories, pairKey, pairLabel, type PairNames, type Side } from '../tournament/pairs'
import { isArtificial, type Results } from '../tournament/results'
import { rankSubset, type ScoringMode, type Standing } from '../tournament/standings'
import { contractText, SEAT_TR, tricksText } from './prints'
import type { TdTournament } from './tdStorage'

/** "10.12.2026" → "2026-12-10"; tanınmazsa bugünün tarihi. */
export function isoDate(trDate: string, now = new Date()): string {
  const m = trDate.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  const y = now.getFullYear()
  return `${y}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/** "2026-12-10_Sea_Life_sonuclar" (uzantısız). Windows'ta yasak karakterler atılır. */
export function resultFileName(t: { name: string; date: string }, what = 'sonuclar'): string {
  const name =
    t.name
      .replace(/[\\/:*?"<>|]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'turnuva'
  return `${isoDate(t.date)}_${name}_${what}`
}

type Cell = string | number | null
export interface SheetRows {
  sheet: string
  rows: Cell[][]
  /** başlık satırlarının sıraları (kalın yazılır) */
  bold: number[]
  widths: number[]
}

const KIND: Record<string, string> = { mitchell: 'Mitchell', 'skip-mitchell': 'Mitchell', howell: 'Howell', stationary: 'Sabit masalar', custom: 'Özel hareket' }

/** Excel'e yazılacak iki sayfa: sıralamalar ve board sonuçları. */
export function resultSheets(t: TdTournament, results: Results, names: PairNames, mode: ScoringMode, mc: McBoardPage[] = []): SheetRows[] {
  const m = movementOf(t)
  const howell = sharedNumbers(m) // numaralar tekil: isimler 'NS-n' altında
  const one = isHowell(m) // tek sıralama
  const st = officialStandings(m, results, mode, mc)

  // --- Sıralama ---
  const rows: Cell[][] = []
  const bold: number[] = []
  rows.push([`${t.name} — Sonuçlar`])
  bold.push(0)
  rows.push([`${t.date} · ${t.pairCount} çift · ${KIND[m.type] ?? ''} · ${mode === 'imp' ? 'IMP (Butler)' : 'Yüzde (matchpoint)'}`])
  if (st.source.kind === 'mc') rows.push([`Puanlar: ${sourceText(st.source)}`])
  rows.push([])
  const group = (title: string, side: Side, list: Standing[]) => {
    rows.push([title])
    bold.push(rows.length - 1)
    rows.push(['Sıra', 'Çift', '1. oyuncu', '2. oyuncu', 'Lisans 1', 'Lisans 2', mode === 'imp' ? 'IMP' : 'Yüzde', mode === 'imp' ? 'Board' : 'Puan', mode === 'imp' ? '' : 'Top'])
    bold.push(rows.length - 1)
    for (const s of list) {
      const p = names[pairKey(nameSide(howell, side), s.pair)]
      const scored = s.boards > 0
      rows.push([
        scored ? s.place : '–',
        pairLabel(howell, side, s.pair),
        p?.player1 ?? '',
        p?.player2 ?? '',
        p?.mp1 ?? '',
        p?.mp2 ?? '',
        !scored ? null : mode === 'imp' ? s.imps : Math.round(s.percent * 100) / 100,
        mode === 'imp' ? s.boards : s.mp,
        mode === 'imp' ? null : s.top,
      ])
    }
    rows.push([])
  }
  const groups: [string, Side, Standing[]][] = one
    ? [['Genel sıralama', 'NS', st.ns]]
    : [
        ['Kuzey-Güney', 'NS', st.ns],
        ['Doğu-Batı', 'EW', st.ew],
      ]
  for (const [title, side, list] of groups) group(title, side, list)
  for (const [title, side, list] of groups) {
    for (const c of CATEGORIES) {
      const has = (p: number) => pairCategories(names, nameSide(howell, side), p).includes(c)
      if (!list.some(s => has(s.pair))) continue
      group(`${c}${one ? '' : ` · ${title}`}`, side, rankSubset(list, has, mode))
    }
  }

  // --- Board sonuçları ---
  const brows: Cell[][] = [['Board', 'K-G', 'D-B', 'Kontrat', 'Oyuncu', 'Löve', 'K-G skor', 'D-B skor', mode === 'imp' ? 'IMP K-G' : 'Puan K-G', mode === 'imp' ? 'IMP D-B' : 'Puan D-B']]
  const boards = [...st.boards.keys()].sort((a, b) => a - b)
  for (const b of boards) {
    for (const r of st.boards.get(b) ?? []) {
      brows.push([
        b,
        r.ns,
        r.ew,
        contractText(r),
        r.declarer && !r.passed ? SEAT_TR[r.declarer] : '',
        tricksText(r),
        isArtificial(r) || r.nsScore <= 0 ? null : r.nsScore,
        isArtificial(r) || r.nsScore >= 0 ? null : -r.nsScore,
        r.top === 0 ? null : mode === 'imp' ? r.nsIMP : r.nsMP,
        r.top === 0 ? null : mode === 'imp' ? r.ewIMP : r.ewMP,
      ])
    }
  }

  return [
    { sheet: 'Sıralama', rows, bold, widths: [6, 8, 24, 24, 10, 10, 9, 8, 6] },
    { sheet: 'Board sonuçları', rows: brows, bold: [0], widths: [7, 6, 6, 9, 8, 6, 9, 9, 10, 10] },
  ]
}

/**
 * Magic Contest'in metin listesi gibi düz yazı sonuç listesi (.txt):
 * sıra, yüzde (virgüllü) ya da IMP, çift ve isimler hizalı; beşerli gruplar.
 */
export function resultText(t: TdTournament, results: Results, names: PairNames, mode: ScoringMode, mc: McBoardPage[] = []): string {
  const m = movementOf(t)
  const howell = sharedNumbers(m) // numaralar tekil: isimler 'NS-n' altında
  const one = isHowell(m) // tek sıralama
  const st = officialStandings(m, results, mode, mc)
  const fmt = (s: Standing) =>
    s.boards === 0 ? '' : mode === 'imp' ? (s.imps > 0 ? `+${s.imps}` : String(s.imps)) : s.percent.toFixed(1).replace('.', ',')
  const lines: string[] = []
  lines.push(t.name, `${t.date} · ${t.pairCount} çift · ${KIND[m.type] ?? ''} · ${mode === 'imp' ? 'IMP' : 'MP'}`)
  if (st.source.kind === 'mc') lines.push(`Puanlar: ${sourceText(st.source)}`)
  lines.push('')
  const block = (title: string, side: Side, list: Standing[]) => {
    lines.push(title, '-'.repeat(title.length))
    list.forEach((s, i) => {
      if (i > 0 && i % 5 === 0) lines.push('')
      const p = names[pairKey(nameSide(howell, side), s.pair)]
      const who = p ? [p.player1, p.player2].filter(Boolean).join(' - ') : ''
      const place = s.boards > 0 ? String(s.place) : '-'
      lines.push(`${place.padStart(4)}  ${fmt(s).padStart(6)}  ${pairLabel(howell, side, s.pair).padEnd(8)}  ${who}`)
    })
    lines.push('')
  }
  if (one) block('Genel sıralama', 'NS', st.ns)
  else {
    block('Kuzey-Güney (N-S)', 'NS', st.ns)
    block('Doğu-Batı (E-W)', 'EW', st.ew)
  }
  return lines.join('\r\n')
}

export function downloadText(t: TdTournament, results: Results, names: PairNames, mode: ScoringMode, mc: McBoardPage[] = []) {
  // BOM: Not Defteri Türkçe karakterleri doğru göstersin
  const blob = new Blob(['\uFEFF' + resultText(t, results, names, mode, mc)], { type: 'text/plain;charset=utf-8' })
  saveBlob(blob, `${resultFileName(t)}.txt`)
}

/** Excel dosyasını oluşturup indirir. Kütüphane sadece gerektiğinde yüklenir. */
export async function downloadExcel(t: TdTournament, results: Results, names: PairNames, mode: ScoringMode, mc: McBoardPage[] = []) {
  const { default: writeXlsxFile } = await import('write-excel-file/universal-single-thread')
  const sheets = resultSheets(t, results, names, mode, mc).map(s => ({
    sheet: s.sheet,
    columns: s.widths.map(width => ({ width })),
    data: s.rows.map((row, i) =>
      row.map(v => (v === null || v === '' ? null : { value: v, ...(s.bold.includes(i) ? { fontWeight: 'bold' as const } : {}) })),
    ),
  }))
  const blob = await writeXlsxFile(sheets).toBlob()
  saveBlob(blob, `${resultFileName(t)}.xlsx`)
}

export function saveBlob(blob: Blob, fileName: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

/**
 * Yazdır penceresini açar; "PDF olarak kaydet" seçilince dosya adı tarihli gelsin diye
 * sayfa başlığı geçici olarak dosya adı yapılır (Chrome ve Edge önerilen adı buradan alır).
 */
export function printAsPdf(t: { name: string; date: string }, what: string) {
  const old = document.title
  document.title = resultFileName(t, what)
  const restore = () => {
    document.title = old
    window.removeEventListener('afterprint', restore)
  }
  window.addEventListener('afterprint', restore)
  window.print()
  setTimeout(restore, 60_000)
}

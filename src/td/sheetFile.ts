// Hakemin yüklediği tablo dosyasını satır/sütun olarak okur.
// .xlsx / .xlsm: read-excel-file. Web'den indirilen ".xls" dosyaları çoğu zaman aslında HTML tablosudur;
// onlar ve .csv/.txt de okunur. Gerçek eski .xls (Excel 97-2003) için anlaşılır bir mesaj verilir.

export type Cell = string | number | boolean | Date | null

const startsWith = (b: Uint8Array, sig: number[]) => sig.every((x, i) => b[i] === x)
const ZIP = [0x50, 0x4b] // .xlsx, .xlsm
const OLE = [0xd0, 0xcf, 0x11, 0xe0] // eski .xls

/** Metni çözer: UTF-8 bozuksa Türkçe Windows kodlamasıyla dener. */
export function decodeText(b: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b)
  } catch {
    return new TextDecoder('windows-1254').decode(b)
  }
}

const num = (s: string): Cell => {
  const t = s.trim()
  if (t === '') return null
  return /^-?\d+([.,]\d+)?$/.test(t) && !/^0\d/.test(t) ? Number(t.replace(',', '.')) : t
}

/** HTML içindeki tabloları sayfa gibi döner. */
export function htmlTables(html: string): Cell[][][] {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return [...doc.querySelectorAll('table')].map(t =>
    [...t.querySelectorAll('tr')].map(tr => [...tr.querySelectorAll('th,td')].map(td => num(td.textContent ?? ''))),
  )
}

/** CSV / sekmeli metin: ayıracı (; , sekme) ilk satırdan tahmin eder. */
export function csvRows(text: string): Cell[][] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim() !== '')
  if (lines.length === 0) return []
  const first = lines[0]
  const sep = ['\t', ';', ','].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a))
  return lines.map(line => {
    const out: string[] = []
    let cur = ''
    let q = false
    for (let i = 0; i < line.length; i++) {
      const c = line[i]
      if (q) {
        if (c === '"' && line[i + 1] === '"') {
          cur += '"'
          i++
        } else if (c === '"') q = false
        else cur += c
      } else if (c === '"') q = true
      else if (c === sep) {
        out.push(cur)
        cur = ''
      } else cur += c
    }
    out.push(cur)
    return out.map(num)
  })
}

/** Dosyanın sayfalarını döner (her sayfa satır listesi). */
export async function readSheets(file: File): Promise<Cell[][][]> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes.length === 0) throw new Error('Dosya boş.')
  if (startsWith(bytes, ZIP)) {
    const { default: readXlsxFile } = await import('read-excel-file/universal-single-thread')
    try {
      const sheets = await readXlsxFile(file)
      return sheets.map(s => s.data as Cell[][])
    } catch {
      throw new Error('Excel dosyası okunamadı. Dosya bozuk ya da şifreli olabilir; Excel\'de açıp "Farklı Kaydet → Excel Çalışma Kitabı (.xlsx)" ile kaydedip tekrar deneyin.')
    }
  }
  if (startsWith(bytes, OLE)) {
    throw new Error(
      'Bu dosya eski Excel biçiminde (.xls). Excel\'de açıp "Farklı Kaydet → Excel Çalışma Kitabı (.xlsx)" ile kaydedin, sonra o dosyayı yükleyin.',
    )
  }
  const text = decodeText(bytes)
  if (/<table/i.test(text)) {
    const tables = htmlTables(text)
    if (tables.length) return tables
  }
  if (/^\s*</.test(text)) throw new Error('Dosyada tablo bulunamadı. Excel\'de açıp .xlsx olarak kaydedip tekrar deneyin.')
  return [csvRows(text)]
}

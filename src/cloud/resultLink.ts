// Paylaşılabilir sonuç linki: /?sonuc=<turnuva id>. Arşiv zaten herkese açık; id orada da görünür.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const resultLink = (id: string, origin = window.location.origin) => `${origin}/?sonuc=${id}`

export function readResultLink(search = window.location.search): string | null {
  const id = new URLSearchParams(search).get('sonuc')
  return id && UUID.test(id) ? id.toLowerCase() : null
}

/** Türkçe harfleri sadeleştirip küçük harfe çevirir (arama için). */
export function fold(s: string): string {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** Arşivde arama: bütün kelimeler adda ya da tarihte geçmeli. */
export function matchesSearch(entry: { name: string; date: string }, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const hay = fold(`${entry.name} ${entry.date}`)
  return words.every(w => hay.includes(w))
}

/** Linki paylaşır: telefonda paylaş menüsü, yoksa panoya kopyalar. true: kopyalandı */
export async function shareLink(title: string, url: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
      await navigator.share({ title, text: `${title} sonuçları`, url })
      return 'shared'
    }
  } catch {
    // kullanıcı vazgeçti ya da paylaşım yok: kopyalamaya geç
  }
  try {
    await navigator.clipboard.writeText(`${title} sonuçları: ${url}`)
    return 'copied'
  } catch {
    return 'failed'
  }
}

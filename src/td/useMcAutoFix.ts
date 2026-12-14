// Magic Contest'li turnuvada MC resmîdir: MC'de değişen (ya da elle girilen) skoru hakem panelinin açık olduğu
// bilgisayar uygulamaya da yazar. Telefonlar, board detayları ve sonuç linki böylece MC'ninkini gösterir.
// - MC'de silinen skor uygulamadan silinmez (sadece "farklı" listesinde görünür).
// - Hakem kararı (yapay/bölünmüş skor) olan sonuçlara dokunulmaz.
// - Hakem uygulamada MC sayfasından SONRA düzelttiyse o skor korunur; MC sayfayı yeniden yazınca MC'ninki gelir.
import { useEffect, useRef, useState } from 'react'
import { adminWriteResult, MC_DEVICE } from '../cloud/api'
import { mcDifferences, mcRowToResult, type McBoardPage } from '../mc/mcPages'
import type { Movement } from '../tournament/movement'
import { formatResult, isArtificial, resultKey, type BoardResult, type Results } from '../tournament/results'

export interface McFix {
  board: number
  ns: number
  ew: number
  from: string
  to: string
  /** MC sayfasının saati (HH:MM) */
  at: string
}

const KEY = (id: string) => `bric-skor:mcfix:${id}`

function loadLog(id: string): McFix[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(id)) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/** MC'nin "Created" alanı (bilgisayarın yerel saati) → ms; okunamazsa sunucuya geliş zamanı. */
export function pageTime(p: McBoardPage): number {
  const k = p.created.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/)
  if (k) return new Date(+k[1], +k[2] - 1, +k[3], +k[4], +k[5], +(k[6] ?? 0)).getTime()
  return p.receivedAt ? Date.parse(p.receivedAt) : 0
}

/** Bu sonuçlar için MC'den otomatik yazılacak skorlar. */
export function mcFixes(m: Movement, results: Results, pages: McBoardPage[]) {
  const out: { page: McBoardPage; r: BoardResult; from: BoardResult | undefined }[] = []
  const valid = pages.filter(p => p.board >= 1 && p.board <= m.totalBoards)
  const diffs = mcDifferences(valid, (b, ns) => {
    const r = results[resultKey(b, ns)]
    return r && (isArtificial(r) || r.adj) ? undefined : (r?.nsScore ?? null)
  })
  for (const d of diffs) {
    const page = valid.find(p => p.board === d.board)!
    const from = results[resultKey(d.board, d.ns)]
    // hakem uygulamada MC sayfasından sonra düzeltti: şimdilik onunki kalsın
    if (from && from.enteredAt > pageTime(page)) continue
    const r = mcRowToResult(m, d.board, d.mc)
    // ilk atak MC sayfasında yok: masada girilmiş olanı koru
    if (r) out.push({ page, r: { ...r, confirmed: true, ...(from?.lead ? { lead: from.lead } : {}) }, from })
  }
  return out
}

export function useMcAutoFix(
  td: { id: string; adminSecret: string },
  m: Movement,
  results: Results,
  setResults: (fn: (prev: Results) => Results) => void,
  pages: McBoardPage[],
  enabled: boolean,
): McFix[] {
  const [log, setLog] = useState<McFix[]>(() => loadLog(td.id))
  const tried = useRef(new Set<string>())
  useEffect(() => {
    if (!enabled || pages.length === 0) return
    for (const { page, r, from } of mcFixes(m, results, pages)) {
      const sig = `${r.board}|${r.ns}|${r.nsScore}|${formatResult(r)}|${page.created}`
      if (tried.current.has(sig)) continue
      tried.current.add(sig)
      adminWriteResult(td.id, td.adminSecret, r.board, r.ns, r, MC_DEVICE)
        .then(ok => {
          if (!ok) return
          setResults(prev => ({ ...prev, [resultKey(r.board, r.ns)]: r }))
          const fix: McFix = {
            board: r.board,
            ns: r.ns,
            ew: r.ew,
            from: from ? `${formatResult(from)} (${from.nsScore > 0 ? '+' : ''}${from.nsScore})` : 'skor yoktu',
            to: `${formatResult(r)} (${r.nsScore > 0 ? '+' : ''}${r.nsScore})`,
            at: page.created.match(/(\d{1,2}:\d{2})/)?.[1] ?? '',
          }
          setLog(prev => {
            const next = [fix, ...prev].slice(0, 50)
            try {
              localStorage.setItem(KEY(td.id), JSON.stringify(next))
            } catch {
              /* depolama yoksa sadece bu oturumda görünür */
            }
            return next
          })
        })
        .catch(() => tried.current.delete(sig))
    }
  }, [enabled, pages, results, m, td.id, td.adminSecret, setResults])
  return log
}

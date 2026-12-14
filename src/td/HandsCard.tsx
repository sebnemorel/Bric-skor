// Hakem paneli: dağıtım dosyası (.dlm) yükleme. Eller oyunculara ancak bir boardu bütün masalar bitirince açılır.
import { useState } from 'react'
import { tdPutHands } from '../cloud/api'
import { useHands } from '../cloud/useHands'
import HandDiagram from '../components/HandDiagram'
import DDAnalysis from '../components/DDAnalysis'
import { parseDlm } from '../hands/deal'
import type { Movement } from '../tournament/movement'
import { boardSlots } from '../tournament/results'

function readText(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = () => rej(new Error('Dosya okunamadı.'))
    r.readAsText(file, 'windows-1254')
  })
}

export default function HandsCard({ td, m, resultsCount }: { td: { id: string; adminSecret: string }; m: Movement; resultsCount: number }) {
  const [tick, setTick] = useState(0)
  const hands = useHands(td.id, resultsCount + tick * 100000, td.adminSecret)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [open, setOpen] = useState(false)
  const [peek, setPeek] = useState<number | null>(null)

  const upload = async (file: File) => {
    setBusy(true)
    setMsg(null)
    try {
      const deals = parseDlm(await readText(file))
      const inTournament = deals.filter(d => d.board <= m.totalBoards)
      if (inTournament.length === 0) throw new Error(`Dosyadaki boardlar (${deals[0]?.board}–${deals.at(-1)?.board}) bu turnuvanın boardlarıyla (1–${m.totalBoards}) uyuşmuyor.`)
      const payload = inTournament.map(d => ({ ...d, expected: boardSlots(m, d.board).filter(s => s.a.ew !== null).length }))
      if (hands.size > 0 && !window.confirm(`Yüklü ${hands.size} el silinip bu dosyadakiler yüklensin mi?`)) return
      const n = await tdPutHands(td.id, td.adminSecret, payload)
      const missing = m.totalBoards - inTournament.length
      setMsg({ ok: true, text: `✓ ${n} boardun eli yüklendi.${missing > 0 ? ` ${missing} boardun eli dosyada yok.` : ''}` })
      setTick(t => t + 1)
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
      <button type="button" onClick={() => setOpen(o => !o)} className="flex w-full items-center justify-between text-left">
        <div>
          <h2 className="text-lg font-bold">🃏 Eller</h2>
          <p className="text-sm text-slate-500">{hands.size > 0 ? `${hands.size} boardun eli yüklü` : 'Dağıtım dosyası yüklenmedi'}</p>
        </div>
        <span className="text-slate-400">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <>
          <p className="text-sm text-slate-600">
            Duplimate dağıtım dosyasını (<b>.dlm</b>) yükleyin. Oyuncular bir boardun elini ancak o boardu <b>bütün masalar</b>{' '}
            bitirince görür; turnuva bitince hepsi açılır. Siz her zaman görürsünüz.
          </p>
          <label className={`flex h-12 cursor-pointer items-center justify-center rounded-xl bg-emerald-700 font-semibold text-white ${busy ? 'opacity-50' : ''}`}>
            {busy ? 'Yükleniyor…' : hands.size > 0 ? 'Başka dosya yükle (.dlm)' : 'Dağıtım dosyası yükle (.dlm)'}
            <input
              type="file"
              accept=".dlm,text/plain"
              className="hidden"
              disabled={busy}
              onChange={e => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void upload(f)
              }}
            />
          </label>
          {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{msg.text}</p>}
          {hands.size > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1">
                {[...hands.keys()].map(b => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setPeek(peek === b ? null : b)}
                    className={`h-9 min-w-9 rounded-lg px-2 text-sm font-semibold ${peek === b ? 'bg-emerald-700 text-white' : 'bg-slate-100'}`}
                  >
                    {b}
                  </button>
                ))}
              </div>
              {peek !== null && hands.get(peek) && (
                <>
                  <HandDiagram board={peek} deal={hands.get(peek)!} />
                  <DDAnalysis board={peek} deal={hands.get(peek)!} />
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}

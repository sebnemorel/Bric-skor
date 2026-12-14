// "Masam" modu ekranları: masa seçici ve tek masanın ekranı.

import { useState } from 'react'
import { sharedNumbers, type Movement } from '../tournament/movement'
import { nameSide, pairKey, pairNames, type PairInfo, type Side } from '../tournament/pairs'

/** İsim henüz gelmediyse girilen lisans numaraları: "Lisans 70598, 70599 · isim bekleniyor" */
const waitingText = (p?: PairInfo) => {
  const nos = [p?.mp1, p?.mp2].filter(Boolean)
  return nos.length ? `Lisans ${nos.join(', ')} · isim bekleniyor` : ''
}
import { currentRound, roundDone, seat, transition } from '../tournament/myTable'
import { formatWithLead, isArtificial, resultKey, tableProgress } from '../tournament/results'
import type { Tournament } from '../tournament/storage'
import { ablative, dative } from '../tr'
import { Card, RoundButton } from './ui'
import TdCallButton from './TdCallButton'
import { RemainingBoards } from './RoundSummary'

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`)
const range = (b: number[]) => (b.length === 1 ? `${b[0]}` : `${b[0]}–${b[b.length - 1]}`)

// ---------------- Masa seçici ----------------

export function TablePicker({ tournament, m, onPick, onAll }: {
  tournament: Tournament
  m: Movement
  onPick: (table: number) => void
  /** verilmezse "Tüm masaları gör" çıkmaz (masa telefonu) */
  onAll?: () => void
}) {
  return (
    <div className="space-y-4">
      <Card className="text-center">
        <div className="text-sm text-slate-500">{tournament.name}</div>
        <div className="text-2xl font-bold">Hangi masadasın?</div>
        <p className="mt-1 text-sm text-slate-500">
          Bu telefon masada kalır; ekranda sadece bu masanın boardları ve rakipleri görünür.
        </p>
      </Card>

      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: m.tables }, (_, i) => i + 1).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => onPick(t)}
            className="flex h-20 flex-col items-center justify-center rounded-2xl bg-white shadow-sm active:bg-emerald-50"
          >
            <span className="text-xs text-slate-500">Masa</span>
            <span className="text-3xl font-bold">{t}</span>
          </button>
        ))}
      </div>

      {onAll ? (
        <button type="button" onClick={onAll} className="h-12 w-full rounded-2xl bg-white text-sm font-medium text-slate-600 shadow-sm">
          Tüm masaları gör (hakem / yönetici)
        </button>
      ) : (
        <p className="px-1 text-center text-xs text-slate-500">
          Masayı seçtikten sonra bu telefon o masaya bağlanır; başka masanın skoruna girilemez. Masa QR'ını okutmak da masayı seçer.
        </p>
      )}
    </div>
  )
}

// ---------------- Masam ekranı ----------------

export function MyTableView({ tournament, m, table, openBoard, openStandings, onChangeTable, onShowAll, onEditPair, onLeave, codeBox, locked, adminClaim }: {
  /** masa telefonu: başka masaya geçemez, tüm masaları göremez (hakem şifresiyle açılır) */
  locked?: boolean
  adminClaim?: React.ReactNode
  tournament: Tournament
  m: Movement
  table: number
  openBoard: (round: number, board: number) => void
  onEditPair: (side: Side, number: number) => void
  openStandings: () => void
  onChangeTable: () => void
  onShowAll: () => void
  onLeave: () => void
  codeBox?: React.ReactNode
}) {
  const auto = currentRound(m, tournament.results, table)
  const allEmpty = m.rounds.every(r => r[table - 1]?.ew === null)
  const [manual, setManual] = useState<number | null>(null)
  const round = manual ?? auto ?? (allEmpty ? 1 : m.rounds.length)
  const a = seat(m, round, table)
  const finished = auto === null && !allEmpty
  const howell = sharedNumbers(m) // numaralar tekil (Howell ya da yön değiştiren Mitchell)
  // Bu turda aynı boardları oynayan diğer masalar (küçük Howell'lerde boardlar paylaşılır)
  const sharedWith = m.rounds[round - 1]
    .filter(o => o.table !== table && o.ew !== null && o.boardSet === a.boardSet)
    .map(o => o.table)
  // Yeni tura geçildiyse ve henüz skor girilmediyse: önceki turdan bu tura nasıl geçileceğini göster
  const prevTr = round > 1 ? transition(m, round - 1, table) : null
  const prev = round > 1 ? seat(m, round - 1, table) : null
  const showMove =
    prevTr !== null &&
    prev !== null &&
    roundDone(m, tournament.results, round - 1, table) &&
    tableProgress(a, tournament.results).done === 0 &&
    !(finished && manual === null)

  return (
    <div className="space-y-4">
      {codeBox}

      <Card className="text-center">
        <div className="text-sm text-slate-500">{tournament.name}</div>
        <div className="text-4xl font-bold">Masa {table}</div>
        <div className="mt-3 flex items-center justify-between">
          <RoundButton disabled={round <= 1} onClick={() => setManual(round - 1)}>−</RoundButton>
          <div>
            <div className="text-xs text-slate-500">Tur</div>
            <div className="text-2xl font-bold">
              {round}<span className="text-base text-slate-400"> / {m.rounds.length}</span>
            </div>
          </div>
          <RoundButton disabled={round >= m.rounds.length} onClick={() => setManual(round + 1)}>+</RoundButton>
        </div>
        {manual !== null && manual !== auto && (
          <button type="button" onClick={() => setManual(null)} className="mt-2 text-sm font-medium text-emerald-800">
            {finished ? 'Son tura dön' : `Şu anki tura dön (Tur ${auto})`}
          </button>
        )}
      </Card>

      {showMove && prevTr && prev && (
        <Card className="space-y-2 border-2 border-emerald-600">
          <div className="font-bold text-emerald-800">Tur {round - 1} bitti ✓ · Masalar değişiyor</div>
          {howell ? (
            <ul className="space-y-1.5 text-sm">
              {prevTr.boardsTo !== null && prevTr.boardsTo !== table ? (
                <li>📦 Tur {round - 1} boardlarını ({range(prev.boards)}) <b>Masa {dative(prevTr.boardsTo)}</b> ver.</li>
              ) : prevTr.boardsTo === null ? (
                <li>📦 Tur {round - 1} boardlarını ({range(prev.boards)}) kenara koy; bir sonraki turda kimse oynamıyor.</li>
              ) : null}
              {prevTr.nsTo !== null && prevTr.nsTo !== table && (
                <li>🚶 Çift {prev.ns} <b>Masa {dative(prevTr.nsTo)}</b> geçer.</li>
              )}
              {prev.ew !== null && prevTr.ewTo !== null && prevTr.ewTo !== table && (
                <li>🚶 Çift {prev.ew} <b>Masa {dative(prevTr.ewTo)}</b> geçer.</li>
              )}
              <li>
                ➡️ Şimdi K-G: <b>Çift {a.ns}</b>, D-B: <b>{a.ew === null ? 'boş (oturan tur)' : `Çift ${a.ew}`}</b>, boardlar{' '}
                <b>{range(a.boards)}</b>
                {prevTr.boardsFrom !== null && prevTr.boardsFrom !== table && <> (Masa {ablative(prevTr.boardsFrom)} gelir)</>}.
              </li>
            </ul>
          ) : (
          <ul className="space-y-1.5 text-sm">
            {prevTr.boardsTo !== null && prevTr.boardsTo !== table && (
              <li>📦 Tur {round - 1} boardlarını ({range(prev.boards)}) <b>Masa {dative(prevTr.boardsTo)}</b> ver.</li>
            )}
            {prev.ew !== null && prevTr.ewTo !== null && prevTr.ewTo !== table && (
              <li>🚶 D-B {prev.ew} çifti <b>Masa {dative(prevTr.ewTo)}</b> geçer.</li>
            )}
            {a.ew !== null && (
              <li>
                ➡️ Şimdi <b>D-B {a.ew}</b> geliyor, boardlar <b>{range(a.boards)}</b>
                {prevTr.boardsFrom !== null && prevTr.boardsFrom !== table && <> (Masa {ablative(prevTr.boardsFrom)} gelir)</>}.
              </li>
            )}
          </ul>
          )}
        </Card>
      )}

      {finished && manual === null ? (
        <Card className="space-y-3 text-center">
          <div className="text-4xl">🎉</div>
          <div className="text-lg font-bold">Bu masanın tüm skorları girildi</div>
          <p className="text-sm text-slate-500">Diğer masalar bitince sıralama kesinleşir.</p>
          <button type="button" onClick={openStandings} className="h-12 w-full rounded-xl bg-amber-400 font-semibold text-slate-900">
            🏆 Sıralama ve sonuçlar
          </button>
        </Card>
      ) : a.ew === null ? (
        <Card className="text-center">
          <div className="text-lg font-bold">{a.idleEW ? 'Bu tur masa boş' : 'Bu tur oturuyorsunuz'}</div>
          <p className="text-sm text-slate-500">
            {a.idleEW
              ? `Bu masanın K-G çifti yok; bu tur gelen D-B ${a.idleEW} oturur.`
              : `${howell ? 'Çift' : 'K-G'} ${a.ns} bu turda oynamıyor.`}{' '}
            Sıradaki tura geçmek için + ile ilerleyin.
          </p>
        </Card>
      ) : (
        <>
          <Card className="space-y-2">
            {([['NS', a.ns], ['EW', a.ew]] as const).map(([side, n]) => {
              const label = pairNames(tournament.names, nameSide(howell, side), n)
              return (
                <div key={side} className="flex items-center gap-3">
                  <div className="w-14 shrink-0">
                    <div className="text-xs text-slate-500">
                      {side === 'NS' ? 'K-G' : 'D-B'}
                      {howell && ' · Çift'}
                    </div>
                    <div className="text-2xl font-bold leading-none">{n}</div>
                  </div>
                  <div className={`flex-1 ${label ? 'font-medium' : 'text-sm text-slate-400'}`}>{label || waitingText(tournament.names?.[pairKey(nameSide(howell, side), n)]) || 'İsim girilmedi'}</div>
                  {(!label || !locked) && <button
                    type="button"
                    onClick={() => onEditPair(nameSide(howell, side), n)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      label ? 'bg-slate-100 text-slate-600' : 'bg-emerald-700 text-white'
                    }`}
                  >
                    {label ? 'Düzelt' : 'Lisans no gir'}
                  </button>}
                </div>
              )
            })}
            <div className="border-t border-slate-100 pt-2 text-sm text-slate-500">
              Boardlar: <b className="text-slate-900">{range(a.boards)}</b>
              {sharedWith.length > 0 && (
                <div className="mt-1 text-xs">
                  Bu turda <b>Masa {sharedWith.join(', ')}</b> de aynı boardları oynuyor: bir board bitince onu diğer masaya
                  verin, sırayla paylaşın.
                </div>
              )}
            </div>
          </Card>

          <RemainingBoards boards={a.boards} ns={a.ns} results={tournament.results} />

          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            {a.boards.map(b => {
              const r = tournament.results[resultKey(b, a.ns)]
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => openBoard(round, b)}
                  className="flex w-full items-center justify-between border-t border-slate-100 px-4 py-4 text-left first:border-t-0 active:bg-emerald-50"
                >
                  <div>
                    <div className="text-lg font-bold">Board {b}</div>
                  </div>
                  {r ? (
                    <div className="text-right">
                      <div className="font-medium">{formatWithLead(r)}</div>
                      {!isArtificial(r) && <div className="text-sm text-slate-500">K-G {signed(r.nsScore)}</div>}
                    </div>
                  ) : (
                    <span className="rounded-full bg-emerald-700 px-4 py-1.5 text-sm font-semibold text-white">Gir</span>
                  )}
                </button>
              )
            })}
          </section>
        </>
      )}

      {!finished && !tournament.finished && <TdCallButton tid={tournament.cloud?.id} table={table} />}

      {!finished && (
        <button type="button" onClick={openStandings} className="h-11 w-full rounded-2xl bg-amber-400 text-sm font-semibold text-slate-900">
          🏆 Ara sıralama
        </button>
      )}

      {locked ? (
        <div className="space-y-2">
          <p className="px-1 text-center text-xs text-slate-500">
            🔒 Bu telefon <b>Masa {dative(table)}</b> bağlı; başka masanın skoruna girilemez. Yanlış masadaysanız oturduğunuz masanın QR'ını
            okutun ya da hakeme başvurun.
          </p>
          {adminClaim}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onChangeTable} className="h-11 rounded-2xl bg-white text-sm font-medium text-slate-600 shadow-sm">
            Masayı değiştir
          </button>
          <button type="button" onClick={onShowAll} className="h-11 rounded-2xl bg-white text-sm font-medium text-slate-600 shadow-sm">
            Tüm masalar
          </button>
        </div>
      )}

      <button
        type="button"
        className="h-11 w-full rounded-2xl text-sm font-medium text-red-700"
        onClick={() => {
          const isAdmin = Boolean(tournament.cloud?.adminSecret)
          const msg = !tournament.cloud
            ? 'Bu turnuva ve girilen tüm skorlar bu telefondan silinecek. Emin misin?'
            : isAdmin
              ? 'Turnuva silinmez, kodla tekrar katılabilirsin. Ama turnuvayı silme yetkin bu telefondan kalkar. Çıkılsın mı?'
              : 'Turnuvadan çıkılsın mı? Skorlar silinmez, kodla tekrar katılabilirsin.'
          if (window.confirm(msg)) onLeave()
        }}
      >
        Turnuvadan çık
      </button>
    </div>
  )
}

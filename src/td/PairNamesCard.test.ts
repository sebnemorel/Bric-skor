import { describe, expect, it } from 'vitest'
import { duplicatePlayers } from './PairNamesCard'

describe('aynı oyuncu iki çiftte', () => {
  it('isim ya da lisans no ile bulunur', () => {
    const d = duplicatePlayers([
      { label: 'K-G 3', info: { player1: 'Hamit Sever', player2: 'BAYRAM ÖZKAN' } },
      { label: 'K-G 4', info: { player1: 'Bayram  Özkan', player2: 'Dursun Yılmaz', mp2: '070598' } },
      { label: 'D-B 11', info: { player1: 'Başka', player2: '', mp1: '70598' } },
      { label: 'D-B 12', info: { player1: 'Ali', player2: 'Veli' } },
    ])
    expect(d.map(x => x.pairs.sort().join(','))).toEqual(['K-G 3,K-G 4', 'D-B 11,K-G 4'])
  })
  it('tekrar yoksa boş', () => {
    expect(duplicatePlayers([{ label: 'K-G 1', info: { player1: 'A', player2: 'B' } }, { label: 'K-G 2', info: undefined }])).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import { buildLookup, namesFromLicenses, normNo, parseVize } from './vize'

const rows = [
  ['Masterpoint No', 'Ad', 'Soyad', 'İl Plaka', 'Yaş Kategori', 'Cinsiyet', 'Ustalık Puanı', 'Vize Durumu'],
  [70598, 'AHMET TAHA', 'TAŞDELEN', 7, null, 'E', 12.5, 'Kulüp'],
  [330456, 'ŞEBNEM', 'OREL', 7, 'G', 'K', 3, 'Vizesiz'],
  [10003, 'AHMET', 'YAŞ', 1, 'S', 'E', '314,56', 'Bireysel'],
  ['abc', 'BOZUK', 'SATIR', 1, null, 'E', 1, ''],
]

describe('vize listesi', () => {
  it('Excel satırlarını okur: isim, kategori, puan', () => {
    const list = parseVize(rows)
    expect(list).toHaveLength(3)
    expect(list[0]).toMatchObject({ mpNo: '70598', name: 'AHMET TAHA TAŞDELEN', categories: ['Erkek'], points: 12.5 })
    expect(list[1].categories).toEqual(['Kadın', 'Genç'])
    expect(list[2]).toMatchObject({ categories: ['Erkek', 'Senyör'], points: 314.56 })
  })

  it('baştaki sıfır önemsiz; hakemin kaydı önce gelir, puan vizeden', () => {
    expect(normNo('070598')).toBe('70598')
    expect(normNo('0')).toBe('0')
    const vize = new Map(parseVize(rows).map(p => [normNo(p.mpNo), p]))
    const find = buildLookup([{ mpNo: '070598', name: 'Ahmet Taha Taşdelen', categories: [] }], vize)
    expect(find('070598')).toMatchObject({ name: 'Ahmet Taha Taşdelen', points: 12.5, categories: ['Erkek'] })
    expect(find('330456')?.name).toBe('ŞEBNEM OREL')
    expect(find('999')).toBeUndefined()
  })

  it('başlık yoksa anlaşılır hata', () => {
    expect(() => parseVize([['a', 'b'], [1, 2]])).toThrow(/Başlık/)
  })
})

describe('masadan girilen lisans numaraları', () => {
  it('ismi boş olanları vize listesinden doldurur, kategoriyi oyunculardan çıkarır', () => {
    const vize = new Map(parseVize(rows).map(p => [normNo(p.mpNo), p]))
    const find = buildLookup([], vize)
    const out = namesFromLicenses(
      {
        'NS-1': { player1: '', player2: '', mp1: '070598', mp2: '330456' },
        'EW-2': { player1: 'Ali Veli', player2: 'Ayşe', mp1: '10003' }, // isimler zaten var
        'EW-3': { player1: '', player2: '', mp1: '999999' }, // bulunamadı
      },
      find,
    )
    expect(out).toHaveLength(1)
    expect(out[0].key).toBe('NS-1')
    expect(out[0].info).toMatchObject({ player1: 'AHMET TAHA TAŞDELEN', player2: 'ŞEBNEM OREL', categories: ['Karışık'] })
  })
})

import { describe, expect, it } from 'vitest'
import { csvRows, decodeText } from './sheetFile'
import { parseVize } from './vize'

describe('tablo dosyası okuma', () => {
  it('noktalı virgüllü CSV (Türkçe Excel) ve tırnaklı alan', () => {
    const r = csvRows('﻿Masterpoint No;Ad;Soyad;Ustalık Puanı\r\n070598;"AHMET; TAHA";TAŞDELEN;12,5\r\n\r\n330456;ŞEBNEM;OREL;3\n')
    expect(r).toEqual([
      ['Masterpoint No', 'Ad', 'Soyad', 'Ustalık Puanı'],
      ['070598', 'AHMET; TAHA', 'TAŞDELEN', 12.5],
      [330456, 'ŞEBNEM', 'OREL', 3],
    ])
    expect(parseVize(r).map(p => p.name)).toEqual(['AHMET; TAHA TAŞDELEN', 'ŞEBNEM OREL'])
  })

  it('sekmeli metin', () => {
    expect(csvRows('a\tb\n1\t2')).toEqual([['a', 'b'], [1, 2]])
  })

  it('Windows Türkçe kodlamalı dosya', () => {
    const b = new Uint8Array([0xde, 0x45, 0x42, 0x4e, 0x45, 0x4d]) // "ŞEBNEM" windows-1254
    expect(decodeText(b)).toBe('ŞEBNEM')
  })

  it('farklı başlık adları: MP No, Adı Soyadı', () => {
    const r = csvRows('MP No,Adı Soyadı,Cinsiyet\n12345,ALİ VELİ,E')
    expect(parseVize(r)).toMatchObject([{ mpNo: '12345', name: 'ALİ VELİ', categories: ['Erkek'] }])
  })
})

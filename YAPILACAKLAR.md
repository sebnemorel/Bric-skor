# Yapılacaklar

## Sıradaki

_Ana plan tamamlandı 🎉 Sıradaki işler aşağıdaki "İyileştirmeler" ve "Sonra" bölümlerinde._

## İyileştirmeler (ana plan bitince)

- [x] **Herkese açık sonuç sayfası**: /?sonuc=<id> linki arşivde o turnuvayı açar (hakem panelinde "🔗 Sonuç linki", arşivde "Sonuç linkini paylaş")
- [ ] **Oyuncu arama ve oyuncu sayfası**: bir oyuncunun tüm turnuvalardaki sonuçları

- [ ] **Tarayıcılarda yükleme kısmına detaylı bakılacak**
  - Her tarayıcıda "Telefona kur" akışını gerçek telefonda tek tek dene:
    Chrome, telefonun kendi tarayıcısı (Xiaomi/Huawei/Honor vb.), Samsung Internet, Firefox, Opera, iPhone Safari.
  - Menüdeki seçeneklerin gerçek adlarını kontrol et ve talimatları birebir onlara göre düzelt
    (ör. Chrome'da "Uygulamayı yükle"; telefonun kendi tarayıcısında ⊞ menüsü → satırı kaydır → "Ana Ekrana Ekle").
  - "Chrome'da aç ve kur" butonu: Chrome yüklü değilse ne oluyor? Play Store'a yönlendirmeli mi?
  - Telefonun kendi tarayıcısından "Ana Ekrana Ekle" ile eklenen simge tam ekran mı açılıyor, yoksa tarayıcı içinde mi?
  - Kurulumdan sonra banner gerçekten kayboluyor mu, kontrol et.
  - Kalıcı çözüm: Play Store sürümü (aşağıda).

## Sonra

- [ ] Android uygulaması (Capacitor ile Play Store)
- [ ] 3 çiftlik akşamlar (1,5 masa) için çözüm
- [ ] Sonuçları dışa aktarma: PDF / Excel / WhatsApp'ta paylaşma

## Notlar

- Push'tan sonra Vercel'de yeni kurulum görünmezse: `git commit --allow-empty -m "Vercel'i tetikle"` + `git push`.

- "Diğer telefonlarla paylaş" kapalı kurulan turnuvalar sadece o telefonda kalır.
- Supabase ücretsiz planda 1 hafta kullanılmayan proje uyutulur; panelden tek tıkla uyandırılır.
- Kulüpte gerçek turnuvada paralel deneme yap, hataları ve eksikleri buraya ekle.

## Tamamlananlar

- [x] Puan hesaplama motoru + skor hesaplayıcı
- [x] Turnuva kurulumu (Mitchell / skip Mitchell)
- [x] Masa ekranı ve skor girişi
- [x] Matchpoint ve sıralama
- [x] Canlı yayın: https://bric-skor-akdeniz.vercel.app
- [x] Oyuncu isimleri ve kategoriler: hakem girer, çiftler düzeltebilir; sıralamada isim, kategori ve kategori filtresi
- [x] Kulüp arşivi: turnuvayı bitir → skorlar kilitlenir → Arşiv sekmesinde herkese açık
- [x] Hakem şifresi (isteğe bağlı) ve anlaşılır hata mesajları
- [x] Masa ekranında "Turnuvadan çık"
- [x] Sabit masalar (kulübün olağan düzeni): çiftler yerinde, her masa aynı boardları oynar (36'ya kadar), K-G/D-B sıralama
- [x] Kurulumda hareket seçimi: Sabit masalar / Howell / Mitchell
- [x] Howell: 4 çift / 2 masa turnuva (herkes herkesle, tek sıralama)
- [x] "Yeni sürüm hazır · Yenile" şeridi: telefondaki uygulama eski sürümde kalmaz
- [x] Uygulama adı "Briç Skor Akdeniz" oldu (kulübün kullandığı bricskor.com ile karışmasın)
- [x] PWA (Chrome'da kurulabilir, internetsiz çalışır)
- [x] Çoklu cihaz (Supabase): 6 haneli kod / linkle katılma, ortak skorlar, canlı güncelleme, internetsizken bekletme
- [x] "Masam" modu: masa seçici, otomatik tur geçişi, tur sonu hareket talimatı (boardlar / D-B nereye)
- [x] Her tarayıcıda kurulum: "Telefona kur" banner'ı (Chrome/Edge'de tek dokunuş, diğerlerinde tarayıcıya özel talimat + "Chrome'da aç")
- [x] Bütün turnuvalar otomatik arşivde, 24 saat sonra kendiliğinden kilit
- [x] Kulüp yöneticisi parolasıyla arşivden turnuva silme
- [x] Rakip onayı ve skor kilidi (hakem / yönetici düzeltmesi)
- [x] Yeşil/kırmızı seçeneği (seçilmezse yeşil)
- [x] Onaydan sonra diğer masaların sonuçları / sonraki board
- [x] Yönetici değişikliklerinde güvenlik sorusu
- [x] Yeşil/kırmızı tekrar board numarasından (buton kaldırıldı)
- [x] WhatsApp/GitHub/Instagram içi tarayıcıyı algıla, Safari/Chrome'a yönlendir; iOS 26 adımları
- [x] Kurulum QR sayfası (yazdırılabilir)
- [x] Hakem paneli (bilgisayar): kurulum, master point numarasıyla kayıtlı oyuncular, masa QR'ları
- [x] Canlı kontrol ekranı: masa × board tablosu, sıralama, düzeltme, tur süresi geri sayımı
- [x] Otomatik tur geçişi (süre bitince sonraki tur kendiliğinden), planlı ara ("X. turdan sonra Y dk") ve "Şimdi ara ver"; büyük ekranda sağda büyük panel: tur / kaç tur kaldı / geri sayım (13 Aralık) — SQL 17
- [x] Oyuncu, hakemin turuna göre plandaki masaya kilitlenir; tur değişince masa kendiliğinden değişir (13 Aralık)
- [ ] (İSTEĞE BAĞLI) Sunucu tarafı masa kilidi: bir masaya sadece o masadaki çiftlerin telefonları skor yazabilsin
- [ ] (SONRA) Skor düzeltme: şu an telefondan girilen skor anında kilitleniyor, sadece hakem düzeltiyor. Seçenekler: masadaki 4 oyuncu tur bitene kadar / sadece giren telefon / rakip onaylayana kadar (Bridgemate gibi) — 13 Aralık "sonraya bırakalım"
- [x] Vize listesi: .xlsx yanında web'den inen HTML ".xls", .csv/.txt de yükleniyor; gerçek eski .xls için "Farklı Kaydet → .xlsx" mesajı (13 Aralık, Mesut abinin hatası)
- [x] Telefondan kurulan turnuvayı bilgisayardaki hakem panelinde açma: "Açık turnuvayı bu cihazda aç" (kulüp hakem şifresi; PIN'i olan turnuvada PIN, yoksa üretilen "hakem kodu") — 13 Aralık, SQL 18
- [x] Turnuvayı bilgisayarda açarken "Kodla aç" (birden çok açık turnuva varken; Mesut abinin önerisi, 13 Aralık)
- [x] Turnuva bittikten sonra hakem 7 gün boyunca skor düzeltebilir (telefonlar kilitli kalır); bitmiş turnuva da 7 gün içinde başka cihazda açılabilir — 13 Aralık, Mesut abi "ertesi gün skor düzeltip tekrar sonuç alıyoruz", SQL 19
- [ ] Bitmiş turnuvada çift isimlerini de hakem düzeltebilsin (masterpoint için isimler önemli) — şu an sadece skorlar
- [ ] (BEKLENİYOR) Masterpoint sonuç dosyası: Magic Contest "Report contest → Master points and rating" federasyona giden dosya gibi; kulüpte hangisi seçiliyor, Mesut abi bakacak. Örnek dosya gelince "Çıktılar"a aynı biçimde ekle
  - Kulübün sonuç sitesi bricskor.com/antalyabisk: MC'den .txt yükleniyor (tur, masa, rakip, board bazında kontrat/oynayan/sonuç/skor/%). Örnek dosya + hangi MC seçeneği (Report contest → Text file?) bekleniyor. Mesut abi: "Magicten turnuvayı kurup devam etmek lazım" → şimdilik MC + köprü
- [ ] KARAR (13 Aralık, Mesut abi): **MC'den kurulan turnuvada bilgiler HER ZAMAN MC'den alınır** (sıralama, puanlar, düzeltilen skorlar, isimler, hakem kararları — resmî olan MC). **MC kullanılmayan turnuvada uygulama kendisi hesaplar.** Uygulamanın kendi hesabı MC ile aynı çıkıyor (mcCompare testleri), ama MC'li turnuvada MC'ninki gösterilmeli
- [ ] MC → uygulama aktarımı (köprünün ters yönü): köprü MC'nin dosyalarını okuyup uygulamaya göndersin:
  - MC'de düzeltilen / silinen / elle girilen skorlar (.bws ReceivedData ya da MC sonuç dosyası)
  - MC'nin hesapladığı sıralama ve puanlar (Outbox: magiccontest.htm "Current standing" ya da Report contest → Text file)
  - MC'de sonradan girilen / değiştirilen isimler ve masterpoint numaraları (PlayerNumbers / PlayerNames)
  - hakem kararları (yapay skor, ceza), hareket değişiklikleri (geç gelen çift, masa ekleme)
  - uygulamada "Magic Contest'ten · son güncelleme 16:42" gibi kaynak/zaman göstergesi
- [x] Puanlama düğmesi "Yüzde" → "MP", varsayılan MP (kulüpte genelde MP oynanıyor; MC dosyası IMP diyorsa IMP) — 13 Aralık
- [ ] (FİKİR, Mesut abi) Kayıt Excel'indeki oturma planını hakem paneline yapıştırma: çift no + lisans numaraları → isimler otomatik, kimse masadan numara girmek zorunda kalmaz
- [x] Yeni sürümle MC + köprü denemesi (13 Aralık, deneme4): köprü skorları MC'ye geçirdi ✓
- [x] MP hesabı MC ile birebir aynı: deneme3'ün 48 sonucu ve sıralaması (src/tournament/mcCompare.test.ts) ✓
- [x] (13 Aralık düzeltildi) HATA: MC "Expanded Complete Mitchell" (çiftler yön değiştiriyor; 3 masa 6 çift): uygulama 10 çift sanıyor, K-G 3-6 ve D-B 3-6 ayrı listeleniyor. MC: K-G = sabit çiftler (1,2), D-B = dönen çiftler (3-6), dönen çiftin K-G oturduğu boardlar da toplamına eklenir. Puanlar doğru (toplayınca MC ile aynı), gruplama yanlış. Düzeltme: çiftin evi = en çok oturduğu yön; sıralama, isimler, oyuncu ekranı buna göre. → Düzeltme: çift en çok oturduğu yöne göre gruplanır, iki yöndeki puanları toplanır (src/tournament/mixed.test.ts). Gerçek 2026-12-13deneme4.bws ile doğrulandı: sıralama MC ile birebir (src/tournament/mcCompareMixed.test.ts)
  - 13 Aralık kararı: hem MC'den kurulan turnuvada hem hakem panelinde kurulan turnuvada doğru çalışmalı; öncelik MC'den kurulan (Mesut abi: "Magicten çekse daha iyi")
- [ ] Bricskor dosyası: MC "Text file" (deneme3, virgüllü .csv) iki bölüm: sıralama (PrimaryGrouping,Rank,PairId,Table,Direction,TotalScoreMP,TotalPercentage,NrBoards) + board satırları (Board,Table,Round,PairId_NS,PairId_EW,Contract,Declarer,Result,Score_NS,Score_EW,MP_NS,MP_EW,Percentage_NS,Percentage_EW). Kulüpteki ayar: Tab, çift tırnak, nokta, .TXT. İsimli gerçek bir örnek gerekli (isim sütunları?)
- [ ] (KARAR BEKLİYOR) Vize listesini sunucuya koymak: Mesut abi "kişisel veri sayılmaz" diyor. Yapılırsa listenin tamamı herkese açık olmasın; sadece tek numara soran fonksiyon (numara → isim, kategori, puan)
- [ ] Federasyonun indirdiği CSV vize dosyasıyla gerçek deneme (başlık adlarını doğrula)
- [ ] (SONRA) Tek turlu (sabit masa) turnuvada ara: saat durur, "Ara" geri sayımı çıkar, ara bitince tur kaldığı yerden devam eder — şu an ara sadece turlar arasında (13 Aralık)
- [ ] Sonuçları yazdır / PDF / Excel
- [ ] Telefonun tur göstergesi hakemin başlattığı tura kendiliğinden geçsin
- [x] Oyuncu ve çiftlerde birden fazla kategori (Erkek kategorisi eklendi)
- [x] IMP puanlama (Butler/datum), varsayılan; yüzde (MP) seçilebilir
- [ ] İstenirse: çapraz IMP (cross-IMP) seçeneği
- [x] Howell 4–20 çift (herkes herkesle; her çift her seti bir kez; telefon board/çift geçişlerini söylüyor)
- [x] Magic Contest .bws dosyasından hareket içe aktarma — 03.12.2026 gerçek MC 4.11/4.18 ile denendi (4 masa Relay Mitchell) ✓
- [x] Magic Contest köprüsü (public/kopru.ps1): yeni skorlar, relay boardlar, tur geçişi MC'ye geçiyor ✓ (BCS gerekmiyor)
  - Düzeltme: MC dolu bir sonucu kendiliğinden değiştirmez; sonuçları baştan okurken masa/board için ilk satırı alır.
    Köprü düzeltmede dosyada tek ve güncel satır bırakır → hakem MC'de eski sonucu siler (ya da MC'yi kapatıp açar),
    doğrusu kendiliğinden gelir. 03.12.2026 MC 4.18 ile denendi ✓
  - Turnuva günü sırası: önce MC'de Enter results + Bridgemate ☑, sonra köprü. .bws'yi OneDrive dışında tutmak daha güvenli.
  - Not: Hakem bilgisayarının interneti kesilince köprü bekler, bağlantı gelince devam eder.

## Magic Contest yerine tek başına (03.12.2026)
- [x] Büyük ekran: ayrı pencerede, beyaz, saat + canlı sıralama (yüzde/IMP), sayfa sayfa döner
- [x] Çıktılar: sonuç listesi (+kategoriler), board frekans tabloları, çift skor kartları, masa yön kartları
- [x] Eksik çift: tek sayıda çiftte K-G ya da D-B tarafı seçilir; geç gelen çift "Eksik çift geldi" ile
      seçilen turdan itibaren oynar, telefonlar canlı güncellenir (14_bye.sql)
- [x] Hareket listesi (Mesut'un isteği): çift + tur başına board + toplam board → uygun hareketler listelenir;
      Mitchell, Skip Mitchell, Relay Mitchell (yeni), Howell, sabit masa; az tur = kısaltılmış
- [ ] Appendix Mitchell (MC: Skip Mitchell with a 1.5-/2-table appendix) — MC'den .bws gerekiyor; 3/4 Howell
- [ ] Takım ve bireysel turnuvalar, puan ligi
- [x] Hakem kararları: yapay skor (A+/A/A−, Neuberg), bölünmüş skor, ceza (% top ya da IMP) — supabase/15_hakem_karari.sql; köprü yapay skoru MC'ye göndermez

## Mesut abinin istekleri (9 Aralık 2026)
- [x] Vize listesi yükleme (Oyuncular sekmesi): Excel SADECE hakem bilgisayarında (sunucuya gitmez); lisans no → isim, kategori, masterpoint puanı
- [x] Masa kodları (turnuva kodu + masa no, ör. ABCDEF-3): QR basılamazsa oyuncu kodu girer, telefon o masaya bağlanır
- [x] Masa telefonu kilidi: hakem olmayan telefon sadece bağlı olduğu masanın skorunu girer (masa değiştirme / tüm masalar hakem şifresiyle; QR okutmak masayı seçer)
  - [ ] İleride sunucu tarafı kontrol (masa başına anahtar) — şimdilik telefon tarafında
  - [ ] **Howell'de (herkes herkesle) masa telefonu sorunu** — Mitchell'de K-G sabit, telefonu K-G kullanır (Bridgemate gibi), sorun yok.
        Howell'de herkes yer değiştiriyor: telefon kimde kalacak? Çözüm düşünülecek
        (ör. telefon masada kalır / sabit oturan çift kullanır / telefon çifte bağlanır ve her tur kendi masasına geçer). 10 Aralık'ta not edildi, şimdi yapılmayacak.
- [x] Masalarda oyuncuların kendi lisans numarasını girmesi: telefon numarayı gönderir, isimleri hakem bilgisayarı vize listesinden yazar
  - [ ] Telefonda numara girilince ismi ANINDA göstermek: vize listesini sunucuya koymak gerekir (sadece tek numara soran RPC, liste dökülemez; isim+numara yine de numara deneyerek toplanabilir — Mesut abi "istediğin yerde kullan" dedi). Denemeden sonra karar verilecek
- [ ] Masterpoint toplamına göre oturma düzeni (dengeli dağıtım mı seri başı mı — sorulacak)
- [x] Sonuç listesi: tek tıkla tarihli Excel (sıralama + board sonuçları), MC gibi metin (.txt) ve tarihli adla PDF (Çıktılar)
- [x] Paylaşılabilir sonuç linki (WhatsApp), arşivde arama (ad/tarih, Türkçe harf duyarsız)
- [ ] Ocak'tan itibaren otelde Perşembe simultane (MC + köprü) — 10 Aralık denemesi
- [ ] Üniversitede yeşil masterpointli kulüp turnuvası (Gültekin hocayla konuşulacak)


## 12 Aralık — deneme turnuvası geri dönüşleri (Mesut abi + notlar)
- [x] Board ekranında zon çizimi (Bridgemate gibi kare; K/D/G/B, yeşil/kırmızı, dağıtan beyaz dairede); tur listesinde renk yok
- [x] Büyük PAS düğmesi; sonuçta "Pas"
- [x] Aynı oyuncu iki çiftte: kaydedilemez, tur başlatılamaz
- [x] Arşiv sekmesi oyunculardan kalktı (sonuç linki ve hakem panelindeki 📚 Arşiv ile açılır)
- [x] Masadaki "Düzelt" kalktı; isim yoksa "Lisans no gir" kalır, düzeltmeyi hakem yapar
- [x] Tek QR: herkes okutur, lisans no/adıyla kendini seçer; telefon her tur masasını, yönünü, rakibini ve sonraki turu gösterir. Turnuvada adı olmayan giremez
- [ ] (SONRA) Departaj — 13 Aralık Mesut abi: "kalsın, sonra düşünelim"; şu an Excel ile yapıyorlar
- [ ] (SONRA) Oturma düzeni — 13 Aralık Mesut abi: "şimdilik uygulamadan bağımsız Excel ile yaparız, sonra bakalım". Abinin "Antalya Departaj.xlsm" dosyası referans; federasyon excellerini maile atacak
- [ ] (FİKİR) Bridgemate uygulaması gibi: oyuncu oynadığı boardları, elleri ve sonuçları oynadıkça görebilsin (Mesut abi video attı, 13 Aralık)
- [ ] "Kategori otomatik tek" — oturma/departaj konusuyla birlikte konuşulacak
- [ ] MC'de düzeltilen skor hakem paneline de gelsin (ters köprü: MC sonuçlarını nereye yazıyor, bulunmalı)
  - 13 Aralık: MC "Result menu → Export results to → Other location" dosyası çözüldü (deneme3, 1. tur): `70,1`…`70,0` dosya; her board `71,1,<board>` / `71,2,-1,-1,<masa-1>,?,0,<sıra>,-1,0…` / sonuçlar / `71,3` `71,3,-1` `71,0`. Sonuç satırı `72,2,<masa-1>,<0|1>,<masa-1>,<0|1>,1,<K-G skor×100000>,0,1,<seviye>,<koz 0♣1♦2♥3♠4SA>,<0/1X/2XX>,<deklaran 0K1D2G3B>,<löve>,0,0,0,0,` (her sonuç 0 ve 1 ile iki kez). Bilinmeyen: 71,2'deki 4. alan (ilk masada 1) ve <sıra> (masa×12+n). Çok turlu bir örnek daha gerekli. Import ile MC'ye skor göndermek / MC'den skor almak için kullanılabilir
- [ ] (İLERİDE) Uygulama şifreleme / lisans: her kulübe, satılan her kişiye özel şifre; kulübe özel hakem paneli, lisans süresi, yönetim ekranı — 12 Aralık'ta "daha ilerinin konusu" dendi
- [x] Bir oyuncu = bir telefon (16_oyuncu_baglama.sql): aynı oyuncuyu ikinci telefon seçemez, bir telefon ikinci oyuncuyu seçemez;
      hakem "Çiftler ve isimler"den bağlantıyı kaldırır; uygulama sıfırlanınca telefon aynı oyuncuya döner
- [x] İlk girilen skor geçerli: telefondan kaydedilen skor kilitli (sunucu); ikinci telefona "başka telefondan önce girilmiş" uyarısı; düzeltmeyi hakem yapar
- [ ] Arayüz yenileme (sonraya): "yeşil + teklif kutusu" denendi (dört renkli simgeler, renkli PAS/X/XX, artı şeklinde deklaran, iri masa numarası,
      Atkinson Hyperlegible). Şimdilik eski görünüm kaldı; deneme kodu ayrı bir yamada saklı (tasarim-yesil-teklif-kutusu.patch)
- [ ] **KALICI ÇÖZÜM: telefonda klavye sayfaya ulaşmıyor** (12 Aralık, Tecno telefon, kurulu uygulama): "Kimsiniz?" ve hakem şifresi kutusuna odaklanıyor
      ama hiçbir tuş olayı gelmiyor (tanı: kd0 bi0 in0, fo1 bl0, çizim≈saniye). İlk denemede yazılıyordu, sonra bozuldu; uygulamayı silip kurmak düzeltmedi,
      Chrome'da site verilerini silmek düzeltti → telefonda kalan bir kayıt (localStorage / önbellek / service worker / izin) sebep olabilir.
      Şimdilik: listeden dokunarak seçme + "🔧 Uygulamayı sıfırla" düğmesi. Yapılacak: tekrar olursa öncesinde ne yapıldığını not et (QR okutma/kamera izni,
      açıkken gelen güncelleme…), aynı telefonda adım adım yeniden üret, sebebi bulup kökten düzelt.
- [x] Masa QR'ları ve masa kodları (ABCDEF-3) kapatıldı: tek turnuva kodu / tek QR, oyuncu kendini seçer ve masaya yönlendirilir (eski ?masa= linkleri de "Kimsiniz?"e gider)
- [x] Alt kısımda her zaman "📲 Telefona kur" (kurma adımları + başka telefon için QR)
- [ ] İLERİDE: masalardan lisans (masterpoint) numarası girme işlemi tekrar gelecek (şimdilik isimleri hakem önceden giriyor)
- [ ] Belki: telefonda lisans no yazınca ismin anında görünmesi (vize listesinin sunucuya konması gerekir; tek QR sisteminde şimdilik gerek yok)

## BridgeNeta'dan fikirler (13 Aralık, Mesut abi önerdi — bridgeneta.com, kılavuz: bridgeneta.com/kilavuz.html)
- [ ] Skor denetimi: turnuvayı bitirmeden/rapordan önce eksik, fazla, yanlış çiftle girilmiş boardları kırmızı/turuncu listele
- [ ] Hakem panelinde tahmini bitiş saati (tur süresi + aralar + kalan turlar)
- [ ] Büyük ekranda "sonraki turda hangi masaya geçeceksiniz" listesi
- [ ] Yön düzeltme: ters oturulan bir boardda/turda K-G ↔ D-B'yi tek tuşla çevir (geri alınabilir)
- [ ] İtirazlı boardlar: oyuncu telefondan "itiraz" işaretleyebilsin, hakem listede görsün
- [ ] Atak kartı (isteğe bağlı alan)
- [ ] El kayıtları (PBN/LIN içe aktarma) → oyuncular oynadıkça elleri görsün (Bridgemate fikriyle aynı)
- [ ] TBF'ye giden masterpoint CSV'si ("Summary raporu") — biçim öğrenilmeli
- [ ] (UZUN VADE) Takım maçı (IMP/VP), bireysel turnuva, Lehman
- Bizde olup onlarda olmayan: internetten çalışır (sunucu bilgisayar, Wi-Fi ayarı, uygulama kurulumu yok), herkese açık sonuç linki, oyuncunun kendi ekranı, tek QR, bir oyuncu = bir telefon, MC köprüsü, otomatik tur/ara, bitince 7 gün düzeltme. Onlarda: internetsiz yerel Wi-Fi, Bridgemate ile doğrudan çalışma

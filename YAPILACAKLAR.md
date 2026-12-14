# Yapılacaklar

_Son düzenleme: 13 Aralık 2026. Açık işler önceliğe göre; teknik ayrıntılar en altta "Teknik notlar"da._

## 🔴 Öncelikli: Magic Contest ve masterpoint

- [ ] **KARAR (13 Aralık, Mesut abi):** MC'den kurulan turnuvada bilgiler **her zaman MC'den alınır** (sıralama, puanlar,
      düzeltilen skorlar, isimler, hakem kararları — resmî olan MC). **MC kullanılmayan turnuvada uygulama kendisi hesaplar.**
      Uygulamanın kendi hesabı MC ile aynı çıkıyor (mcCompare testleri), ama MC'li turnuvada MC'ninki gösterilmeli.
- [x] **MC → uygulama, aşama 1 (yapıldı, gerçek MC ile denenecek):** köprü Outbox'taki `magiccontest-N.htm` board
      sayfalarını (sadece o turnuvanınkileri) gönderiyor; sıralama her yerde MC'nin puanlarından, "🎩 Magic Contest'ten · 18:15"
      göstergesiyle; MC'de farklı olan skorlar hakem panelinde kırmızı. SQL `20_mc_sonuclari.sql`.
- [x] **MC → uygulama, aşama 2a (yapıldı, gerçek MC ile denenecek):** MC'de düzeltilen / elle girilen skor hakem paneli
      açıkken uygulamaya kendiliğinden yazılıyor (MC kazanır; silinen skor silinmez; hakem kararına ve uygulamada MC
      sayfasından sonra yapılan düzeltmeye dokunulmaz). Köprü bunlar için "MC'de silin" demiyor.
- [ ] **MC → uygulama, sonraki adımlar:**
  - MC'de sonradan girilen / değiştirilen isimler ve masterpoint numaraları (PlayerNumbers / PlayerNames)
  - hakem kararları (yapay skor, ceza), hareket değişiklikleri (geç gelen çift, masa ekleme)
  - IMP puanlanan MC turnuvaları (aşama 1 sadece MP'yi MC'den alıyor)
- [ ] **Bricskor dosyası** (kulübün sonuç sitesi bricskor.com/antalyabisk): MC "Report contest → Text file" biçiminde
      "Bricskor için indir" düğmesi. Biçim çözüldü (Teknik notlar); **isimli gerçek bir örnek bekleniyor** (Mesut abi)
- [ ] **Federasyona giden masterpoint dosyası** (MC "Master points and rating" / BridgeNeta'daki TBF "Summary" CSV'si) — biçim bekleniyor
- [x] Bitmiş turnuvada hakem çift isimlerini de düzeltebiliyor (7 gün, hakem kodu/PIN; SQL 21) — gerçek turnuvada denenecek
- [ ] Appendix Mitchell (MC: Skip Mitchell with a 1.5-/2-table appendix) ve 3/4 Howell — MC'den .bws ya da hareket dosyaları
      gerekiyor (Mesut abinin arkadaşı MC hareket dosyalarını gönderecek)

## ❓ Sorulacaklar / denenecekler

- [x] Magic Contest'te "Create current standing" bir kez yapılınca **hep açık kalıyor** (14 Aralık, denendi;
      sonraki turnuvalarda da). Köprü ve hakem paneli sadece MC puanları gelmezse hatırlatıyor.
- [ ] **İsimler ve Magic Contest (14 Aralık):** Kulüpte isimler turnuvadan önce MC'ye giriliyor, Bridgemate'ler ona göre
      çalışıyor; ama isimler uygulamanın ekranından da girilebiliyor. Denenecek: MC'ye isim girilmiş bir turnuvanın .bws'si
      "Magic Contest'ten kur" ile açılınca isimler geliyor mu (bws PlayerNumbers; deneme4'te boştu, MC'ye isim girilmemişti).
      Gelmezse o .bws'ye bak. Sonra: MC'de sonradan değişen isim uygulamaya; uygulamada girilen isim MC'ye (köprü
      PlayerNumbers'a Number/Name/Updated yazabilir — MC'nin okuyup okumadığı denenmeli). Şu an köprü MC'ye sadece skor yazıyor.
- [ ] **Kontrol edilecek:** "Create current standing" **başka bilgisayarlarda da** (kulübün hakem bilgisayarı, Mesut abininki)
      hep açık kalıyor mu? Şebnem'in bilgisayarında kalıyor. Kalmıyorsa hatırlatma metinlerini "turnuva başında" diye geri al.

## 🟣 Bridgemate uygulaması gibi (oyuncunun telefonu) — Mesut abinin isteği, 14 Aralık

- [x] "📋 Benim turnuvam": tur / oynanacak / oynanan board, yüzdem ve sıram, deklaran / yer / defans performansı,
      skor kartı (board, rakip, kontrat, skor, %), boarda dokununca bütün masaların sonuçları. Oturuş: 1. oyuncu K/D, 2. G/B
- [x] Kopya güvenliği: turnuva sürerken sıralamadaki board detaylarında sadece oynanan boardlar (hakem hepsini görür)
- [ ] Tek dokunuşla sonuç seçimi: "= +590, +1 +690, −1 −100…" skorlu düğmeler (şu an − / + ile)
- [x] El kaydı (SQL 24): hakem paneli "🃏 Eller" → .dlm yükle; eller sunucuda kilitli, bir board bütün masalarca bitince
      (ya da turnuva bitince) açılır; Benim turnuvam, sıralama ve "diğer masalar"da dört el + puanlar + dağıtan/zon
- [x] Benim turnuvam → Bridgemate gibi sekmeler: Genel bakış / Yön kartı / Skor kağıdı (turlara göre, rakip, turun ortalaması) / Sıralama;
      board sayfası: üstte boardlar, Sonuçlar (aynılar "2x" birleşik, bizim satır sarı, "Atak kartı: Göster") / El dökümü / Analiz
- [ ] Geçmiş turnuvalar (oyuncuyu turnuvalar arası lisans numarasıyla tanımak gerekir)
- [x] Analiz: yapılabilecek kontratlar tablosu ve optimum skor (bridge-dds, Apache-2.0 — DDS'in webassembly hali; sadece Analiz açılınca
      yüklenir); board sayfasının Analiz sekmesinde ve hakem panelindeki Eller kartında · [ ] PBN dosyası da okunsun
      Yapılabilecek kontratlar için double dummy hesaplayıcı gerekir
- [x] Bricskor.com'daki gibi (14 Aralık): ellerin üstünde o boardu bizim masada oynayanların isimleri; Sonuçlar tablosu her masa ayrı
      (çiftler, kontrat, atak her zaman görünür, K-G skoru, %K-G ve %D-B, yapay skorlar "A+/A-"); board sayfasında Geri / İleri;
      skor kağıdında tur ortalaması + kümülatif ortalama, Bye turları, "Tur'a göre / Board'a göre"; sıralamada arama kutusu ve renkli kategori rozetleri
- [x] **"Oyna"**: board sayfasında 4. sekme; bizim masadaki kontratla (değiştirilebilir) eli kart kart oynama, renge uyma zorunlu,
      levée sayımı, Geri al / Baştan; her yasal kartın altında double dummy ile deklaranın toplam levéesi (yeşil en iyisi; DD açık/kapalı)
- [x] **Hakemi çağır** (SQL 22): masadan "🙋 Hakemi çağır" → hakem panelinde kırmızı uyarı + ses/titreşim + sekme başlığı;
      hakem isterse "Gidiyorum" (masada "Hakem geliyor"); masadakiler "Hakem geldi ✓" ile kapatır, 15 dk sonra kendiliğinden düşer
- [x] **İlk atak kartı** (SQL 23): oyuncu girişinde zorunlu (önce renk, sonra kart açılır; "Güney atar" yazar); hakem düzeltmesinde
      isteğe bağlı; onay ekranında, board sonuçlarında, skor kartında "· ♠A"; köprü MC'ye LeadCard olarak yazar ("SA", "H10")
- [x] **Kalan boardlar**: oyuncu ve masa ekranında "Bu turda 2 board kaldı · 1 girildi" / "✓ Bu turun bütün boardları girildi"
- [x] **Tur özeti**: turun son boardu onaylanınca o turun skorları (kontrat, ilk atak, K-G, %) ve "Tur 4 · sonraki masanız: Masa 3, K-G"
- [ ] **Board sırası kontrolü**: yanlış boarda skor girilmesin, "Board 7'yi mi oynadınız?" _(BoardOrderVerification)_ — orta
- [ ] Masada oyuncu numarası girme → aşağıda "Masalardan lisans numarası girme" maddesi _(PlayerNumberEntry)_
- [ ] Deklarasyon ve oyunun kaydı (bütün deklarasyon, oynanan her kart) _(RecordBidding / RecordPlay)_ — çok büyük, uzun vade
- [ ] Oyuncu hesabı ve geçmiş → Uzun vadedeki "Oyuncu arama ve oyuncu sayfası" maddesi

## 🟡 Turnuva günü kolaylıkları

- [ ] **☰ Menü (telefon):** sağ üstte üç çizgiyle açılan yan sekme: "Hakem misin? Şifreyle yönetici ol" (14 Aralık'ta telefondan
      kaldırıldı, Tournament.tsx SHOW_ADMIN_CLAIM) ve ayarlar buraya taşınacak
- [ ] Skor denetimi: turnuvayı bitirmeden / rapordan önce eksik, fazla, yanlış çiftle girilmiş boardları kırmızı/turuncu listele _(BridgeNeta)_
- [ ] Hakem panelinde tahmini bitiş saati (tur süresi + aralar + kalan turlar) _(BridgeNeta)_
- [ ] Büyük ekranda "sonraki turda hangi masaya geçeceksiniz" listesi _(BridgeNeta)_
- [ ] Yön düzeltme: ters oturulan bir boardda/turda K-G ↔ D-B'yi tek tuşla çevir (geri alınabilir) _(BridgeNeta)_
- [ ] İtirazlı boardlar: oyuncu telefondan "itiraz" işaretleyebilsin, hakem listede görsün _(BridgeNeta)_
- [ ] Tek turlu (sabit masa) turnuvada ara: saat durur, "Ara" geri sayımı çıkar, ara bitince tur kaldığı yerden devam eder
      (şu an ara sadece turlar arasında)
- [ ] Kayıt Excel'indeki oturma planını hakem paneline yapıştırma: çift no + lisans numaraları → isimler otomatik,
      kimse masadan numara girmek zorunda kalmaz _(Mesut abinin fikri, "bir dahakine")_

## 🟢 Sonraya bırakılanlar

- [ ] Skor düzeltme kuralı: şu an telefondan girilen skor anında kilitleniyor, sadece hakem düzeltiyor. Seçenekler: masadaki
      4 oyuncu tur bitene kadar / sadece giren telefon / rakip onaylayana kadar (Bridgemate gibi) — 13 Aralık "sonraya bırakalım"
- [ ] Başkası yerine girmeyi engellemek: şu an "ilk seçen alır, yanlışsa hakem bağlantıyı kaldırır". İstenirse hakem onayı / masaya özel QR
- [ ] (İsteğe bağlı) Sunucu tarafı masa kilidi: bir masaya sadece o turda o masadaki oyuncuların telefonları skor yazabilsin
- [ ] Oturma düzeni — Mesut abi: "şimdilik uygulamadan bağımsız Excel ile yaparız". Referans: abinin "Antalya Departaj.xlsm"
      (çoklu grupta BEW2, CEW2, DNS1… diye dağıtıyor); masterpoint toplamına göre dengeli dağıtım mı seri başı mı sorulacak
- [ ] "Kategori otomatik tek" — oturma/departaj konusuyla birlikte konuşulacak
- [ ] Departaj — Mesut abi: "acele değil", şu an Excel ile yapıyorlar
- [ ] Vize listesini sunucuya koymak (KARAR BEKLİYOR): Mesut abi "kişisel veri sayılmaz" diyor. Yapılırsa liste herkese açık
      olmasın; sadece tek numara soran fonksiyon (numara → isim, kategori, puan)
- [ ] Federasyonun indirdiği CSV vize dosyasıyla gerçek deneme (başlık adlarını doğrula)
- [ ] Masalardan lisans (masterpoint) numarası girme işlemi tekrar gelecek; numara yazınca ismin anında görünmesi
      (vize listesinin sunucuya konmasına bağlı)
- [ ] Oyuncu oynadığı boardları, elleri ve sonuçları oynadıkça görsün (Mesut abi Bridgemate videosu attı); el kayıtları
      (PBN/LIN içe aktarma); atak kartı (isteğe bağlı alan) _(BridgeNeta)_
- [ ] **Klavye sorununun kalıcı çözümü** (Tecno telefon) — ayrıntı Teknik notlarda
- [ ] Arayüz yenileme: "yeşil + teklif kutusu" denendi, şimdilik eski görünüm kaldı (yama: tasarim-yesil-teklif-kutusu.patch)
- [ ] İstenirse: çapraz IMP (cross-IMP) seçeneği

## 🔵 Uzun vade

- [ ] Uygulama şifreleme / lisans: her kulübe, satılan her kişiye özel şifre; kulübe özel hakem paneli, lisans süresi, yönetim ekranı
- [ ] Takım maçı (IMP/VP), bireysel turnuva, Lehman, puan ligi
- [ ] Android uygulaması (Capacitor ile Play Store)
- [ ] Tarayıcılarda "Telefona kur" akışını gerçek telefonda tek tek dene: Chrome, telefonun kendi tarayıcısı
      (Xiaomi/Huawei/Honor), Samsung Internet, Firefox, Opera, iPhone Safari. Menü adlarını birebir kontrol et;
      "Chrome'da aç ve kur" Chrome yoksa ne yapıyor; "Ana Ekrana Ekle" tam ekran mı; kurulumdan sonra banner kayboluyor mu
- [ ] 3 çiftlik akşamlar (1,5 masa) için çözüm
- [ ] Oyuncu arama ve oyuncu sayfası: bir oyuncunun tüm turnuvalardaki sonuçları

## 📅 Takvim / kişiler

- Ocak'tan itibaren otelde Perşembe simultane (MC + köprü)
- Üniversitede yeşil masterpointli kulüp turnuvası (Gültekin hocayla konuşulacak)
- Mesut abiden beklenenler: Bricskor'a yüklenmiş isimli bir txt, masterpoint dosyası örneği, federasyon excelleri (mail),
  MC hareket dosyaları (arkadaşı)

## Notlar

- Push'tan sonra Vercel'de yeni kurulum görünmezse: `git commit --allow-empty -m "Vercel'i tetikle"` + `git push`.
- Supabase ücretsiz planda 1 hafta kullanılmayan proje uyutulur; panelden tek tıkla uyandırılır.
- SQL dosyaları sırayla çalıştırılır (en son: 24_eller.sql); hepsi tekrar çalıştırılınca zararsız.
- Ana şifre WhatsApp'ta paylaşıldı ve tahmini kolay → uygun bir zamanda Supabase'de SQL ile güçlüsüyle değiştir.
- Turnuva günü MC sırası: önce MC'de Enter results + Bridgemate ☑ (BMPro.exe sorulursa İptal, BCS uyarısına Evet),
  sonra hakem panelinden köprüyü indir ve **en son indirilen** kopru.cmd'yi çalıştır. .bws'yi OneDrive dışında tutmak daha güvenli.
- Kulüpte gerçek turnuvada paralel deneme yap, hataları ve eksikleri buraya ekle.

## Teknik notlar

**MC "Report contest → Text file"** (Bricskor'a yüklenen; kulüp ayarı: Tab, çift tırnak, nokta, .TXT; deneme3'ten virgüllü .csv örneği):
iki bölüm — sıralama `PrimaryGrouping,Rank,PairId,Table,Direction,TotalScoreMP,TotalPercentage,NrBoards` ve board satırları
`Board,Table,Round,PairId_NS,PairId_EW,Contract,Declarer,Result,Score_NS,Score_EW,MP_NS,MP_EW,Percentage_NS,Percentage_EW`.
İsimli turnuvada isim sütunları var mı, görülmedi.

**MC "Result menu → Export results to → Other location"** (deneme3, 1. tur): `70,1`…`70,0` dosya; her board `71,1,<board>` /
`71,2,-1,-1,<masa-1>,?,0,<sıra>,-1,0…` / sonuçlar / `71,3` `71,3,-1` `71,0`. Sonuç satırı
`72,2,<masa-1>,<0|1>,<masa-1>,<0|1>,1,<K-G skor×100000>,0,1,<seviye>,<koz 0♣1♦2♥3♠4SA>,<0/1X/2XX>,<deklaran 0K1D2G3B>,<löve>,0,0,0,0,`
(her sonuç 0 ve 1 ile iki kez). Bilinmeyen: 71,2'deki 4. alan (ilk masada 1) ve <sıra> (masa×12+n). Çok turlu bir örnek daha gerekli.
MC'ye skor göndermek ("Import results from") ya da MC'den skor almak için kullanılabilir.

**MC "Current standing"**: Outbox'a magiccontest.htm (+ -1…-12.htm) yazar; meta etiketlerinde turnuva bilgisi, `<PRE>` içinde sıralama.

**Köprü (public/kopru.ps1) düzeltmeleri**: MC dolu bir sonucu kendiliğinden değiştirmez; baştan okurken masa/board için ilk satırı alır.
Köprü düzeltmede dosyada tek ve güncel satır bırakır → hakem MC'de eski sonucu siler, doğrusu kendiliğinden gelir.
Hakem bilgisayarının interneti kesilince köprü bekler, bağlantı gelince devam eder. Yapay skorları MC'ye göndermez.

**Yön değiştiren Mitchell** (MC "Expanded Complete Mitchell"): çift en çok oturduğu yöne göre gruplanır, iki yöndeki puanları
toplanır; numaralar tekil, isimler 'NS-n' altında (movement.ts: mixedSides/homeSides/sharedNumbers, standingsFor.ts).

**Klavye sorunu** (12 Aralık, Tecno telefon, kurulu uygulama): "Kimsiniz?" ve hakem şifresi kutusuna odaklanıyor ama hiçbir tuş
olayı gelmiyor (tanı: kd0 bi0 in0, fo1 bl0, çizim≈saniye). İlk denemede yazılıyordu, sonra bozuldu; uygulamayı silip kurmak düzeltmedi,
Chrome'da site verilerini silmek düzeltti → telefonda kalan bir kayıt (localStorage / önbellek / service worker / izin) sebep olabilir.
Şimdilik: listeden dokunarak seçme + "🔧 Uygulamayı sıfırla". Tekrar olursa öncesinde ne yapıldığını not et (QR/kamera izni,
açıkken gelen güncelleme…), aynı telefonda adım adım yeniden üret.

**BridgeNeta** (13 Aralık, bridgeneta.com, kılavuz: bridgeneta.com/kilavuz.html): yerel Wi-Fi'de çalışan Windows sunucusu, mobil skor
girişi masa başı yıllık lisanslı, MC dosyasını okur, Bridgemate ile çalışır. Bizim farkımız: internetten çalışır (sunucu bilgisayar,
Wi-Fi ayarı, kurulum yok), herkese açık sonuç linki, oyuncunun kendi ekranı, tek QR, bir oyuncu = bir telefon, MC köprüsü,
otomatik tur/ara, bitince 7 gün düzeltme, ücretsiz.

## Tamamlananlar

- [x] Güncelleme (14 Aralık): açılışta version.json kontrolü → "Yeni güncelleme var / Güncelle" penceresi; "Daha sonra" denirse
      üstte kapanmayan uyarı şeridi; sürüm yazısının yanında "Güncellemeleri denetle"; döngüye girmez ("tamamlanamadı" şeridi)

**Temel**
- [x] Puan hesaplama motoru + skor hesaplayıcı; matchpoint ve sıralama; IMP (Butler/datum); varsayılan MP, düğme "MP | IMP"
- [x] MP hesabı MC ile birebir: düz Mitchell (deneme3, 48 sonuç) ve yön değiştiren Mitchell (deneme4) — mcCompare testleri
- [x] Hareketler: Mitchell, Skip/Relay Mitchell, Howell 4–20 çift, sabit masalar (36 boarda kadar), kısaltılmış; hareket listesi
- [x] Eksik çift (K-G ya da D-B), geç gelen çift (14_bye.sql)
- [x] Hakem kararları: yapay skor (A+/A/A−, Neuberg), bölünmüş skor, ceza (15_hakem_karari.sql)
- [x] Oyuncu isimleri ve birden fazla kategori; aynı oyuncu iki çiftte olamaz
- [x] Çoklu cihaz (Supabase), canlı güncelleme, internetsizken bekletme; PWA, "Yeni sürüm hazır · Yenile"
- [x] Kulüp arşivi, 24 saatte kilit, sonuç linki, arşivde arama; yönetici parolası + güvenlik sorusu
- [x] Her tarayıcıda "Telefona kur", uygulama içi tarayıcı algılama, kurulum QR'ı; "🔧 Uygulamayı sıfırla"

**Magic Contest**
- [x] .bws'den hareket ve isim içe aktarma (03.12 gerçek MC ile ✓); yön değiştiren Mitchell doğru gruplanıyor (13.12 ✓)
- [x] Köprü: skorlar canlı olarak MC'ye (03.12 ve 13.12 gerçek MC ile ✓)

**Hakem paneli**
- [x] Kurulum, vize listesi (sadece hakem bilgisayarında; .xlsx/.xlsm, HTML ".xls", .csv/.txt), kayıtlı oyuncular
- [x] Canlı kontrol: masa × board tablosu, sıralama (MP puanı + %), düzeltme, tur süresi
- [x] Otomatik tur geçişi, planlı ara ve "Şimdi ara ver" (SQL 17); büyük ekran: sıralama + sağda tur / kalan tur / saat
- [x] Çıktılar: sonuç listesi (+kategoriler), board frekans tabloları, çift skor kartları, masa yön kartları; Excel, .txt, PDF
- [x] Telefondan kurulan turnuvayı başka cihazda açma: liste ya da "Kodla aç"; PIN ya da hakem kodu (SQL 18)
- [x] Turnuva bittikten sonra 7 gün hakem düzeltmesi; bitmiş turnuva başka cihazda açılabilir (SQL 19)

**Oyuncu tarafı (12–13 Aralık deneme geri dönüşleri)**
- [x] Tek QR / tek kod: oyuncu listeden kendini seçer, masasına yönlendirilir; turnuvada adı olmayan giremez; uygulama içi QR okuyucu
- [x] Bir oyuncu = bir telefon (SQL 16); hakem bağlantıyı kaldırabilir
- [x] İlk girilen skor geçerli, sonra sadece hakem değiştirir; ikinci telefona uyarı
- [x] Oyuncu hakemin turuna göre plandaki masaya kilitlenir, tur değişince masa kendiliğinden değişir; eksik skor uyarısı
- [x] Board ekranında zon çizimi, büyük PAS düğmesi; tur listesinde renk yok; oyunculardan Arşiv sekmesi kalktı
- [x] Howell'de "telefon kimde kalacak" sorunu tek QR ile çözüldü (her oyuncu kendi telefonuyla kendi çiftini takip eder)

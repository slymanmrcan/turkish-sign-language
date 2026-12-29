# Geliştirme fazları

[Kanban](../KANBAN.md) · [Ajan rehberi](../AGENTS.md) · [Veri rehberi](../SIGNS.md)

Her satır ayrı teslim edilebilen bir karttır. “Önkoşul” sütunu hangi işlerin bağımsız yürüyebileceğini gösterir. Faz numarası normal geliştirme sırasıdır. Model bekleniyorsa önkoşulları karşılanan F3-1 veya F4-1 gibi kartlar öne alınabilir. Canlı model kontrolü F6'da zorunludur.

## F0

**Veri ve iş akışı.** Amaç, bir ajanın sohbet geçmişi olmadan yerel veriyi denetleyip sıradaki işi bulabilmesidir.

| Kart | Önkoşul | Teslim ve kabul ölçütü |
| --- | --- | --- |
| F0-1 | Yok | İki v1 şeması, üç sentetik işaret, iki sentetik el şekli ve [SIGNS.md](../SIGNS.md) birbiriyle uyumlu. Temas örneğinde son iki hedef aynı noktada. |
| F0-2 | F0-1 | README, AGENTS, Kanban ve faz planı birbirine bağlı. Her kart panoda bir kez geçiyor. Sıradaki kart, engel, kontrol kanıtı ve başlangıç komutları bulunabiliyor. |
| F0-3 | F0-1 | Temiz kurulumdan sonra `npm run validate` ve `npm test` geçiyor. Bozuk JSON, şema ihlali, dosya adı, bilinmeyen el şekli ve paralel yön hataları ilgili dosyayı gösteriyor ve başarısız çıkış kodu üretiyor. |

## F1

**Tarayıcı ve avatar.** Önce statik uygulamayı çalıştır, sonra modeli bağla.

| Kart | Önkoşul | Teslim ve kabul ölçütü |
| --- | --- | --- |
| F1-1 | F0-2, F0-3 | Vite ve TypeScript kur. `index.html`, `src/main.ts`, `src/style.css` ve `tsconfig.json` ekle. `npm run dev` ile tarayıcıda sayfa açılıyor, `npm run typecheck` ve `npm run build` geçiyor, örnek JSON'lar çıktıda okunabiliyor. README komutlarını güncelle. |
| F1-2 | F1-1 | three.js sahnesi ve `@pixiv/three-vrm` yükleyicisi `public/avatar.vrm` dosyasını istiyor. Yeniden boyutlandırma çalışıyor. Eksik veya geçersiz VRM görünür hata veriyor, sayfa kullanılabilir kalıyor. |
| F1-3 | F1-2, avatar dosyası | Gerçek VRM önden kadrajda, iki el görünür. Sağ ve sol kol, parmak kemikleri ve ifade desteği denetlenmiş. Eksik özellikler ile model üzerinde denenemeyen hareketler kaydedilmiş. |

## F2

**Tek poz ve iki el teması.** Önce tek bir kareyi çöz. Animasyonu F3'e bırak.

| Kart | Önkoşul | Teslim ve kabul ölçütü |
| --- | --- | --- |
| F2-1 | F1-2 | `src/avatar/anchors.ts` ve `hand.ts` v1 konum, yön ve eklem tanımlarını uyguluyor. İki farklı omuz genişliğiyle ölçek, sağ ve sol ayrımı, el şekli değişimi ve kamera bağımsızlığı test edilmiş. |
| F2-2 | F2-1 | `arm-ik.ts` iki kemikli IK ile bileği hedefe götürüyor. Kol uzunlukları korunuyor. Yakın, uzak ve tam uzanma durumlarında sayısal taşma veya ani dirsek ters dönüşü yok. Erişim dışı hedefte uyarı üretiliyor. |
| F2-3 | F2-2 | Parmak pozu ve yöneliminden seçilen el noktasının bileğe uzaklığı hesaplanıyor. [Temas örneğinin](../public/signs/test_temas.json) son karesinde iki işaret parmağı aynı ulaşılabilir hedefi tutuyor. `face.ts` ifade ağırlıklarını uyguluyor, `{}` nötre dönüyor. Model yoksa sentetik kemik testini kaydet ve görsel doğrulamayı F6-1'e bırak. |

## F3

**Zaman ve geçişler.** Aynı zaman konumu, oynatma hızından bağımsız olarak aynı pozu üretmeli.

| Kart | Önkoşul | Teslim ve kabul ölçütü |
| --- | --- | --- |
| F3-1 | F1-1 | `timeline.ts` ilk poza geçişi, bekleme karesini ve son karede durmayı testlerle kapsıyor. `test_temas` için 500 ms ilk hedef, 1200 ms ikinci hedef. Geri sarma ve farklı kare hızları aynı zamanda aynı sonucu veriyor. |
| F3-2 | F3-1, F2-3 | `player.ts` başlatma, duraklatma ve sürdürmeyi yönetiyor. İki elin konum, rotasyon, parmak ve yüz geçişleri yumuşak. `test_hareket` ikinci geçişinde sol el sabit. `test_iki_el` iki eli bağımsız hareket ettiriyor. |

## F4

**Metin ve heceleme.** Eksik veri ile hatalı dosyayı kullanıcıya ayırt edilebilir biçimde bildir.

| Kart | Önkoşul | Teslim ve kabul ölçütü |
| --- | --- | --- |
| F4-1 | F1-1 | `dictionary.ts` kelime kaydına öncelik veriyor. Kelime yoksa harfleri sırayla arıyor. Türkçe `I/ı`, `İ/i`, Unicode normalizasyonu, boşluk, eksik harf ve bozuk kayıt testleri geçiyor. Test kayıtlarını bellekte tut. |
| F4-2 | F4-1, F3-2 | Metin alanından `test_hareket test_temas` sırasıyla oynuyor. Eksik harf ekranda belirtiliyor, sonraki kayıt oynuyor. Yeni oynatma komutu önceki kuyruğu durduruyor. |

## Avatar tasarımı

| Kart | Önkoşul | Teslim ve kabul ölçütü |
| --- | --- | --- |
| A1 | F3-2 | [Emre ve Zeynep](../avatar-tasarim/README.md) ayrı önizlemede seçilebiliyor ve örnekleri oynatabiliyor. |
| A2 | A1, F4-2 | Ana uygulamada Emre ve Zeynep seçilebiliyor. İki modelde de örnekler ve metin oynatılıyor. Model değişince önceki oynatma duruyor. Üretim derlemesi yerel modelleri içeriyor. |

## F5

**İşaret editörü.** Düzenleme sırasında geçerli son pozu koru.

| Kart | Önkoşul | Teslim ve kabul ölçütü |
| --- | --- | --- |
| F5-1 | F3-2 | JSON alanında geçerli değişiklik anında önizleniyor. Bozuk JSON, bilinmeyen şekil veya geçersiz yön hatanın yerini gösteriyor, son geçerli önizleme korunuyor. Aynı girdiler CLI ile aynı doğrulama sonucunu veriyor. |
| F5-2 | F5-1 | Kare seçimi, zaman çubuğu, döngü, yavaşlatma ve kamera döndürme çalışıyor. 0,5× hızda 1200 ms hareket 2400 ms sürüyor. Kamera sıfırlanınca poz değişmiyor. İndirilen JSON tekrar açılabiliyor. |

## F6

**Kabul ve statik çıktı.** Denenen model, tarayıcı, komutlar ve açık sorunları Kanban devir notuna yaz.

| Kart | Önkoşul | Teslim ve kabul ölçütü |
| --- | --- | --- |
| F6-1 | F1-3, F4-2, F5-2 | Üç örneği gerçek modelde önden ve yandan, normal ve yavaş hızda dene. Parmak ucu aralığını, el kesişmesini, dirsek sürekliliğini ve nötr yüze dönüşü kontrol et. Sözlük uyarısını ve editörde hata sonrası toparlanmayı doğrula. |
| F6-2 | F6-1 | Temiz kurulumda doğrulama, test, tür kontrolü ve derleme geçiyor. Yerel statik sunucudan üretim çıktısını aç. Model ve JSON yollarını, yenileme sonrası yüklemeyi ve backend gerektirmeden oynatmayı kontrol et. README ve SIGNS.md güncel. |

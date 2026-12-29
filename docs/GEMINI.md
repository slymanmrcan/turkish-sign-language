# TİD oynatıcısı için işaret verisi üret

Türk İşaret Dili (TİD) kullanan bir 3B avatar için V1 JSON hareket kayıtları hazırla. Yalnızca aşağıda tanımlanan veri dosyalarını üret. Uygulama kodunu, şemayı ve el şekillerini değiştirme.

## Bu parti

Ayrıca bir kelime listesi verdiysem onu kullan. Vermediysem aşağıdaki beş adayla başla. Parantez içindeki sayılar [MEB Türk İşaret Dili Sözlüğü](https://orgm.meb.gov.tr/icdep/content/upload/catalogs/turk-isaret-dili-sozlugu-20211219170540.pdf) dosyasının PDF sayfa numaralarıdır.

- `alçak` (37, yerden yüksekliği az)
- `çocuk` (154)
- `ileri` (294, yön)
- `kısa` (358, uzunluk)
- `yukarı` (684, yön)

## Önce kaynağı incele

1. Her kelime için verdiğim güvenilir TİD kaynağını veya MEB sözlüğündeki ilgili maddeyi aç. Fotoğrafı, okları, el şekli detayını ve tarifi birlikte incele. Video verdiysem ilgili zaman aralığını izle. Birden fazla varyant varsa birini seç ve açıkça belirt.
2. El tarafı, parmaklar, konum, avuç yönü, hareket yolu, tekrar, temas ve gerekli mimikleri kaynaktan belirle. Başka bir işaret dilinden veya Türkçe kelimenin çağrışımından hareket türetme. Referans görseline ya da videoya erişemiyorsan bunu belirt ve ilgili dosyayı iste.
3. Kaynak belirsizse, gereken el şekli yoksa veya ayırt edici bir baş, gövde ya da yüz hareketi V1 ile temsil edilemiyorsa kelimeyi atla. Eksik bilgiyi raporla. Sayıyı doldurmak için kayıt uydurma. Ekteki örnekler yalnızca format ve avatar ölçeği içindir.

## Dosya kuralları

- Her kelimeyi ayrı bir `public/signs/<kelime>.json` dosyası olarak teslim et. Adı Türkçe küçük harfle NFC biçiminde yaz. Türkçe karakterleri koru. Çok sözcüklü tek bir sözlük maddesinde boşluk yerine alt çizgi kullan. `name`, dosyanın uzantısız adıyla aynı olmalı. `test_` ve `harf_` adlarını kullanma. Mevcut kayıtların üstüne yazma.
- Kök nesne yalnızca `version` (1), `name` ve boş olmayan `keyframes` dizisini içerir. Her karede pozitif milisaniye cinsinden `duration`, eksiksiz `right` ve `left` nesneleri ile `face` nesnesi bulunur. Her el yalnızca `shape`, `position`, `palm`, `fingers` içerir. `position` yalnızca `anchor`, `offset`, `point` içerir.
- Taraflar avatarın kendi sağı ve soludur. Bütün vektörler üç sonlu sayıdan oluşur. `offset` sırası [sağ, yukarı, ileri] ve birimi omuz genişliğidir. İleri yön vücuttan uzaklaşır. `point` hedefe yerleşecek el noktasıdır. Parmak temasında ilgili ucu hedefle. İki el birbirine değecekse iki temas noktasına aynı vücut hedefini ver.
- `anchor` için yalnızca hips, chest, neck, chin, mouth, nose, forehead, head, leftShoulder, rightShoulder, leftCheek, rightCheek kullan. `point` için yalnızca wrist, palmCenter, thumbTip, indexTip, middleTip, ringTip, littleTip kullan.
- `palm` avuç içinin baktığı yönü, `fingers` bilekten orta parmak köküne uzanan yönü verir. Sıfır, paralel veya zıt vektör çifti verme. Mümkünse dik yönler kullan.
- `face` nötrken `{}` olur. Kaynağın gerektirdiği ve avatarın desteklediği bir ifade varsa 0 ile 1 arasında ağırlık kullan. Kaynakta olmayan mimikler ekleme.
- Her süre bir önceki pozdan hedefe geçiştir. Tek pozlu kayıtta da hareketi yeniden oynatabilmek için yaklaşma ve hedef pozlarını ayır. Beklemeyi aynı pozu tekrarlayarak belirt. Eğri hareket ve tekrarları ara karelerle göster. Sabit elin tüm değerlerini her karede koru. Tek el kullanıldığında boşta kalan el için mevcut örneğin rahat pozunu kullanabilirsin.

## Ortak el şekilleri

Sağ el için aşağıdaki köke `_sag`, sol el için `_sol` ekle. Örneğin `isaret_sag` ve `rahat_sol`. Bunlar teknik poz adlarıdır. Harf veya kelime anlamı yükleme.

| Kök | Parmak pozu |
| --- | --- |
| duz | Düz, bitişik parmaklar |
| basparmak_acik | Dört parmak düz ve bitişik, başparmak ayrı |
| acik | Parmaklar açık, aralıklı |
| isaret | Yalnız işaret parmağı uzatılmış |
| l | Başparmak ve işaret parmağı açık |
| v | İşaret ve orta parmak açık, ayrık |
| iki_bitisik | İşaret ve orta parmak açık, bitişik |
| basparmak | Yalnız başparmak açık |
| bas_serce | Başparmak ve serçe parmak açık |
| rahat | Boştaki elin dinlenme pozu |

## Biçim örneği

Bu tek kare mevcut `merhaba.json` dosyasının ilk karesidir. Yeni bir kelime için bu hareketi kopyalama.

```json
{
  "version": 1,
  "name": "merhaba",
  "keyframes": [
    {
      "duration": 480,
      "right": {
        "shape": "duz_sag",
        "position": { "anchor": "chest", "offset": [0.58, 0.91, 0.77], "point": "palmCenter" },
        "palm": [-0.44, -0.85, -0.3],
        "fingers": [-0.82, 0.55, -0.03]
      },
      "left": {
        "shape": "rahat_sol",
        "position": { "anchor": "hips", "offset": [-0.65, -0.15, 0.26], "point": "wrist" },
        "palm": [1, 0, -0.15],
        "fingers": [0, -1, 0.2]
      },
      "face": {}
    }
  ]
}
```

## Teslim ve kontrol

1. Ekte `SIGNS.md`, `schemas/sign.schema.json`, `schemas/handshapes.schema.json` ve `public/handshapes.json` varsa bunları esas al. Dosya adlarını, her karede iki elin alanlarını, yönleri, şekil anahtarlarını ve süreleri denetle. Projede çalışabiliyorsan `npm run validate` ve `npm test` çalıştır. Çalıştıramadığın kontrolleri belirt.
2. Ürettiğin her kaydı indirilebilir ayrı JSON dosyası olarak ver. Bu mümkün değilse dosya adını başlık yapıp altına yalnızca geçerli JSON içeren ayrı bir kod bloğu koy. Yorum, sonda virgül, ek alan veya açıklama koyma.
3. JSON dışında kısa bir tablo ver. Her satırda kelime, anlam veya varyant, kaynak bağlantısı, sayfa veya zaman aralığı, seçilen el şekilleri, tahmini süre ve kontrol gerektiren noktalar bulunsun. Atlanan kelimeler için gerekçeyi yaz. Sayısal avatar ayarlarının tahmin olduğunu açıkça belirt. TİD kullanıcısı incelemeden dilsel onay, gerçek avatarı kontrol etmeden temas doğrulaması iddiasında bulunma.

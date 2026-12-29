# Üçüncü Parti Varlıklar ve Kaynak Bildirimi

Bu depodaki kaynak kodları ve 3B işaret poz tanımları (`public/signs/*.json`, `public/handshapes.json`) [MIT Lisansı](LICENSE) ile lisanslanmıştır. Depoda yer alan üçüncü parti 3B modeller ve başvurulan dil kaynakları aşağıda ayrıca belgelenir.

## 3B Avatar Modelleri (VRM)

- **`public/avatar.vrm` (Klasik / `HairSample_Male`):** [VRoid Studio örnek modeli](https://github.com/madjin/vrm-samples/blob/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/HairSample_Male.vrm) olup [pixiv kullanım koşullarına](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use) ve modelin kendi lisans alanına göre **[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)** kapsamındadır.
- **`avatar-tasarim/emre.vrm` ve `avatar-tasarim/zeynep.vrm`:** CC0 kapsamındaki `HairSample_Male` modelinden türetilmiştir; saç, yüz, göz ve üst giysi düzenlenmiş, iskelet ve ifade eşlemeleri korunmuştur.

## Dil ve Sözlük Kaynakları

- **MEB *Türk İşaret Dili Sözlüğü*:** [ORGM / MEB PDF](https://orgm.meb.gov.tr/icdep/content/upload/catalogs/turk-isaret-dili-sozlugu-20211219170540.pdf) yalnızca dilbilimsel hareket referansı olarak kullanılmıştır. Bu depoda PDF'in ham metni, fotoğrafları veya görselleri dağıtılmaz; yalnızca avatar iskeleti için özgün olarak oluşturulan sayısal V1 poz verileri yer alır.
- **TİD Parmak Alfabesi:** Geleneksel çift elli Türk İşaret Dili alfabesi referansı olarak [Wikimedia Commons TİD Alfabesi panosu](https://commons.wikimedia.org/wiki/File:Turkish_Sign_Language_Alphabet.png) ve MEB el şekilleri sayfası incelenmiştir.
- **Önemli not:** Mevcut kayıtların çoğu `taslak` veya `görsel-kontrol` durumundadır; TİD kullanıcılarıyla anlaşılabilirlik doğrulaması topluluk katkısıyla sürmektedir. Durum tablosu [docs/SOZLUK.md](docs/SOZLUK.md) dosyasındadır.

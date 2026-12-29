# Türk İşaret Dili (TİD) 3B Oynatıcısı

[![CI](https://github.com/slymanmrcan/turkish-sign-language/actions/workflows/ci.yml/badge.svg)](https://github.com/slymanmrcan/turkish-sign-language/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/slymanmrcan/turkish-sign-language/actions/workflows/pages.yml/badge.svg)](https://github.com/slymanmrcan/turkish-sign-language/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> **Canlı demo:** https://slymanmrcan.github.io/turkish-sign-language/
>
> Browser-based 3D Turkish Sign Language (TİD) VRM avatar player, live JSON pose editor, and open sign dictionary — built with Vite, TypeScript, three.js, and `@pixiv/three-vrm` (no backend, no video files).

Tarayıcıda bir avatar seçip işaretleri tek tek veya metindeki sırayla oynatabilirsiniz. İki yüz on altı kelime [MEB sözlüğünden uyarlandı](docs/SOZLUK.md), yirmi dokuz harflik [TİD parmak alfabesi](docs/SOZLUK.md#6-tİd-parmak-alfabesi-29-harf) (`harf_a`…`harf_z`) bilinmeyen kelimeleri hecelemek için eklendi. Üç sentetik kayıt hareket testleri içindir. Vite ve TypeScript ile çalışan uygulama backend ve video kullanmaz.

## Nereden başlamalı?

| Amaç | İlk dosya |
| --- | --- |
| Projeye katkı sağlamak ve PR açmak | [Katkı rehberi (CONTRIBUTING.md)](CONTRIBUTING.md) |
| Yeni bir ajan oturumu başlatmak | [AGENTS.md](AGENTS.md) |
| Sözlük kayıtlarını, üretim akışını ve sıradaki partileri görmek | [Sözlük kayıt defteri](docs/SOZLUK.md) |
| Gemini ile yeni kelime hazırlamak | [Kopyalanabilir prompt](docs/GEMINI.md) · [Dosyayı ekleme](SIGNS.md#yeni-kelimeyi-görünür-yapma) |
| Devam eden işi ve engelleri görmek | [Kanban ve devir notu](KANBAN.md#devir) |
| Bir kartın önkoşulunu ve kabul ölçütünü bulmak | [Faz planı](docs/PHASES.md) |
| Emre ve Zeynep'i denemek | [Avatar seçimi](#avatar-önizlemesi) · [Metin oynatma](#metin-oynatma) |
| Bir pozu düzenleyip hemen görmek | [Canlı JSON editörü](#canlı-json-editörü) |
| İşaret eklemek veya düzenlemek | [SIGNS.md](SIGNS.md) |
| Veri biçimini incelemek | [İşaret şeması](schemas/sign.schema.json) · [El şekli şeması](schemas/handshapes.schema.json) |

## Yerel çalıştırma

Node.js ve npm ile proje kökünde çalıştırın. Vite, Node.js 20 serisinde 20.19 ve üstünü, 22.12'den itibaren tüm sürümleri destekler. Örnek dosyaları açmak için avatar gerekmez.

```sh
npm ci
npm run dev
```

`npm ci` bağımlılıkları kilit dosyasından kurar. Vite'ın terminalde gösterdiği yerel adresi tarayıcıda açın ve **İlk 5 kelimeyi oynat** düğmesine basın. Tek bir işareti izlemek için **Sözlük** bölümünde kelimeyi seçin.

### Sözlük

**Kelime ara** alanına bir adın tamamını veya bir kısmını yazın. Türkçe büyük ve küçük harfler eşleşir. Enter ilk sonucu oynatır. Beşten fazla sonuç varsa oklarla sayfa değiştirin. Tanıtım düğmesi en fazla ilk beş kaydı oynatır.

Vite `public/signs/` klasöründeki kelime adlarını otomatik listeler. Sayfaya tüm hareketlerin verisi gömülmez. Yeni bir [işaret eklediğinizde](SIGNS.md#yeni-kelimeyi-görünür-yapma) geliştirme sayfasını yenileyin. Statik çıktı için yeniden derleyin. El şekilleri ve son kullanılan 128 geçerli işaret sayfada bellekte tutulur. Sayfa yenilendiğinde önbellek ve editör taslakları temizlenir.

### Avatar önizlemesi

Sayfa **Emre** ile **Merhaba** pozunda açılır. Üstteki düğmelerden **Zeynep** veya **Klasik** (HairSample_Male) seçebilirsiniz. Avatar değişince oynatma durur. Seçim kaydedilmez.

Avatar için WebGL 2 destekleyen bir tarayıcı gerekir. Oynatma sırasında kelimeyi avatarın altında ve listede takip edebilirsiniz. **Duraklat** ve **Sürdür** aynı zaman konumunu korur. Son pozda **Tekrar oynat** kullanılabilir. Alt çubuktaki **zaman çubuğuyla** istediğiniz ana atlayabilir, **hız seçiciden** (`0,25×`, `0,5×`, `1×`, `1,5×`) oynatmayı yavaşlatıp hızlandırabilir ve **Döngü** düğmesiyle hareketi sürekli tekrarlayabilirsiniz.

Sahnenin sol üstündeki **Ön**, **Çapraz**, **Sağ** ve **Sol** düğmeleriyle avatarı farklı açılardan izleyebilir veya sahne üzerinde sürükleyip yakınlaştırabilirsiniz. **Ön** düğmesi kamerayı avatar pozunu bozmadan sıfırlar.

**Geliştirici araçları** bölümünde sentetik örnekleri, düzenleyiciyi ve dosya bağlantılarını bulabilirsiniz. **Kare 1 / 2…** düğmeleri oynatmayı seçilen hedefte durdurur. **İndir** ile geçerli JSON taslağını kaydedip **Aç** ile yeniden yükleyebilirsiniz. Menüden **Parmak ucu teması** seçip **Tekrar oynat** düğmesine basın. Parmaklar ayrılır ve normal hızda 1,20 saniye, 0,5× hızda 2,40 saniye sonra tekrar buluşur. **Başlangıç pozu** avatarı tam boy ve nötr gösterir.

### Metin oynatma

1. **İlk 5 kelimeyi oynat** ile `merhaba ben sen biz siz` sırasını normal hızda 6,72 saniyede izleyebilirsiniz. Farklı bir sıra için **Kendi sıranı oluştur** bölümünü açın. Örneğin `merhaba sen` yazıp **Metni oynat** düğmesine basın.
2. İşaret adlarını `.json` uzantısı olmadan boşluk veya satır sonuyla ayırın. Sözlükte kaydı olmayan kelimeler `harf_<harf>.json` kayıtlarıyla otomatik hecelenir; alfabede yer almayan karakterler (ör. `w`, `x`, noktalama) [sözlük uyarısında](SIGNS.md#sözlükte-arama-ve-heceleme) ayrı bildirilir ve sonraki hareket yine oynar.
3. **Duraklat**, **Sürdür** ve **Tekrar oynat** tüm sırayı kontrol eder. Metni düzenledikten sonra **Metni oynat** ile yeni sırayı başlatın. Önceki arama ve oynatma durur.

Oynatıcı kelimeleri girilen sırayla gösterir. Türkçe cümleleri TİD dilbilgisine çevirmez. Kelime ve parmak alfabesi kayıtlarının anlaşılabilirliği henüz TİD kullanıcılarıyla sınanmadı.

### Canlı JSON editörü

1. **Geliştirici araçları** bölümünü açın. Menüden **Parmak ucu teması** örneğini seçin. İlk açılışta örneğin son pozunu görürsünüz.
2. İlk karede sağ elin `offset` değerini `[0.25, 0, 0.6]` yerine `[0.45, 0.52, 0.5]` yapın. Avatar anında düzenlenen kareye geçer. **Sürdür** ile buradan devam edin. Taslağın tamamını izlemek için son kareyi seçip **Tekrar oynat** düğmesine basın.
3. Hata olursa son geçerli poz korunur. Satır ve sütun bilgisine basarak ilk hataya gidin. Düzelttiğinizde önizleme kendiliğinden güncellenir.

Her örneğin [taslağı](SIGNS.md#editörde-deneme) paneli kapatırken veya avatar değiştirirken korunur. **Sıfırla** yalnızca açık örneği özgün haline döndürür. Sayfayı yenilemek tüm taslakları siler. Kaynak dosyalar ve metin oynatmada kullanılan sözlük değişmez.

### Model dosyaları

[Emre ve Zeynep](avatar-tasarim/README.md) için `avatar-tasarim/` altındaki VRM dosyaları ve bu dosyalardan alınan PNG portreleri kullanılır. Vite bunları üretimde `dist/assets/` altına ekler. Ayrı tasarım önizlemesinde hareketleri yavaşlatmak veya yüze yaklaşmak için geliştirme adresine `/avatar-tasarim/onizleme.html` ekleyin.

Ana oynatıcı, parmakların görünmesi için Emre ve Zeynep'in manşetlerini 7 cm, birlikte gelen Klasik avatarın manşetlerini 9 cm geri çeker. Bu ayar yalnızca yükleme sırasında uygulanır. VRM dosyaları değişmez.

Projede [VRoid Studio HairSample_Male](https://github.com/madjin/vrm-samples/blob/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta/HairSample_Male.vrm) bulunur. [pixiv'in koşulları](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use) ve dosyanın kendi lisans alanı bu modeli [CC0](https://creativecommons.org/publicdomain/zero/1.0/) olarak belirtir. VRM 0.x dosyası (18,5 MB) değiştirilmeden `public/avatar.vrm` adıyla kaydedildi.

Uygulama yalnızca seçilen yerel modeli `@pixiv/three-vrm` ile yükler. Klasik model için `public/avatar.vrm` dosyasını değiştirebilirsiniz. Kaynakları gömülü, iki kolu ve her parmakta üç eklemi tanımlı, `happy` ifadesini destekleyen bir VRM seçin. El şekillerinin bükülme yönünü yeni modelde tekrar kontrol edin. Dosya tarayıcıya sunulur ve derlemede `dist/avatar.vrm` yoluna kopyalanır. Paylaşmadan önce modelin dağıtım koşullarını kontrol edin.

Model yüklenemezse önizlemede hata görünür. Başka bir avatar seçin veya dosyayı düzelttikten sonra **Yeniden dene** düğmesine basın. Örnek JSON bağlantıları hata sırasında da çalışır. Üretim çıktısına modeli dahil etmek için dosyayı ekledikten sonra yeniden derleyin.

## Doğrulama ve derleme

```sh
npm run validate
npm run check:rig
npm test
npm run typecheck
npm run build
```

`npm run validate` işaretleri ve el şekillerini denetler. `npm run check:rig` yerel VRM modellerinde 10 ms adımlı oynatma simülasyonu yaparak IK erişim uyarısı, eksik eklem, gövde yüzeyine gömülme (`>12 mm`), bilek bükülme açısı (`>95°`), `palm`/`fingers` diklik sapması (`>20°`), gövde önü mesafesi ve çift elli işaretlerde el arası boşluğu raporlar (`node scripts/check-rig.mjs <kelime>` ile tek kelime, `--only-warnings` ile yalnızca uyarılı kayıtlar sınanabilir). `npm test` veri doğrulamayı, avatar yükleme hatalarını, vücut referanslarını, el pozlarını, kolun erişim sınırlarını, parmak temasını, yüz ifadelerini, zaman çizelgesini, oynatmayı ve [Türkçe sözlük aramasını](SIGNS.md#sözlükte-arama-ve-heceleme) sınar. [Editör testleri](tests/editor.test.mjs) aynı verileri komut satırında ve editörde karşılaştırır. Poz, oynatma ve heceleme testleri bellekte çalışır ve model dosyası gerektirmez. `npm run typecheck` TypeScript türlerini denetler. `npm run build` statik uygulamayı `dist/` dizinine derler; kaynak dosyaları koruyarak HTML, JS, CSS, JSON ve VRM çıktılarının yanına kayıpsız `.gz` ve `.br` dosyaları ekler. Örnekler `dist/signs/` altında, el şekilleri `dist/handshapes.json` dosyasında bulunur.

### Statik çıktıyı yerelde deneme

Temiz bir kopyada önce `npm ci` çalıştırın, ardından yukarıdaki doğrulama ve derleme adımlarını uygulayın. Üç sentetik örneği de iskelet kontrolüne katmak için `npm run check:rig -- --all` kullanın.

Varsayılan derleme site kökünden sunulur. Python 3 ile proje dizininden yalnızca `dist/` klasörünü açabilirsiniz.

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

[Yerel önizlemede](http://127.0.0.1:4173/) ilk beş kelimeyi oynatın. Zeynep ve Klasik'e geçip `içmek` ve `üç` gibi Türkçe karakter içeren kayıtları deneyin. Sayfayı yenilediğinizde Emre ve Merhaba tekrar yüklenir. Sunucuyu **Ctrl+C** ile kapatın.

Statik sunucuya `dist/` içindeki `index.html`, `assets/`, `avatar.vrm`, `handshapes.json` ve `signs/` öğelerini dizin yapısını koruyarak kopyalayın. Ön-sıkıştırmayı (`gzip_static`, `brotli_static` veya CDN eşdeğeri) destekleyen sunucular aynı dizindeki `.gz` ve `.br` dosyalarını doğrudan kullanabilir; desteklemeyen sunucular özgün dosyaları ek ayar gerektirmeden sunar. `assets/` altındaki içerik özetli dosyalar uzun süreli HTTP önbelleğiyle, değiştirilebilir `index.html`, `avatar.vrm`, `handshapes.json` ve `signs/` dosyaları ise yeniden doğrulamayla (`must-revalidate`) sunulabilir. `.DS_Store` gibi sistem dosyalarını dışarıda bırakın. Uygulama ayrı bir API sunucusu gerektirmez.

### Docker Compose ile çalıştırma

Çok aşamalı `Dockerfile`, Node.js 22 üzerinde doğrulama, tür kontrolü ve üretim derlemesini çalıştırıp statik çıktıyı `nginx:alpine` ile sunar (`gzip_static` açık, `/assets/` için uzun süreli `immutable` önbellek, kök ve sözlük dosyaları için `no-cache`).

```sh
docker compose up -d --build
```

Varsayılan adres `http://localhost:8080` portudur. Makinenizde `8080` doluysa farklı bir port seçebilirsiniz:

```sh
PORT=4173 docker compose up -d --build
```

Servisi durdurmak için `docker compose down` çalıştırın.

## Mevcut dosyalar

```text
.
├── index.html
├── vite.config.mjs
├── avatar-tasarim/
├── src/
│   ├── avatar/
│   │   ├── anchors.ts
│   │   ├── arm-ik.ts
│   │   ├── avatar.ts
│   │   ├── face.ts
│   │   └── hand.ts
│   ├── editor/
│   │   └── editor.ts
│   ├── player/
│   │   ├── catalog.js
│   │   ├── dictionary.ts
│   │   ├── player.ts
│   │   └── timeline.ts
│   ├── main.ts
│   ├── sign-validation.js
│   ├── style.css
│   └── types.ts
├── tsconfig.json
├── public/
│   ├── avatar.vrm
│   ├── handshapes.json
│   └── signs/                # 216 MEB sözlük kaydı + 29 TİD harf kaydı (harf_*) + 3 sentetik test kaydı
├── schemas/
│   ├── handshapes.schema.json
│   └── sign.schema.json
├── scripts/
│   ├── check-rig.mjs
│   └── validate.mjs
├── tests/
│   ├── arm-ik.test.mjs
│   ├── avatar.test.mjs
│   ├── catalog.test.mjs
│   ├── dictionary.test.mjs
│   ├── editor.test.mjs
│   ├── hand.test.mjs
│   ├── player.test.mjs
│   ├── pose.test.mjs
│   ├── rig.mjs
│   ├── timeline.test.mjs
│   └── validate.test.mjs
├── docs/
│   ├── GEMINI.md
│   ├── PHASES.md
│   └── SOZLUK.md
├── AGENTS.md
├── compose.yaml
├── Dockerfile
├── KANBAN.md
├── nginx.conf
├── package.json
├── package-lock.json
├── README.md
└── SIGNS.md
```

İki elin temas hedefini incelemek için [test_temas.json](public/signs/test_temas.json) dosyasının ikinci karesindeki `right.position` ile `left.position` alanlarını karşılaştırın. İki işaret parmağı aynı noktayı hedefler.

## Katkıda bulunma ve yol haritası

Yeni kelime eklemek, mevcut işaretleri düzeltmek, TİD anlaşılabilirliğini doğrulamak veya motoru iyileştirmek için [CONTRIBUTING.md](CONTRIBUTING.md) rehberine göz atın.

- **Mevcut sürüm (`v0.1`):** 216 kelime + 29 harflik parmak alfabesi, 51 ortak el şekli, 3 VRM avatar, canlı JSON editörü ve otomatik 3-VRM kalite denetimi.
- **Sonraki hedefler:** Mevcut `taslak` kayıtların TİD kullanıcılarıyla doğrulanması (`tid-onaylı`), günlük temel sözlüğün **500 kelimeye** çıkarılması ve ardından **1.000+ kelime** kapsamı.

## Lisans ve üçüncü parti varlıklar

- Kaynak kodları ve V1 işaret poz tanımları [MIT Lisansı](LICENSE) ile yayımlanır.
- Depodaki VRM avatar modellerinin (CC0) ve dil referans kaynaklarının ayrıntıları için [NOTICE.md](NOTICE.md) dosyasına bakın.
- Güvenlik bildirimi için [SECURITY.md](SECURITY.md) dosyasını inceleyin.


# Katkı Rehberi (Contributing)

Türk İşaret Dili (TİD) oynatıcısına katkı sağlamak istediğiniz için teşekkürler! Bu proje tamamen tarayıcıda çalışan, açık sözlüklü bir 3B TİD oynatıcısıdır. Özellikle şu üç alanda katkı çok değerlidir:

1. **TİD doğrulaması ve geri bildirim:** Mevcut `taslak` veya `görsel-kontrol` kelimelerini izleyip TİD kullanımına uygunluklarını değerlendirmek.
2. **Yeni kelime ve düzeltme ekleme:** Doğrulanmış TİD kaynaklarına dayanan yeni `public/signs/<kelime>.json` kayıtları veya mevcut kayıtlarda poz/temas iyileştirmeleri.
3. **Motor, arayüz ve erişilebilirlik iyileştirmeleri:** Kol IK, el/yüz teması, oynatıcı arayüzü, test kapsamı ve performans.

## Hızlı kurulum

Node.js 22+ önerilir (Vite, Node.js `>=20.19` ve `>=22.12` destekler).

```sh
git clone https://github.com/slymanmrcan/turkish-sign-language.git
cd turkish-sign-language
npm ci
npm run dev
```

## Proje sınırları ve ilkeler

- **Backend ve kalıcı kullanıcı verisi yok:** Uygulama tamamen tarayıcıda çalışan statik bir Vite + TypeScript + `three` + `@pixiv/three-vrm` uygulamasıdır.
- **İşaret uydurmayın:** Gerçek TİD kelimesi veya harfi eklerken mutlaka doğrulanmış bir TİD kaynağına (ör. MEB TİD Sözlüğü veya `tidsozluk.aile.gov.tr`) dayanın ve kaynağını PR açıklamasında + [docs/SOZLUK.md](docs/SOZLUK.md) tablosunda belirtin. Sentetik test kayıtları yalnızca `test_` ön ekiyle eklenir.
- **Telifli ham içerik eklemeyin:** Sözlük PDF'lerinin ham metnini, ekran görüntülerini veya telifli 3B modelleri depoya eklemeyin.
- **Şema V1 uyumluluğu:** `schemas/sign.schema.json` ve `schemas/handshapes.schema.json` V1 sözleşmesini bozan değişiklikler için önce bir Issue açıp tartışın.
- **Sağ / sol kuralı:** `right` ve `left` her zaman **avatarın** kendi sağı ve soludur.

## Yeni işaret veya düzeltme ekleme akışı

Detaylı veri biçimi için [SIGNS.md](SIGNS.md), mevcut sözlük ve el şekli listesi için [docs/SOZLUK.md](docs/SOZLUK.md) dosyalarını okuyun.

1. Yeni bir dal (branch) açın: `git checkout -b feat/sign-<kelime>` veya `fix/sign-<kelime>`.
2. `public/signs/<kelime>.json` dosyasını Türkçe küçük harf ve Unicode **NFC** biçiminde kaydedin (`name` alanı dosya adıyla `.json` olmadan birebir eşleşmelidir).
3. Uygulama içindeki **Geliştirici araçları → Canlı JSON editörü** ile hareketi Emre ve Zeynep üzerinde **Ön**, **Çapraz** ve **Sağ/Sol** açılarından, `0,5×` hızda kontrol edin.
4. [docs/SOZLUK.md](docs/SOZLUK.md) tablosuna kaynak, varyant ve durum (`taslak`, `görsel-kontrol` veya `tid-onaylı`) satırını ekleyin/güncelleyin.
5. PR açmadan önce tüm yerel kontrolleri çalıştırın.

## PR açmadan önce zorunlu kontroller

GitHub Actions CI her Pull Request'te aşağıdaki komutların tamamını çalıştırır; `main` dalına birleştirme için hepsinin hatasız geçmesi gerekir:

```sh
npm run validate
npm test
npm run typecheck
npm run check:rig -- --only-warnings
npm run build
```

- `npm run validate`: JSON şemaları, dosya adı/NFC eşleşmesi, el şekli anahtarları ve `palm`/`fingers` vektörlerini denetler.
- `npm test`: Tüm birim, simetri, IK, temas, oynatıcı, sözlük/heceleme ve editör testlerini çalıştırır.
- `npm run typecheck`: TypeScript tür kontrolü (`tsc --noEmit`).
- `npm run check:rig -- --only-warnings`: Tüm gerçek kelimeleri ve harfleri 3 yerel VRM modeli üzerinde 10 ms adımla simüle eder; IK erişim uyarısı, `>12 mm` gövde gömülmesi, `>95°` bilek bükülmesi veya `>20°` diklik sapması varsa başarısız olur.
- `npm run build`: Üretim derlemesini ve `.gz`/`.br` ön-sıkıştırmasını doğrular.

## Pull Request kuralları

- Her PR tek bir odaklı değişikliği kapsasın (ör. küçük bir kelime partisi, tek bir işaret düzeltmesi veya tek bir motor iyileştirmesi).
- PR şablonundaki kontrol listesini doldurun; görsel/hareket değişikliklerinde kısa bir açıklama veya ekran görüntüsü/GIF paylaşmanız incelemeyi hızlandırır.
- `main` dalı korumalıdır; tüm değişiklikler PR ve onay süreciyle birleştirilir.

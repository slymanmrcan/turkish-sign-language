# İşaret ekleme rehberi

Bu klasördeki `test_` verileri yalnızca hareket denemeleri içindir. Hiçbiri bir TİD kelimesini veya harfini temsil etmez. Gerçek bir kayıt eklerken el şekillerini, hareket sırasını, yönleri ve yüz ifadesini doğrulanmış bir TİD kaynağından alın.

## 1. Bir örnek seçin

| Deneme | İncelenecek alan |
| --- | --- |
| [test_temas](public/signs/test_temas.json) | İki işaret parmağının aynı hedefte buluşması |
| [test_hareket](public/signs/test_hareket.json) | Sol el sabitken sağ elin konum ve yön değiştirmesi |
| [test_iki_el](public/signs/test_iki_el.json) | İki elin birbirinden bağımsız şekil ve yön değiştirmesi |

Örneği `public/signs/` içine yeni adla kopyalayın. `name` alanına dosya adını `.json` uzantısı olmadan yazın. `version` değeri `1` olmalı.

| Kayıt türü | Dosya adı |
| --- | --- |
| Sentetik deneme | `test_<ad>.json` |
| Doğrulanmış kelime | `<kelime>.json` |
| Doğrulanmış harf | `harf_<harf>.json` |

Dosya adlarında Türkçe küçük harfleri koruyun. Unicode karakterlerini NFC biçiminde kaydedin.

### Pilot kelimeler

Bu beş kayıt MEB *Türk İşaret Dili Sözlüğü* fotoğraf ve hareket tariflerine dayanır. Bağlantılar ilgili PDF sayfasını açar. Tablodaki numaralar basılı sayfalardır.

| Dosya | Kaynak | Önizlemede kontrol edilecek hareket |
| --- | --- | --- |
| [merhaba.json](public/signs/merhaba.json) | [s. 405](https://orgm.meb.gov.tr/icdep/content/upload/catalogs/turk-isaret-dili-sozlugu-20211219170540.pdf#page=420) | Sağ elin bitişik parmaklarını alnın sağ tarafına götürme |
| [ben.json](public/signs/ben.json) | [s. 84](https://orgm.meb.gov.tr/icdep/content/upload/catalogs/turk-isaret-dili-sozlugu-20211219170540.pdf#page=99) | Açık sağ avucu göğse yerleştirme |
| [sen.json](public/signs/sen.json) | [s. 528](https://orgm.meb.gov.tr/icdep/content/upload/catalogs/turk-isaret-dili-sozlugu-20211219170540.pdf#page=543) | Göğüs hizasından sağ işaret parmağıyla karşıdaki kişiyi gösterme |
| [biz.json](public/signs/biz.json) | [s. 97](https://orgm.meb.gov.tr/icdep/content/upload/catalogs/turk-isaret-dili-sozlugu-20211219170540.pdf#page=112) | Avuç aşağı bakarken avatarın solundan sağına doğru başlayıp daireyi tamamlama |
| [siz.json](public/signs/siz.json) | [s. 544](https://orgm.meb.gov.tr/icdep/content/upload/catalogs/turk-isaret-dili-sozlugu-20211219170540.pdf#page=559) | Avuç aşağı bakarken göğüs hizasında avatarın solundan sağına tek geçiş |

Eklem açıları, ara pozlar ve süreler avatar için yaklaşık ayarlandı. Sol el yanda tutulur, yüz nötrdür. Özellikle alın ve göğüs temasında modele göre küçük boşluklar veya kesişmeler olabilir. Bu uyarlamaların TİD kullanıcılarınca anlaşılabilirliği henüz değerlendirilmedi. Pilot dışındaki tüm yeni kelimelerin MEB kaynakları, inceleme durumları, atlananlar ve sıradaki parti planı [sözlük kayıt defterinde](docs/SOZLUK.md) tutulur.

### Yeni kelimeyi görünür yapma

1. Yeni kelime partisi hazırlarken [sözlük kayıt defterindeki üretim akışını](docs/SOZLUK.md#1-standart-üretim-akışı) (veya harici sohbet için [Gemini promptunu](docs/GEMINI.md)) izleyin. Kaynak fotoğrafı, okları ve tarifi birlikte doğrulayın; teyit edilemeyen veriyi gerçek kelime olarak eklemeyin. Kaynak, anlam, varyant ve kontrol notlarını [docs/SOZLUK.md](docs/SOZLUK.md) tablosuna işleyin.
2. Dosyayı doğrudan `public/signs/` altına koyun. Tek bir sözlük maddesinin adı birden fazla sözcük içeriyorsa araya alt çizgi koyun. `npm run validate`, `npm run check:rig` ve `npm test` çalıştırın. Geliştirme sayfasını yenileyin. Statik sitede `npm run build` ile çıktıyı yeniden üretin.
3. [Vite](vite.config.mjs) her açılışta veya derlemede dosya adlarından [kelime listesini](src/player/catalog.js) çıkarır. Alt klasörler, noktayla başlayan dosyalar, büyük harf veya boşluk içeren adlar, `test_` ve `harf_` kayıtları sözlükte görünmez. Dosyanın listede yer alması yalnızca adının bulunduğunu gösterir. İçerik oynatılırken doğrulanır.
4. Sözlükte kelimeyi arayıp oynatın. Düzenlemek için **Geliştirici araçları** bölümünü açın. Menüde o sayfadaki kelimeler, son seçim ve sentetik örnekler yer alır. Önden ve yandan hareketi, parmakları, teması ve yüzü kontrol edin. TİD kullanan biriyle anlamı sınayın.

### Editörde deneme

[Canlı JSON editöründe](README.md#canlı-json-editörü) seçilen örneğin `name` alanını dosya adıyla eşleşecek şekilde koruyun. Yorum ve sondaki fazladan virgül geçersizdir. [Editör](src/editor/editor.ts) ve [doğrulama komutu](scripts/validate.mjs) aynı `JSON.parse` ve [işaret doğrulama](src/sign-validation.js) kurallarını kullanır. `jsonc-parser` yalnızca hatanın konumunu bulur.

Tek bir kareyi değiştirdiğinizde o kareyi görürsünüz. Birden fazla kare değişirse son değişen kare, kare sayısı değişirse son kare gösterilir. Hatalı giriş oynatmayı duraklatır. Örneğin `/keyframes/0/right/shape` ilk karedeki sağ el şeklidir. Satır ve sütun numaraları 1'den, hata yolundaki dizi indeksleri 0'dan başlar.

Taslaklar yalnızca açık sayfada tutulur. Sayfayı yenilemeden önce geçerli taslağı **İndir** ile kaydedin. **Aç** ile yüklediğiniz dosyanın adı `name` alanıyla eşleşmelidir. Dosya adı ve içerik, örnek veya avatar değiştirdiğinizde birlikte korunur. **Sıfırla** seçili örneğin özgün adını ve içeriğini geri getirir. Dosyayı sözlüğe ekledikten sonra `npm run validate` çalıştırın.

### Sözlükte arama ve heceleme

[`resolveText`](src/player/dictionary.ts) metni NFC biçimine getirir ve Türkçe kurallarıyla küçük harfe çevirir. `I` harfi `ı`, `İ` harfi `i` olur. Boşluklar, sekmeler ve satır sonları kelimeleri ayırır. Alt çizgiler adın parçasıdır.

```ts
const entries = await resolveText('test_hareket test_temas', handshapes.shapes)
```

Sözlük önce `<kelime>.json` dosyasını arar. Yalnızca dosya bulunamazsa sırayla `harf_<harf>.json` kayıtlarını dener. Sonuçlar metindeki sırayı korur. Bir hata sonraki harfin veya kelimenin aranmasını engellemez.

Aynı el şekli sözlüğüyle doğrulanan son 128 farklı kayıt bellekte tutulur. Tekrar kullanmak kaydı başa alır. Kapasite dolunca en uzun süredir kullanılmayan kayıt çıkar. Her oynatma bağımsız kareler alır. Eksik, bozuk, iptal edilen veya okunamayan kayıtlar saklanmaz. Editör taslakları bu önbelleğe girmez. Dosyayı disk üzerinde değiştirdiğinizde sayfayı yenileyin.

| `kind` | Sonuç |
| --- | --- |
| `sign` | [Doğrulamadan](src/sign-validation.js) geçen kaydın pozları `sign.keyframes` içinde bulunur. |
| `missing` | Kaydı bulunamayan harf `letter` alanındadır. |
| `invalid` | JSON veya işaret verisi bozuk. `name` ve `message` alanlarından dosyayı ve hatayı kontrol edin. |
| `unavailable` | Dosya okunamadı. `name` ve `message` alanlarından etkilenen kaydı ve bağlantı hatasını kontrol edin. |

Projede 29 Türkçe harf için çift elli TİD parmak alfabesi kayıtları (`harf_a.json`…`harf_z.json`, `taslak`) bulunur. [Heceleme testleri](tests/dictionary.test.mjs) sentetik örneğin kopyalarını yalnızca bellekte kullanır.

### Metni sırayla oynatma

**Kendi sıranı oluştur** bölümündeki **Metni oynat** düğmesi [`prepareSequence`](src/player/dictionary.ts) ile geçerli kayıtların karelerini tek zaman çizelgesinde birleştirir. `test_hareket I test_temas` için ilk hareket 1200 ms'de biter. “ı” kaydı eksik olduğundan uyarı gösterilir. Ek bekleme olmadan başlayan ikinci hareket 2400 ms'de tamamlanır. Hiç geçerli kayıt yoksa oynatma başlamaz.

`prepareSequence(entries)` sonucunda `frames` oynatılacak pozları, `steps` her kaydın adını ve bitiş zamanını (ms), `warnings` ise sözlük uyarılarını içerir. Yeni metin gönderildiğinde, örnek veya avatar değiştirildiğinde önceki arama iptal edilir ve hareket durur.

## 2. Pozları sıralayın

`keyframes` en az bir hedef poz içerir. Her pozda `duration`, `right`, `left` ve `face` zorunludur. Sağ ve sol avatarın kendi taraflarıdır.

- `duration` önceki pozdan bu hedefe geçiş süresidir. Pozitif milisaniye kullanın. İlk pozun süresi de başlangıç duruşundan ilk hedefe geçişi kapsar.
- Bir eli sabit tutmak için o elin tüm alanlarını sonraki kareye kopyalayın. Bir pozu bekletmek için aynı kareyi bekleme süresiyle tekrarlayın.
- `face` içinde avatarın desteklediği ifade adlarına 0 ile 1 arasında ağırlık verin. Örneğin `{"happy": 0.3}` hafif bir ifade hedefler. `{}` nötr yüzü belirtir.

### Hedef zamanlarını kontrol etme

[Zaman çizelgesi](src/player/timeline.ts) kare sürelerini toplar. [test_temas](public/signs/test_temas.json) ilk hedefe 500 ms'de ulaşır. İkinci geçiş 700 ms sürer ve parmaklar 1200 ms'de buluşur. İlk karenin hemen arkasına aynı pozu `duration: 200` ile eklerseniz eller 500–700 ms arasında sabit kalır ve temas 1400 ms'ye kayar.

```ts
const timeline = createTimeline(sign.keyframes)
const { from, to, weight, finished } = timeline.sample(850)
```

`sample` işaretin başından itibaren geçen milisaniyeyi alır. İlk geçişte `from` değeri `null` olur ve avatarın başlangıç duruşunu temsil eder. Ardından `from` önceki kareyi, `to` hedef kareyi gösterir. Hedefin ağırlığı (`weight`) 0'dan 1'e yükselir. Geçiş yavaş başlar, ortada hızlanır ve hedefe yaklaşırken yavaşlar. `test_temas` için 850 ms'de ağırlık 0,5'tir. `timeline.duration` değerine ulaşıldığında `finished` değeri `true` olur ve daha ileri zamanlarda son poz korunur.

### Pozları oynatma

[`createPlayer`](src/player/player.ts) doğrulanmış kareleri ve el şekillerini alır. `play()` o anki duruşu kaydeder ve her hedefi çözer. İlk geçiş eklemleri başlangıç duruşundan ilk hedefe döndürür. Önizlemede başlangıç duruşu seçili örneğin ekrandaki son pozudur.

```ts
const player = createPlayer(vrm, sign.keyframes, handshapes.shapes)
player.play()

// Her çizim karesinde vrm.update(deltaSeconds) öncesinde
player.update(deltaSeconds * 1000)
```

`pause()` süreyi ve pozu sabitler. `resume()` aynı noktadan sürdürür. `seek(500)` hareketin 500. milisaniyesine gider. Oynatma son karede durur. Tekrar başlatmak için `play()` çağırın. Sürekli oynatmak için `player.update(deltaSeconds * 1000, true)` kullanın. Her tur son pozdan başlar ve turu aşan süre bir sonraki tura aktarılır. `player.time` ve `player.duration` milisaniye cinsindendir. Eksik eklemler, ifadeler ve erişim uyarıları `player.warnings` içinde bulunur.

İki hedef karede aynı `position.point` seçiliyse o nokta hedefler arasında ilerler. Bu sayede parmak bükülürken veya avuç dönerken ortak bir temas noktası korunabilir. Nokta değişirse geçiş iki bilek konumu arasında yapılır. İki elin yönelimleri ve parmak açıları ayrı ayrı hesaplanır. Yeni karede yer almayan yüz ifadelerinin ağırlıkları sıfıra iner.

## 3. Her el için konumu ve yönü belirleyin

```json
{
  "shape": "test_flex_right",
  "position": {
    "anchor": "chest",
    "offset": [0, 0, 0.6],
    "point": "indexTip"
  },
  "palm": [0, -1, 0],
  "fingers": [-1, 0, 0]
}
```

Bu örnekte sağ işaret parmağının ucu göğsün önünü hedefler. Avuç aşağıya, parmaklar avatarın soluna bakar.

| Alan | Nasıl seçilir? |
| --- | --- |
| `shape` | [El şekilleri](public/handshapes.json) içindeki `shapes` sözlüğünden bir anahtar seçin. |
| `position.anchor` | Hedefin bağlı olduğu vücut noktasını seçin. |
| `position.offset` | Bu noktadan itibaren sağa, yukarıya ve öne uzaklıkları sırasıyla yazın. Bir birim iki omuz eklemi arasındaki mesafedir. |
| `position.point` | Hedefe elin hangi noktasının yerleşeceğini seçin. |
| `palm` | Avuç içinin baktığı yönü yazın. |
| `fingers` | Bilekten orta parmak köküne doğru yönü yazın. Parmakların tek tek bükülmesini `shape` belirler. |

Yönlerde de `[sağ, yukarı, ileri]` sırası geçerlidir. Negatif değerler ters yönü gösterir. `palm` ve `fingers` için birbirine dik birim vektörler tercih edin. Sıfır vektörü ve birbirine paralel veya zıt yönler geçersizdir. Yönler dik değilse avuç yönü korunur ve `fingers` vektörünün avuç düzlemindeki izdüşümü kullanılır.

**Vücut noktaları** — `hips`, `chest`, `neck`, `chin`, `mouth`, `nose`, `forehead`, `head`, `leftShoulder`, `rightShoulder`, `leftCheek`, `rightCheek`.

[Vücut referansları](src/avatar/anchors.ts) omuz genişliğini iki üst kol kemiğinin başlangıçları arasında ölçer. Kamera hareketi hedefi değiştirmez. Çene, ağız, burun, alın ve yanak konumları gözlerin orta noktasından, göz kemikleri eksikse baş kemiğinden tahmin edilir. Yüze yakın hedefleri kullandığınız modelde kontrol edin.

Oynatıcı [yüzün ön yüzeyini](src/avatar/face-contact.ts) modelden bir kez ölçer. El bu yüzeye girerse pozu ve ara kareleri düzeltir. Parmak ucu çene, ağız, burun, alın veya yanağı hedeflediğinde teması korumak için gerekirse eli uç çevresinde en fazla 18° döndürür. Kalan kesişmeyi eli öne alarak giderir. JSON değişmez. Mimiklerle değişen yüzeyi ve iki elin birbirine temasını ayrıca kontrol edin.

**El noktaları** — `wrist`, `palmCenter`, `thumbTip`, `indexTip`, `middleTip`, `ringTip`, `littleTip`.

`palmCenter` bilekle orta parmak kökünün orta noktasıdır. Parmak uçları için yükleyici, son ekleme bağlı yüzeyin parmak doğrultusunda en ileri noktasını başlangıç pozunda ölçer. Bu ölçüm yapılamazsa modelin uç işaretçisini kullanır. İkisi de yoksa son boğumun uzunluğunu ve yönünü bir öncekinden tahmin eder.

### İki eli temas ettirmek

İki elde aynı `anchor` ve `offset` değerlerini kullanın. Her el için temas edecek `point` değerini ayrı seçin. Örneğin sağ işaret parmağı ile sol avucu buluşturmak için sağda `indexTip`, solda `palmCenter` seçin. Temas boyunca el noktalarını sabit tutun.

Aynı hedefi vermek temas niyetini tanımlar. Kol erişimini, parmak uçlarını ve ellerin birbirinin içine girip girmediğini avatar üzerinde önden ve yandan kontrol edin.

## 4. Gerekirse el şekli ekleyin

Önce [ortak kütüphanede](public/handshapes.json) aynı pozu arayın. Aşağıdaki pozlar parmak eklemlerini tanımlar. Bileğin yönünü karedeki `palm` ve `fingers` belirler. `npm test` sözlükteki bir kayıtta sağ ele `_sol`, sol ele `_sag` veya herhangi bir ele `test_` şekli verilirse dosya ve kareyi bildirir.

| Parmak pozu | Sağ el | Sol el |
| --- | --- | --- |
| Düz, bitişik | `duz_sag` | `duz_sol` |
| Dört parmak bitişik, başparmak ayrı | `basparmak_acik_sag` | `basparmak_acik_sol` |
| Açık, aralıklı | `acik_sag` | `acik_sol` |
| İşaret parmağı açık | `isaret_sag` | `isaret_sol` |
| Başparmak ve işaret açık | `l_sag` | `l_sol` |
| İşaret ve orta açık, ayrık | `v_sag` | `v_sol` |
| İşaret ve orta açık, bitişik | `iki_bitisik_sag` | `iki_bitisik_sol` |
| Yalnız başparmak açık | `basparmak_sag` | `basparmak_sol` |
| Başparmak ve serçe açık | `bas_serce_sag` | `bas_serce_sol` |
| Boştaki el | `rahat_sag` | `rahat_sol` |
| Tüm parmaklar kapalı yumruk | `yumruk_sag` | `yumruk_sol` |
| Parmaklar açık ve kıvrık (pençe/kavis) | `kivrik_sag` | `kivrik_sol` |
| İşaret parmağı çıkıntılı, başparmakla bitişik (T el) | `t_el_sag` | `t_el_sol` |
| Başparmak ve işaret açık, kıvrık (C el) | `c_el_sag` | `c_el_sol` |
| Başparmak ve işaret uçları bitişik (O el) | `o_el_sag` | `o_el_sol` |
| Tüm parmak uçları başparmakla birleşik | `uclar_bitisik_sag` | `uclar_bitisik_sol` |
| Yalnız serçe parmak açık | `serce_sag` | `serce_sol` |
| Başparmak, işaret ve orta açık (3 el) | `uc_el_sag` | `uc_el_sol` |
| Başparmak kapalı, dört parmak açık (4 el) | `dort_el_sag` | `dort_el_sol` |
| Yalnız işaret parmağı açık ve kıvrık (kanca) | `isaret_kivrik_sag` | `isaret_kivrik_sol` |
| Başparmak ve işaret birleşik, diğer üç parmak açık (F el) | `f_el_sag` | `f_el_sol` |
| Başparmak ve serçe kapalı, üç orta parmak açık | `uc_parmak_sag` | `uc_parmak_sol` |
| İşaret ve serçe parmak açık, diğerleri kapalı | `isaret_serce_sag` | `isaret_serce_sol` |
| İşaret düz, orta parmak başparmakla halka yapar (P el) | `p_el_sag` | `p_el_sol` |

Parmak pozları için [MEB el şekilleri, PDF s. 12](https://orgm.meb.gov.tr/icdep/content/upload/catalogs/turk-isaret-dili-sozlugu-20211219170540.pdf#page=12) ve [s. 13](https://orgm.meb.gov.tr/icdep/content/upload/catalogs/turk-isaret-dili-sozlugu-20211219170540.pdf#page=13) ile pilot görselleri referans alındı. `rahat` boşta kalan ele verilen teknik pozdur. Yerel açıların ayna dönüşümü bu modellerde `[x, -y, -z]` biçimindedir. Karşılık gelen iki pozun bulunması bir işaretin el değiştirerek yapılabileceği anlamına gelmez. Parmak yüzeylerinin tam teması ayrıca kontrol edilmelidir.

[handshapes.json](public/handshapes.json) içindeki `shapes.test_open` nesnesini yeni bir anahtara kopyalayın. Beş parmağın her birinde avuçtan uca doğru üç eklem bulunur. Her eklem, normalize edilmiş başlangıç pozuna göre derece cinsinden yerel `[X, Y, Z]` dönüşü alır.

Örneğin `[[0, 0, 0], [0, 0, 15], [0, 0, 0]]` yalnızca ikinci eklemi yerel Z ekseninde 15 derece döndürür. İki el aynı şekil anahtarını kullanabilir. Modeldeki dönüş yönlerini önizlemede kontrol edin.

HairSample_Male üzerinde iki elin parmakları zıt eksenlerde uzanır. Üç parmağı avuca doğru bükmek için solda `test_flex`, sağda Z açıları ters çevrilmiş `test_flex_right` kullanılır.

### Tek kareyi uygulama

[`applyPose`](src/avatar/avatar.ts) doğrulanmış bir karenin iki elini, kollarını ve yüzünü birlikte uygular. `duration` tek kare hesabını etkilemez.

```ts
const warnings = applyPose(vrm, sign.keyframes.at(-1)!, handshapes.shapes)
for (const warning of warnings) console.warn(warning)
```

[`applyFace`](src/avatar/face.ts) her karede önceki ifade ağırlıklarını sıfırlar. `face: {}` yüzü nötre döndürür. Eksik eklemler, hesaplanamayan noktalar, erişim dışı hedefler ve desteklenmeyen ifadeler uyarılarda listelenir. Sahnenin `vrm.update` çağrısı pozu ve ifadeleri modele aktarır.

### Bir el pozunu uygulama

Doğrulanmış bir kare ve el şekli sözlüğüyle [`applyHand`](src/avatar/hand.ts) çağrısını her el için ayrı yapın.

```ts
const right = applyHand(vrm.humanoid, 'right', frame.right, handshapes.shapes)
const left = applyHand(vrm.humanoid, 'left', frame.left, handshapes.shapes)
```

Her çağrı bilek yönelimini ve parmak dönüşlerini normalize edilmiş iskelete uygular. Dönüşler önceki kareyle birikmez. Sonuçtaki `target`, `point` ile seçilen el noktasının dünya koordinatlarındaki hedefidir. `rotation` bileğin dünya yönelimini, `missingBones` ise modelde bulunmayan parmak eklemlerini verir. Bu işlem kolu hareket ettirmez.

### Bileği hedefe götürme

[`solveArmIK`](src/avatar/arm-ik.ts) dünya koordinatlarında bir bilek hedefi alır. `applyHand`, el ve parmakları döndürdükten sonra bilekten seçilen noktaya giden vektörü `target` değerinden çıkarıp `wristTarget` olarak döndürür. `wrist` için iki hedef aynıdır. Noktanın gerektirdiği eklem eksikse `wristTarget` değeri `null` olur ve o kolun konumu korunur.

```ts
if (left.wristTarget) {
  const { warning } = solveArmIK(vrm.humanoid, 'left', left.wristTarget)
  if (warning) console.warn(warning)
}
```

Çözüm üst kolu ve önkolu döndürür, kemik uzunluklarını ve elin dünya yönelimini korur. Bileğin omuza uzaklığı iki kemik uzunluğunun mutlak farkı ile toplamı arasında kalır. Hedef bu aralığın dışındaysa bilek en yakın sınırda durur ve `warning` hangi kolun hedefinin çok yakın veya çok uzak olduğunu bildirir. Erişilebilir hedeflerde `warning` değeri `null` olur. Sonuçtaki `elbow` ve `wrist` gerçekleşen dünya konumlarını verir.

## 5. Kaydı denetleyin

1. İlk kurulumda proje kökünde `npm ci` çalıştırın. Her veri değişikliğinden sonra `npm run validate` ile tüm kayıtları, `npm run check:rig` (veya tek kelime için `node scripts/check-rig.mjs <kelime>`) ile yerel VRM iskeletlerinde 10 ms oynatmayı denetleyin. [Doğrulama komutu](scripts/validate.mjs) iki JSON Schema Draft 2020-12 şemasını, dosya adı eşleşmesini, el şekli referanslarını ve yönleri kontrol eder.
2. Hata yolunu izleyin. Örneğin `public/signs/test_temas.json/keyframes/1/left/shape` ikinci karenin sol el şekline işaret eder. İndeksler sıfırdan başlar. Hataları düzelttikten sonra komutu yeniden çalıştırın.
3. `npm run check:rig -- --all` ile sentetik örnekleri de tarayın. `minHandGap` seçilen el noktaları arasındaki en küçük uzaklığı omuz genişliği cinsinden verir. Parmakların gerçek yüzey temasını ve olası kesişmeleri modelde ayrıca inceleyin.
4. **Ön** ve **Sağ** açılarında 1× ve 0,5× hızla oynatın. Dirseklerde ani yön değişimi olmadığını kontrol edin. `test_temas` için 500 ms'de parmaklar ayrı, 1200 ms'de uçlar bir arada olmalı. `test_hareket test_temas` sırasında ilk hareket 1200 ms'de `happy: 0.3` ile biter. Yüz 1700 ms'de nötre döner.
5. [Statik çıktıda](README.md#statik-çıktıyı-yerelde-deneme) yeni kaydı arayın. Sayfayı yenileyip tekrar oynatın. Türkçe karakterleri ve varsa alt çizgileri dosya adında ve `name` alanında koruyun.

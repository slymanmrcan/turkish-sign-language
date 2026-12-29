# TİD oynatıcısında çalışma kuralları

## Oturuma başlarken

1. Kullanıcının son isteğini ve [Kanban'daki devir notunu](KANBAN.md#devir) oku. [README](README.md) dosyasından komutları ve uygulamanın sınırlarını kontrol et.
2. Kullanıcı bir kart seçtiyse onu ele al. “Devam et” dediyse önce yarım kalan kendi işini, yoksa **Hazır** sütunundaki ilk kartı seç. [Faz planında](docs/PHASES.md) bağımlılıklarını ve kabul ölçütlerini oku.
3. Etkilenecek dosyaları incele. Git varsa çalışma ağacını kontrol et. Başka birinin değişikliklerini koru. Kartı **Yapılıyor** sütununa taşı, devir notuna kartı ve çalıştığın dosyaları yaz.
4. Varsayılan kapsam bir karttır. Kullanıcı daha geniş bir kapsam verdiyse ona uy. Sonraki fazı aynı değişikliğe katma.

## Proje sınırları

- Vite, TypeScript, three.js ve `@pixiv/three-vrm` kullan. Uygulama tarayıcıda çalışır. Backend, video, harici avatar servisi veya kalıcı kullanıcı verisi ekleme.
- Gerçek TİD işareti, harfi veya anlamı uydurma. Sentetik işaretlerin dosya adı ve `name` alanı ile sentetik el şekli anahtarları `test_` ile başlar. Heceleme testlerinde sahte kayıtları bellekte tut.
- Veri biçimi için [işaret şeması](schemas/sign.schema.json), [el şekli şeması](schemas/handshapes.schema.json) ve [SIGNS.md](SIGNS.md) geçerlidir. V1 onaylandı. Şema değişikliği gerekiyorsa etkisini açıkla ve önce kullanıcıya sor.
- Sağ ve sol avatarın taraflarıdır. Yönler vücuda, mesafe omuz genişliğine göredir. `position.point` hedefe gelecek el noktasıdır. Çift el temasını gerçek modelde kontrol etmeden doğrulandı sayma.
- `public/avatar.vrm` yoksa bu modele bağlı testi açık bırak. Dosyayı otomatik indirme, sahte bir modelle değiştirme. Bağımsız işlere devam edilebilir.
- En küçük sürdürülebilir değişikliği yap. Mevcut düzeni izle. Gereksiz bağımlılık, katman ve ilgisiz yeniden düzenleme ekleme. Mimari, güvenlik, kalıcılık veya dış API davranışını etkileyen belirsizlikleri önce kullanıcıyla netleştir. Güvenlik sınırlarını koru.

## Kartı devrederken

1. Kabul ölçütlerini kontrol et. Kod veya veri değiştiyse `npm run validate` ve `npm test` çalıştır. `package.json` içinde mevcut olan ilgili tür kontrolü, derleme ve lint komutlarını da çalıştır. Arayüz değiştiyse tarayıcıdaki sonucu ayrıca incele.
2. Değişen komutları README'ye, veri kullanımını SIGNS.md'ye işle. Görev durumunu yalnızca [KANBAN.md](KANBAN.md) içinde güncelle. Aynı kartı iki sütunda bırakma.
3. Sonucu, çalıştırılan kontrolleri, eksik kanıtı ve sıradaki somut adımı devir notuna yaz. Başka bir etkin kartın notunu silme. Engelde neyin gerektiğini ve hangi işin devam edebildiğini belirt.
4. Kullanıcıya Türkçe, kısa bir özet ver. Dosya yollarını, test sonucunu ve doğrulanamayan kısmı belirt. Çalıştırmadığın kontrolü başarılı gösterme.

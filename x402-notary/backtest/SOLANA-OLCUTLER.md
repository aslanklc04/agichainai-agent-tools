# Solana Token Check geri testi — önceden yazılmış ölçütler (20 Aralık 2026)

Bu ölçütler ilk sonuç görülmeden yazıldı ve sonuç görüldükten sonra DEĞİŞTİRİLMEZ. Değişiklik gerekirse yeni
sürüm (v2) yazılır, yeni ve örtüşmeyen kohortta test edilir; eski sonuçlar silinmez.

## Örneklem
- Her gün Jupiter `tokens/v2/recent` listesinden (ilk havuzu yeni açılan tokenlar) en çok 150 token.
- Her token için kayıt anında (T0) Solana Token Check'in tam çıktısı: hüküm, risk kodları, gidiş-dönüş kaybı,
  likidite, sahip sayısı, yaş. Kayıt yalnız toplu veri içerir; hiçbir cüzdan/alıcı adresi yazılmaz
  (mint/freeze yetkisi adresleri de kayda girmez).
- Kohort = bir takvim haftasında kaydedilen tokenlar. Kural sürümü kayıtta saklanır.

## Sonuç (T0 + 7 gün; 7–10 gün arasında ölçülür)
- K1 SATILAMAZ (kesin kötü): Jupiter'de alım rotası var ama satış rotası yok, ya da 0,1 SOL gidiş-dönüş kaybı ≥ %50.
- K2 LİKİDİTE ÇÖKTÜ (vekil): T0 likiditesi ≥ 1.000 $ iken T7 likiditesi T0'ın ≤ %10'u. Bu, likidite çekilişinin
  VEKİLİDİR; terk edilmiş havuzu da içerebilir. Ayrı raporlanır ve dolandırıcılık hafızasına tek başına GİRMEZ
  (hafıza için zincirde çekiliş + mağdur alımı kanıtı gerekir).
- SAĞLAM: satış rotası var, gidiş-dönüş kaybı < %10, likidite ≥ T0'ın %50'si.
- BAŞARISIZ (kötü sayılmaz): fiyat düştü ama satılabiliyor ve likidite T0'ın %10'undan fazla.
- BELİRSİZ: rota yok (alım da yok) ya da veri alınamadı. Paydadan çıkarılır, sayısı raporlanır.

## Ölçütler (Solana kontrolünün "beta" etiketini kaldırmak için İKİ örtüşmeyen kohortta da geçmeli)
1. Yakalama: K1 ∪ K2 tokenlarının ≥ %60'ı T0'da DANGER. (K1 için ayrıca raporlanır.)
2. Yanlış alarm: SAĞLAM tokenların ≤ %10'u T0'da DANGER.
3. Ayrım: DANGER sınıfında K1∪K2 oranı, SAFE sınıfındakinin ≥ 2 katı.
4. Yeterlilik: kohortta ≥ 30 K1∪K2 ve ≥ 30 SAĞLAM token yoksa sonuç "yetersiz veri"dir, geçti/kaldı denmez.
Her oran için Wilson %95 aralığı yazılır. Yeni tokenlarda taban oran yüksektir (çoğu memecoin ölür); bu yüzden
"her şeye DANGER" diyen sabit bir sınıflayıcıyla karşılaştırma da raporlanır.

## Sınırlar
- T0 kontrolü kayıt anındadır; ajanın gerçek alım anı değildir.
- Jupiter rotası zamanla değişebilir; K1 rota sağlayıcısının geçici sorunu olabilir (iki ölçüm arası ≥ 1 saat ve
  ikisinde de rota yoksa K1 sayılır).
- Ölçüm yalnız Jupiter ve genel Solana RPC'ye dayanır.

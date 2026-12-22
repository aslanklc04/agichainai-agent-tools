# Arz sıçraması kuralı — önceden yazılmış ölçütler (22 Aralık 2026)

Durum: ÖNERİ. Bu kural iki örtüşmeyen bekletme testinde aşağıdaki ölçütleri geçmeden DANGER üretemez.
Geçene kadar en fazla "dikkat" (CAUTION) notu olabilir; o da ancak 1. testten sonra.

## Neden

Son günlerde iki köprü saldırısı karşılıksız token basımıyla oldu:
- doge.gay köprüsü (20 Ara 2026): ~2 septilyon karşılıksız DOGE basıldı, ~5 M $ nakde çevrildi
  (kaynak: https://www.bitpredict.io/crypto-news/2026-12-21).
- ApeChain Bridge (2 Ara 2026): "Unbacked Mint", ~9,87 M $ (kaynak: DefiLlama saldırı listesi, hafiza/OZET.md).
Bu tokenı saldırıdan sonra alan ajan, değeri olmayan arza karşılık para öder. Bugünkü Token Check
sahibin basma yetkisini görür ama "arz son 24 saatte patladı mı" sorusunu sormaz.

## Kural (test edilecek tek tanım)

Token için iki okuma: şu anki totalSupply ve ~24 saat önceki blokta totalSupply (arşiv RPC).
SICRAMA = (şimdi / 24 saat önce) ≥ 10 ve token yaşı ≥ 7 gün.
(Yeni açılan tokenlarda ilk basım doğaldır; o yüzden 7 günden genç tokenlar kural dışı.)

## Etiketler (bakmadan önce sabit)

- Dolandırıcılık/saldırı: sıçramadan sonraki 72 saat içinde ana havuzda fiyat ≥%80 düştü VE
  sıçrayan arzın bir kısmı (≥%1) havuza satıldı (Transfer → havuz adresi).
- Temiz: sıçrama oldu ama fiyat 72 saatte %50'den az düştü (ör. planlı basım, köprü dengelemesi).
- Ölçülemeyen: arşiv okuması yok ya da havuz yok → sayılmaz, ayrıca raporlanır.

## Başarı ölçütleri

- Yakalama ≥ %80 (saldırı etiketli olaylarda SICRAMA = evet).
- Tanınmış tokenlarda (havuz ≥ 100 bin $) yanlış alarm ≤ %1, bütün tokenlarda ≤ %3,
  ölçüm: sıçrama olmayan rastgele 1.000 token-günü + sıçrama olan temiz örnekler.
- Örnek: iki pencere, örtüşmesiz (ör. 30–60 gün önce ve 61–90 gün önce), her birinde ≥ 10 saldırı olayı.
  10'dan az olay bulunursa sonuç "yetersiz örnek" yazılır; kural yine de DANGER olamaz.

## Sınırlar

- Yalnız Base ERC-20; Solana'da benzeri mint yetkisi + arz değişimi ile ayrıca tasarlanmalı.
- Köprü tokenlarının çoğu Base'de sarılmış (wrapped) olarak yaşar; saldırı başka zincirde olursa
  Base'deki arz değişmeyebilir. Bu durumda kural yakalamaz; bunu sayıyla ayrı raporla.

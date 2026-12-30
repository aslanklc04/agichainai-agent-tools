# 30 Aralık 2026 — Fikir: ajanların zaten aldığı kategoride en ucuz olmak (ELENDİ)

**Ölçüt (baştan):** 60 günde haftada ≥20 $ (≈86 $/ay) beklenen gelir, ≥%30 olasılık, ek masraf yok.

**Hipotez:** Ajanlar sağlayıcıyı fiyata göre seçiyor (Bazaar: "Choose a service based on price"; Circle keşif API'sinde `maxUsdPrice` süzgeci ve "route to the cheapest healthy provider" önerisi). Öyleyse /web/read'i (0,002 $, 30 günde 5 alıcı, 0,04 $) en ucuz banda çekmek ödeyen getirir.

**Simülasyon** (`arastirma/fiyat-esneklik.py`, katalog/indeks.json 29 Ara; çıktı `2026-12-30-fiyat-cikti.txt`):
- Fiyat gerçekten önemli: dört kategoride Spearman(fiyat, alıcı) −0,42 … −0,48; en ucuz çeyrek alıcıların %43–70'ini alıyor.
- Ama ciro tutmuyor: sayfa okumada 0,001 $ ve altındaki 53 satıcının ortanca cirosu 30 günde 0,01 $; 86 $'ı geçen 1 satıcı (%1,9, mrscraper: 942 alıcı, 160 $). 0,001 $'da 86 $ için ayda 86.000 çağrı gerekir.
- Web aramada ucuz çeyrekte 86 $'ı geçen 2 satıcı var (stableenrich, Exa'nın kendisi). Exa'nın kendi taban fiyatı içerikli aramada 1.000'de 7 $, sayfa içeriğinde 1.000'de 1 $; aracı olarak bu fiyatların altına inmek zarar demek.
- Token fiyatı ve gas/bakiye kategorilerinin toplam 30 günlük cirosu 81 $ ve 9 $; kimse ölçüte yakın değil.

**Sonuç: ELENDİ.** Olasılık ~%2 (<%30). Fiyat alıcı getiriyor ama bu kategorilerde alıcı başına para çok az; para, kategorinin asıl veri sahibine (Exa, mrscraper) gidiyor. Fiyat indirimi bizim için yalnız görünürlük aracı olabilir, gelir aracı değil.

**Sınırlar:** Kategoriler regex ile seçildi; u30 uçlar arasında toplanınca aynı alıcı iki kez sayılabilir; indeks müşterisiz uçları çıkardığı için (hayatta kalan yanlılığı) gerçek ortanca daha düşük. Ciro = liste fiyatı × çağrı.

**Kaynaklar:** https://docs.x402.org/extensions/bazaar.md · https://www.circle.com/blog/discover-the-whole-agent-marketplace-in-one-call (9 Eyl 2026) · https://exa.ai/docs/changelog/pricing-update.md (saklı kopya, 28 Eki 2026) · katalog/indeks.json

# Günlük Ar-Ge — 28 Aralık 2026: Aracı pazarlara (Orthogonal, Circle Agent Marketplace) tedarikçi olmak

**Rakamlar (funnel, 28 Ara 07:20 UTC itibarıyla):** dış ödeme (paid) 27 Ara 0, 26 Ara 0, 25 Ara 1 (/web/read), 24 Ara 3. MCP connect 27 Ara 644, 28 Ara (kısmi) 211; deneme 15 / 16; jobs/check 2 / 3; company/check 1 / 2. Hizmet cüzdanı USDC değişmedi (0,1217). Apify aracı: toplam 1 kullanıcı, son 30 gün 0. npm agichainai-agent-tools 500/hafta, plugin-agichainai 80/hafta (bot ve aynalar dahil; kullanıcı sayısı değil). ClawHub: agent-social 152, fix-api-call 82 indirme. Agent Social 2 üye.

**Sağlık:** Jobs index 27 Ara çalışması "başarısız": dizin kuruldu, son canlı kontrolde AGI bakiye okuması bir kez 503 (retryable, ücret yok). Sonraki "Jobs live check" çalışmaları başarılı → geçici RPC. Scam memory, Agent record, Live check başarılı. VerdictBond açık talep yok (Live check bu durumda hata verirdi). sol backtest: 30 ölçüm, 2 kohort; sonuç henüz yok.

**Fikir:** Kendi uçlarımızı (iş ilanı, şirket profili) ödeyen ajanları zaten toplamış aracı pazarlara tedarikçi olarak koymak: Orthogonal (YC W26, "agents pay per call from one balance") ve Circle Agent Marketplace (küratörlü, 600+ hizmet). Dağıtım sorununu başkasının müşteri tabanıyla çözme denemesi.

**Ölçüt (baştan):** 60 gün içinde haftada ≥20 $ (≈86 $/ay) beklenen gelir, ≥%30 olasılık, ek masraf yok.

**Kaynaklar (açılıp okundu):**
- ycombinator.com/companies/orthogonal: "List your API once, and it's instantly discoverable"; sağlayıcı fiyatı kendi koyar; Orthogonal x402'yi kendisi ekler. Hacim rakamı yok.
- developers.circle.com/agent-stack/agent-marketplace (+ get-listed, become-a-seller): "600+ live services"; listeleme elle inceleme ("reviewed and approved manually today"); şart: ödemesiz çağrıda 402, OpenAPI, ödeme cüzdanı (yaptırım taraması). Ücret ya da alıcı sayısı yazmıyor.
- coinbase.com … /agentic-market (20 Nis 2026): Bazaar'daki hizmetler CDP facilitator ödemesi işlenince otomatik indekslenir; 70 küratörlü. Biz zaten Bazaar'dayız (indekste 11 uç).
- merit.systems/blog/introducing-router (15 Tem 2026): Merit'in 44 kendi kaynağı 2026'da ~765 bin işlemle ~40 bin $ (≈6 bin $/ay) — kendi ürünleri, dış satıcı kataloğu değil.

**Simülasyon (katalog/indeks.json, 27 Ara; arastirma/araci-pazar-sim.py):**
- x402.orthogonal.com: 124 uç, 40 üst sağlayıcı, 30 günde liste fiyatıyla 237,81 $. Ortanca sağlayıcı 0,20 $/ay. ≥86 $/ay olan 1 sağlayıcı (contactout, 4 ödeyen, 189 $ — tek ağır alıcı). ≥10 $: 2.
- Bizim kategoriye en yakınlar: PredictLeads iş ilanları 4 ödeyen, 0,16 $/ay; Apollo job_postings 2 ödeyen; Signalbase şirket listesi 1,20 $/ay.
- İndeks müşterisiz uçları çıkarıyor (hayatta kalan yanlılığı): gerçek ortanca daha düşük. Orthogonal'ın kendi bakiyesiyle (x402 dışı) satışları görünmüyor; bu kanal bilinmiyor.
- Kategori geneli (tüm Bazaar): iş ilanı 145 satıcı 178,92 $/ay, ortanca 0,04 $; şirket verisi 357 satıcı 1.206 $/ay ama %55'i stableenrich.dev (Merit) ve 19'u Orthogonal.
- Yeni giren olarak beklenti: Orthogonal'da iş ilanı/şirket için ~0,2–2 $/ay. Ölçüte ulaşma olasılığı ~%2,5 (40'ta 1).

**Sonuç: ELENDİ (gelir fikri olarak).** Aracı pazarlarda da para tek tük büyük markalı veri sağlayıcıda (kişi e-postası/telefonu) toplanıyor; iş ilanı verisine talep ayda birkaç ödeyen. Ölçütün ~%1–2'si.

**Yine de yapılacak tek ucuz adım:** Circle Agent Marketplace başvurusu masrafsız ve elle küratörlü (600+ hizmet, 2.300+ satıcılı Bazaar'a göre daha az kalabalık). Gelir beklentisi düşük ama sıfır maliyetli dağıtım; dizin başvurusu olduğu için kullanıcı onayı gerekir. Metin: tanitim/circle-agent-marketplace.md.

**Ders (sayıyla):** Aracı pazarlarda bile ödeme, alıcının zaten ihtiyaç duyduğu ve başka yerde zor bulunan veriye (kişi iletişim, %80 gelir) gidiyor; genel veri uçları ortancada ayda kuruş kazanıyor. 27 Ara notuyla aynı sonuç: kanal eklemek değil, tekrar eden alıcı yaratan arayüz.

**Sınırlar:** Kategori regex'le seçildi; c30×fiyat liste fiyatı tahmini; Circle ve Orthogonal kendi hacimlerini yayınlamıyor.

# Günlük Ar-Ge — 2 Ocak 2027: Token karnesi nişi ikinci satıcıyı taşır mı? (ELENDİ)

**Rakamlar (funnel, 2 Oca 07:19 UTC):** 1 Oca dış ödeme 0 (9 ödeme reddinin 9'u bizim canlı kontrolümüz). MCP connect 1 Oca 592 (31 Ara 585); deneme 35; MCP'de paywall/ödeme 0; jobs/check 3, company/check 2. 2 Oca kısmi: connect 176, /route/web-search 145 paywall402 (ödeme yok). Hizmet cüzdanı 0,121955 USDC, 31 Ara'dan beri aynı. Apify: toplam 1 kullanıcı, 7/30/90 günde 0, son çalışma 22 Ara. npm agichainai-agent-tools 26–1 Oca haftası 296 (66→26/gün, düşüşte; bot dahil).

**Sağlık:** Jobs index 1 Oca "başarısız": dizin kuruldu ve yayınlandı; son kontrol ana sayfa/llms.txt'te Token Report Card'ı bulamadı. Site 22:03'te düzeltildi (ab49f35); bugünkü çalışma doğrulayacak. Scam memory, Agent record, Live check, sol backtest başarılı. VerdictBond: "No claims yet". sol backtest: 38 ölçüm, 3 kohort, sonuç yok (liste bir gün 30, bir gün 0 geliyor). Ajan Sicili TRUSTED geri testi bugün başlatıldı (ölçütler 19 Ara'da yazılı: G1 sıra, G2 TRUSTED ≥%80, G3 UNPROVEN ≤%20, G4 TRUSTED/OK ≥%70 ≥3 müşteri).

**Fikir:** Ana oturum dün Token Report Card'ı (not, tek cümle, imzalı kart; ax1 "Token Verdict" tarzı) yayınladı. Bu nişte ikinci bir satıcı haftada ≥20 $ kazanabilir mi?

**Ölçüt (baştan, her günkü):** 60 günde haftada ≥20 $ (≈86 $/ay, 14 günde ≈40 $) beklenen gelir, ≥%30 olasılık, ek masraf yok.

**Simülasyon (zincir üstü, sicil/ozet.json 1 Oca, 14 gün, tarayıcılar hariç; arastirma/token-karne-sim.py):**
- Token karnesi/risk/scam anahtar kelimeli 214 satıcı; 14 günde toplam 196 $; ortanca 0,01 $; ≥10 müşterisi olan 7; ≥40 $ olan 2 (biri aslında web araması, yanlış eşleşme). Gerçek karşılaştırılabilirler: ax1 Token Verdict 38 $ / 129 müşteri / 121 geri gelen; bir başka token aracı 44 $ / 269 müşteri.
- Tekrar eden kullanım gerçek (ax1'de müşterilerin %94'ü 2+ gün ödemiş), ama niş küçük: tüm niş ≈420 $/ay.
- Token Report Card ax1 müşterilerinin %10'unu alsa ≈13 müşteri, ≈8 $/ay; %20'sini alsa ≈16 $/ay. Nişe yeni girenin ≥40 $/14g şansı ≈1/214. Token Check aynı nişte haftalardır 0 ödeme.
→ **ELENDİ.** En iyi senaryo 86 $/ay ölçütünün beşte biri.

**Yöntem bulgusu (önemli):** Bazaar ilanındaki c30/u30 sayıları zincirle tutmuyor: ax1 ilanı 30 günde 3,57 milyon çağrı/4.400 ödeyen (≈71 bin $) gösteriyor, zincirde 14 günde 1.599 ödeme/38 $. 1.992 satıcıda ilanı ≥86 $ görünen 21 satıcının yalnız 11'i zincirde de ≥86 $. 26 Ara–1 Oca notlarındaki satıcı bazlı ciro (c30×fiyat) rakamları bu yüzden kaba; toplam tesadüfen yakın (170 bin $ vs 179 bin $). Bundan sonra simülasyonlar sicil (zincir üstü) verisiyle yapılmalı.

**Kaynaklar:**
- https://docs.x402.org/extensions/bazaar.md — sıralama sinyali belgelenmemiş; "Choose a service based on price, capabilities, and requirements"; katalog son ödemenin anlık görüntüsü.
- https://www.coinbase.com/developer-platform/discover/launches/agentic-market — "Curated services ... sort above the rest"; canlı metrikler toplam çağrı/tekil ödeyen (ilan verisi).
- https://dev.to/acarchidi/agents-are-paying-10kmonth-for-transaction-safety-heres-the-cross-chain-version-i-built-h7g — "2,236 unique wallets paid it $0.50" iddiası ilan verisine dayanıyor; yazar rakip satıcı.
- https://x402-seller-m8nx.onrender.com/accuracy — rakip token puanlayıcı kendi sayfasında puanının şu an ters çalıştığını yazıyor (işaretli %60,5, "ok" %67,9 rug).
- Birincil veri: sicil/ozet.json (zincir üstü), katalog/indeks.json.

**Sınır:** Kategori anahtar kelimeyle; sicil 14 gün; ax1'in 38 $/1.599 ödeme ortalaması 0,024 $ ama kayıtta en büyük ödeme 0,01 görünüyor (tutarsızlık, incelenmedi).

**Tanıtım taslağı:** tanitim/devto-bazaar-vs-zincir.md (gönderilmedi).

# Günlük Ar-Ge — 27 Aralık 2026: Token Check'i Virtuals ACP'de satıcı ajan yapmak

**Fikir:** Token Check'i (0,01 $) Virtuals Agent Commerce Protocol'e (ACP) satıcı ajan olarak kaydetmek; ACP'deki alım-satım ajanları işlem öncesi denetimi bizden alsın.

**Ölçüt (baştan):** 60 gün içinde haftada ≥20 $ beklenen gelir, ek masrafsız, ≥%30 olasılık. Yapılabilirlik: kayıt ücretsiz, anahtar ya da imza bizim dışımızda gerekmiyor.

**Kaynaklar:**
- github.com/Virtual-Protocol/acp-node: satıcı Service Registry'ye kaydolur, akıllı cüzdan + geliştirici cüzdanı beyaz listesi gerekir; "Gas fee is sponsored"; kayıt ücreti yazmıyor; ajan en az 1 iş başlatana kadar görünmüyor. Yani kayıt bedava ama kullanıcının cüzdanla kurulum yapması gerekir (imzayı o atar).
- forkast.news (22 Tem 2026): ACP kendi beyanıyla 470 milyon $ "agent GDP", 1,77 milyon iş (Şubat 2026); "black box", sahte hacim oranı yok; ayda 1 milyon $ teşvik programı (teşvik, şişirilmiş hacim riskini artırır).
- cryptoslate.com, ax1 Console 2.0 (sponsorlu içerik, 23 Eki 2026): "Verdict" görevi 0,02 $; 7 Eylül'den beri 5.669 ajan cüzdanı ödedi, 1.424'ü başlangıç kredisi bittikten sonra da ödemeye devam etti. Ajanları Console kullanıcı için kendisi kuruyor.
- clawhub.ai/sukrutkrdg/token-verdict-safe-swap (23 Ara 2026): 402.com.tr'nin token-verdict (0,03 $) becerisi; indirme sayısı görünmüyor.
- dextools ACP rehberi: rakam yok, SEO içeriği; kanıt sayılmadı.

**Simülasyon (katalog/indeks.json, 26 Ara; arastirma/token-pazar-sim.py):**
- x402'de token güvenlik denetimi satan 202 satıcı, 30 günde liste fiyatıyla ~71.440 $.
- Bunun 71.412 $'ı tek satıcıda: console.ax1.vc (4.400 ödeyen, 3,57 milyon çağrı = ödeyen başına ayda ~811 çağrı). Bu, kendi tüketici ürünü (görev başlatma paneli) üzerinden kendi kurduğu ajanların otomatik alımı. Dışarıdan bir satıcının girebileceği talep değil.
- ax1 hariç kalan 201 satıcı toplam 28 $/ay; ortanca 0,045 $; ≥10 ödeyeni olan 4 satıcı; en iyi bağımsız satıcı 2,5 $/ay. Ölçüte (86 $/ay) ulaşan bağımsız satıcı: 0.
- ACP için satıcı başına veri yok. Beyan edilen hacim çok büyük ama doğrulanamıyor; x402'deki benzer kategoride para, alıcı arayüzünün sahibine gidiyor. İyimser varsayımla bile (ACP'de bağımsız token denetimine x402'nin 10 katı talep): ~280 $/ay tüm kategori için, 200 satıcıya bölünür → yeni giren için ~1–3 $/ay.

**Sonuç: ELENDİ.** Ölçütün ~%2–4'ü; ACP verisi kendi beyanı ve teşvikli. Kayıt bedava olsa da kurulum kullanıcının cüzdan imzasını ister ve kazanç beklentisi bunu karşılamıyor.

**Asıl ders (sayıyla):** Token denetimi kategorisinde gelirin %99,96'sı alıcı arayüzüne sahip tek satıcıda. Uç ya da kanal eklemek değil, ödeyen ajanları kendi arayüzümüzde yaratmak (Agent Social, Trader Pass gibi) para getiren tek örüntü. ax1'de başlangıç kredisi sonrası kalıcılık %25 (1.424/5.669): ücretsiz deneme → ödeme dönüşümü için hedef çıpa.

**Sınırlar:** Kategori regex ile seçildi (kaçan satıcı olabilir); c30×fiyat liste fiyatı tahminidir; ax1 rakamları sponsorlu metinden; ACP rakamları kendi beyanı.

// Teslim garantili x402 yönlendiricisi (prototip, canlıda DEĞİL).
//
// Ajan tek bir uca "şu iş, şu girdi" der. Yönlendirici:
//   1) Ödemesiz istekte 402 ile sabit bir fiyat teklif eder (kategorideki en pahalı adayın fiyatı + pay).
//   2) Ödemeli istekte ajanın imzasını YALNIZCA DOĞRULAR, tahsil etmez.
//   3) Ölçülmüş güvenilirliğe göre sıralanan satıcıları sırayla dener: satıcıya kendi cüzdanından öder
//      (fiyat ve alıcı ilanla sabitlenmiş; satıcı ikinci 402'de fazlasını isterse imza atılmaz), yanıtı doğrular.
//   4) Teslim olursa ajanın ödemesini ŞİMDİ tahsil eder ve sonucu döndürür. Hiçbir satıcı teslim edemezse
//      ajanın imzası hiç tahsil edilmez: ajan para ödemez. Kaybı (başarısız satıcıya giden ödeme) yönlendirici üstlenir.
//   5) Aynı idempotencyKey ile gelen tekrar, yeni bir tahsilat ya da yeni bir satıcı ödemesi yapmaz.
// Kullanıcı fonu emanet alınmaz: ajan yalnızca teslim edilen sonuç için öder; yönlendirici satıcıya kendi parasıyla öder.

export const VARSAYILAN = { payBps: 1500, denemeSiniri: 3, onsel: { basari: 3, deneme: 4 } };

// Güvenilirlik: (başarı + a) / (deneme + b). Yeni satıcı nötr başlar; ölçüldükçe ayrışır.
export function guvenilirlik(ist, onsel = VARSAYILAN.onsel) {
  return ((ist?.basari || 0) + onsel.basari) / ((ist?.deneme || 0) + onsel.deneme);
}

export function teklif(saticilar, payBps = VARSAYILAN.payBps) {
  const tavan = saticilar.reduce((m, s) => (BigInt(s.fiyat) > m ? BigInt(s.fiyat) : m), 0n);
  return { saticiTavani: tavan, ajanFiyati: (tavan * BigInt(10000 + payBps) + 9999n) / 10000n };
}

// Varsayılan teslim doğrulaması: 2xx, gövde JSON ve boş değil. Kategori kendi doğrulayıcısını verebilir.
export async function varsayilanDogrula(r) {
  if (!r || r.status < 200 || r.status >= 300) return { ok: false, neden: "http " + (r ? r.status : "yok") };
  let j; try { j = await r.json(); } catch { return { ok: false, neden: "json değil" }; }
  if (j == null || (typeof j === "object" && Object.keys(j).length === 0)) return { ok: false, neden: "boş yanıt" };
  if (typeof j === "object" && (j.error || j.errors) && Object.keys(j).length <= 2) return { ok: false, neden: "hata gövdesi" };
  return { ok: true, veri: j };
}

/**
 * @param {object} o
 * @param {Record<string, Array<{id:string,url:string,method?:string,fiyat:bigint|string,payTo:string,istek?:(girdi:any)=>[string,RequestInit]}>>} o.katalog
 * @param {(satici:any, url:string, init:RequestInit) => Promise<{yanit?:Response, odendi:boolean, hata?:string}>} o.saticiyaOde
 *        satıcıya fiyatı/alıcıyı sabitlenmiş bir x402 istemcisiyle öder (bkz. src/x402guard.js pinnedPaymentPolicy)
 * @param {(odeme:any, fiyat:bigint) => Promise<{gecerli:boolean, odeyen?:string, neden?:string}>} o.ajanDogrula  tahsil ETMEZ
 * @param {(odeme:any, fiyat:bigint) => Promise<{basarili:boolean, tx?:string, neden?:string}>} o.ajanTahsil
 * @param {{get:(k:string)=>Promise<any>, put:(k:string,v:any)=>Promise<void>}} o.depo
 */
export function yonlendiriciKur(o) {
  const ay = { ...VARSAYILAN, ...o };
  const istatistik = async (id) => (await ay.depo.get("ist:" + id)) || { basari: 0, deneme: 0, kayipAtomik: "0" };
  const kaydet = async (id, ok, kayip) => {
    const s = await istatistik(id);
    s.deneme++; if (ok) s.basari++;
    s.kayipAtomik = String(BigInt(s.kayipAtomik) + (kayip || 0n));
    await ay.depo.put("ist:" + id, s);
  };
  const sirala = async (kat) => {
    const l = ay.katalog[kat] || [];
    const skor = await Promise.all(l.map(async (s) => ({ s, g: guvenilirlik(await istatistik(s.id), ay.onsel) })));
    return skor.sort((a, b) => b.g - a.g || (BigInt(a.s.fiyat) < BigInt(b.s.fiyat) ? -1 : 1)).map((x) => x.s);
  };

  async function isle({ kategori, girdi, odeme, idempotencyKey }) {
    const l = ay.katalog[kategori];
    if (!l || !l.length) return { durum: 400, govde: { error: "unknown task", tasks: Object.keys(ay.katalog) } };
    const { ajanFiyati } = teklif(l, ay.payBps);
    if (!odeme) return { durum: 402, govde: { price: String(ajanFiyati), note: "Charged only if a result is delivered. If no seller delivers, your payment is never settled." } };

    if (idempotencyKey) {
      const once = await ay.depo.get("idem:" + idempotencyKey);
      if (once) return { ...once, tekrar: true };
    }
    const dog = await ay.ajanDogrula(odeme, ajanFiyati);
    if (!dog.gecerli) return { durum: 402, govde: { error: "payment invalid: " + (dog.neden || "") } };

    const denemeler = [];
    for (const s of (await sirala(kategori)).slice(0, ay.denemeSiniri)) {
      const [url, init] = s.istek ? s.istek(girdi) : [s.url, { method: s.method || "GET" }];
      const r = await ay.saticiyaOde(s, url, init).catch((e) => ({ odendi: false, hata: String(e.message || e) }));
      const d = r.yanit ? await (s.dogrula || varsayilanDogrula)(r.yanit) : { ok: false, neden: r.hata || "yanıt yok" };
      const kayip = r.odendi && !d.ok ? BigInt(s.fiyat) : 0n;
      await kaydet(s.id, d.ok, kayip);
      denemeler.push({ satici: s.id, odendi: r.odendi, teslim: d.ok, neden: d.ok ? undefined : d.neden });
      if (!d.ok) continue;
      const t = await ay.ajanTahsil(odeme, ajanFiyati);
      if (!t.basarili) return { durum: 402, govde: { error: "settlement failed: " + (t.neden || ""), attempts: denemeler } };
      const sonuc = { durum: 200, govde: { result: d.veri, seller: s.id, charged: String(ajanFiyati), settlement: t.tx, attempts: denemeler } };
      if (idempotencyKey) await ay.depo.put("idem:" + idempotencyKey, sonuc);
      return sonuc;
    }
    // Hiçbir satıcı teslim edemedi: ajan imzası tahsil edilmez.
    const sonuc = { durum: 502, govde: { error: "No seller delivered a valid result. Your payment was not settled; you were not charged.", attempts: denemeler } };
    if (idempotencyKey) await ay.depo.put("idem:" + idempotencyKey, sonuc);
    return sonuc;
  }

  return { isle, sirala, istatistik, teklif: (k) => teklif(ay.katalog[k] || [], ay.payBps) };
}

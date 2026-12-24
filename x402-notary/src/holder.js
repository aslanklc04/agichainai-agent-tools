// AGI geçişi: bir cüzdan belirli miktarda AGI'yi yakma adresine gönderir (zincirde kalıcı yakım),
// POST /pass/activate ile işlemini bildirir ve 30 gün boyunca ücretli uç noktaları günlük limit
// dahilinde ücretsiz kullanır. Süre dolunca yeniden yakmak gerekir: hiçbir erişim süresiz değildir.
// İsteklerde cüzdan, imzalı bir başlıkla kendini kanıtlar (imza zincire gitmez, para hareketi yok).
//
// Başlık:  AGI-HOLDER: base64(JSON { address, issuedAt, signature })
// İmzalanan mesaj (EIP-191 personal_sign):
//   "AGIChainAI holder access\nAddress: <address>\nIssued: <issuedAt>"
// issuedAt: ISO zaman; en fazla 15 dakika eski olabilir.
import { getAddress, parseAbi, parseAbiItem } from "viem";

export const HOLDER_MESAJ = (adres, zaman) => `AGIChainAI holder access\nAddress: ${getAddress(adres)}\nIssued: ${zaman}`;
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const YAKMA = ["0x000000000000000000000000000000000000dead", "0x0000000000000000000000000000000000000000"];
export const GECIS_GUN = 30;

// Yakım işlemini doğrular ve geçişi etkinleştirir (ya da uzatır).
export async function gecisEtkinlestir({ okur, kv, agi, minimum, tx, simdiMs = Date.now() }) {
  const hata = (m) => { const e = new Error(m); e.kullanici = true; return e; };
  if (!kv) throw new Error("pass storage not configured");
  if (!/^0x[0-9a-fA-F]{64}$/.test(tx || "")) throw hata("tx must be a 0x-prefixed transaction hash");
  if (await kv.get("pt:" + tx.toLowerCase())) throw hata("this burn transaction was already used for a pass");
  let rc;
  try { rc = await okur.getTransactionReceipt({ hash: tx }); } catch { throw hata("transaction not found on Base (wait for confirmation and retry)"); }
  if (rc.status !== "success") throw hata("transaction failed");
  const blok = await okur.getBlock({ blockNumber: rc.blockNumber });
  if (simdiMs / 1000 - Number(blok.timestamp) > 2 * 86400) throw hata("burn transaction is older than 48 hours");
  let kimden = null, toplam = 0n;
  for (const l of rc.logs) {
    if (l.address.toLowerCase() !== agi.toLowerCase() || l.topics[0] !== TRANSFER || l.topics.length < 3) continue;
    const to = "0x" + l.topics[2].slice(26);
    if (!YAKMA.includes(to.toLowerCase())) continue;
    const from = getAddress("0x" + l.topics[1].slice(26));
    if (kimden && from !== kimden) continue;
    kimden = from; toplam += BigInt(l.data);
  }
  if (!kimden) throw hata("no AGI burn (transfer to 0x…dEaD) found in this transaction");
  if (toplam < minimum) throw hata(`burned ${toplam / 10n ** 18n} AGI; a pass needs at least ${minimum / 10n ** 18n} AGI`);
  const anahtar = "pass:" + kimden.toLowerCase();
  const mevcut = Number((await kv.get(anahtar)) || 0);
  const kat = toplam / minimum; // 2 kat yakım = 60 gün, en fazla 12 kat
  const sure = Number(kat > 12n ? 12n : kat) * GECIS_GUN * 86400 * 1000;
  const bitis = Math.max(mevcut, simdiMs) + sure;
  await kv.put(anahtar, String(bitis), { expiration: Math.floor(bitis / 1000) + 86400 });
  await kv.put("pt:" + tx.toLowerCase(), kimden, { expirationTtl: 400 * 86400 });
  return { address: kimden, burnedAgi: (toplam / 10n ** 18n).toString(), expiresAt: new Date(bitis).toISOString() };
}

export async function gecisDurumu(kv, adres, simdiMs = Date.now()) {
  const bitis = kv ? Number((await kv.get("pass:" + getAddress(adres).toLowerCase())) || 0) : 0;
  return { address: getAddress(adres), active: bitis > simdiMs, expiresAt: bitis ? new Date(bitis).toISOString() : null };
}

export function holderBaslikCoz(deger) {
  try {
    const j = JSON.parse(atob(String(deger).trim()));
    if (!/^0x[0-9a-fA-F]{40}$/.test(j.address) || !j.issuedAt || !/^0x[0-9a-fA-F]+$/.test(j.signature)) return null;
    return j;
  } catch { return null; }
}

// ───── AGI tutma kademesi (yakım yok) ─────
// Geçiş, AGI'yi harcatıyor (yakım). Tutma kademesi ise AGI'yi elde tutana küçük bir günlük ücretsiz kota verir.
// Ölçü, cüzdanın son 24 saatteki (blok süresinden ölçülen) EN DÜŞÜK bakiyesidir (şimdiki bakiye + o penceredeki Transfer kayıtları geriye
// doğru oynatılarak bulunur; arşiv düğümü gerekmez). Böylece aynı tokenlar cüzdandan cüzdana gezdirilerek
// çoğaltılamaz: her token birimi aynı anda en fazla bir cüzdana kota açar ve yeni cüzdan 24 saat bekler.
// Getiri, faiz ya da ödül yok: yalnızca hizmete erişim (ücretsiz kontrol hakkı).
const TRANSFER_OLAY = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
const ERC20_BAKIYE = parseAbi(["function balanceOf(address) view returns (uint256)"]);
export const TUTMA_PENCERE_SN = 86400; // pencere gerçek zamanla: 24 saat
export const TUTMA_PENCERE_BLOK = 43200n; // eski sabit (2 sn/blok varsayımı); yalnız ölçüm yapılamazsa alt sınır olarak kullanılmaz
// Base blok süresi 2 sn'den 0,2 sn'ye indi (14 Aralık 2026'da ölçüldü): 43.200 blok artık ~2,4 saat.
// Pencere blok sayısı, son 100.000 bloğun zaman damgalarından ölçülür ve 1 saat önbellekte tutulur.
let blokOnbellek = null;
export async function pencereBlokHesapla(okur, son, simdiMs = Date.now()) {
  if (blokOnbellek && simdiMs - blokOnbellek.t < 3600_000) return blokOnbellek.v;
  const ornek = son > 100000n ? 100000n : son;
  const [a, b] = await Promise.all([okur.getBlock({ blockNumber: son }), okur.getBlock({ blockNumber: son - ornek })]);
  const sn = Number(a.timestamp - b.timestamp) / Number(ornek);
  if (!(sn > 0)) throw new Error("block time unavailable");
  const v = BigInt(Math.ceil(TUTMA_PENCERE_SN / sn));
  blokOnbellek = { t: simdiMs, v };
  return v;
}
export const _pencereSifirla = () => { blokOnbellek = null; };
// Workers ücretsiz planı istek başına 50 alt istek tanır: getLogs parça sayısı bununla sınırlı.
const AZAMI_PARCA = 20;

export async function enDusukBakiye({ okur, agi, adres, pencereBlok, parca = 50000n }) {
  const a = getAddress(adres);
  const son = await okur.getBlockNumber({ cacheTime: 0 });
  if (pencereBlok == null) pencereBlok = await pencereBlokHesapla(okur, son);
  const bakiye = await okur.readContract({ address: agi, abi: ERC20_BAKIYE, functionName: "balanceOf", args: [a], blockNumber: son });
  const bas = son > pencereBlok ? son - pencereBlok : 0n;
  const kayitlar = new Map();
  // Some RPCs cap eth_getLogs block ranges; on a range error the chunk is halved (down to 500 blocks) and retried.
  const aralikHatasi = (e) => /range|block range|too many|limit|exceed|10000|query returned more than/i.test(String(e?.details || e?.shortMessage || e?.message || ""));
  let ust = son, sayac = 0;
  while (ust >= bas) {
    if (++sayac > AZAMI_PARCA) throw new Error("balance history needs too many log queries right now");
    const alt = ust - parca + 1n > bas ? ust - parca + 1n : bas;
    try {
      for (const args of [{ from: a }, { to: a }]) {
        for (const l of await okur.getLogs({ address: agi, event: TRANSFER_OLAY, args, fromBlock: alt, toBlock: ust })) kayitlar.set(l.transactionHash + ":" + l.logIndex, l);
      }
    } catch (e) {
      if (parca > 500n && aralikHatasi(e)) { parca = parca / 2n; sayac--; continue; }
      throw e;
    }
    if (alt === bas) break;
    ust = alt - 1n;
  }
  // En yeniden eskiye: her transferden önceki bakiyeyi bul, en düşüğünü tut.
  const sirali = [...kayitlar.values()].sort((x, y) => (x.blockNumber === y.blockNumber ? y.logIndex - x.logIndex : x.blockNumber > y.blockNumber ? -1 : 1));
  let simdiki = bakiye, enDusuk = bakiye;
  for (const l of sirali) {
    const deger = l.args.value;
    if (getAddress(l.args.to) === a) simdiki -= deger;
    if (getAddress(l.args.from) === a) simdiki += deger;
    if (simdiki < enDusuk) enDusuk = simdiki;
  }
  if (enDusuk < 0n) enDusuk = 0n; // olmamalı; tutarsız düğüm yanıtına karşı
  return { address: a, balance: bakiye, minBalance: enDusuk, fromBlock: bas, toBlock: son, transfers: sirali.length };
}

export const ORNEK = 12;
/** Son 24 saatten rastgele anlarda (ve şimdi) bakiyenin en düşüğü. Anlar önceden bilinmez: tokenı gezdirerek birden çok cüzdan üye olamaz. */
export async function ornekBakiye({ okur, arsiv, agi, adres, rastgele = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 }) {
  const a = getAddress(adres), son = await okur.getBlockNumber({ cacheTime: 0 }), p = await pencereBlokHesapla(okur, son), oku = (o, b) => o.readContract({ address: agi, abi: ERC20_BAKIYE, functionName: "balanceOf", args: [a], ...(b ? { blockNumber: b } : {}) }), simdiki = await oku(okur);
  if (simdiki === 0n) return { address: a, balance: 0n, minBalance: 0n };
  const L = await Promise.all([son - p, ...Array.from({ length: ORNEK - 1 }, () => son - BigInt(Math.floor(rastgele() * Number(p))) - 1n)].map((b) => oku(arsiv, b > 0n ? b : 1n))); return { address: a, balance: simdiki, minBalance: L.reduce((x, y) => (y < x ? y : x), simdiki) };
}

// Önbellekli (1 saat) tutma durumu: RPC yükünü sınırlar.
export async function tutmaDurumu({ okur, kv, agi, adres, minimum, pencereBlok, arsiv, simdiMs = Date.now() }) {
  const anahtar = "hb:" + getAddress(adres).toLowerCase();
  if (kv) {
    const o = await kv.get(anahtar);
    if (o) { const j = JSON.parse(o); if (simdiMs - j.t < 3600_000) return { ...j, minBalance: BigInt(j.minBalance), eligible: BigInt(j.minBalance) >= minimum, cached: true }; }
  }
  const r = arsiv ? await ornekBakiye({ okur, arsiv, agi, adres }) : await enDusukBakiye({ okur, agi, adres, pencereBlok });
  if (kv) await kv.put(anahtar, JSON.stringify({ address: r.address, minBalance: String(r.minBalance), t: simdiMs }), { expirationTtl: 7200 });
  return { address: r.address, minBalance: r.minBalance, t: simdiMs, eligible: r.minBalance >= minimum, cached: false };
}

/**
 * Geçiş varsa geçiş limitini, yoksa ve `tutma` verildiyse tutma kademesini uygular.
 * @param tutma {{ minimum: bigint, gunluk: number, pencereBlok?: bigint } | undefined}
 * @returns {{ ok: true, address, type: "agi-pass"|"agi-hold", passExpiresAt, remaining } | { ok: false, reason }}
 */
export async function holderDogrula({ okur, kv, agi, minimum, gunluk, baslik, simdiMs = Date.now(), onek = "h", tutma }) {
  const j = holderBaslikCoz(baslik);
  if (!j) return { ok: false, reason: "malformed AGI-HOLDER header" };
  const t = Date.parse(j.issuedAt);
  if (!Number.isFinite(t) || Math.abs(simdiMs - t) > 15 * 60 * 1000) return { ok: false, reason: "AGI-HOLDER signature expired (issuedAt must be within 15 minutes)" };
  let gecerli = false;
  try { gecerli = await okur.verifyMessage({ address: j.address, message: HOLDER_MESAJ(j.address, j.issuedAt), signature: j.signature }); } catch {}
  if (!gecerli) return { ok: false, reason: "AGI-HOLDER signature does not match the address" };
  const adres = getAddress(j.address);
  const g = await gecisDurumu(kv, adres, simdiMs);
  const gecisYok = `no active AGI pass for ${adres}${g.expiresAt ? " (expired " + g.expiresAt + ")" : ""}: burn ${minimum / 10n ** 18n} AGI to 0x000000000000000000000000000000000000dEaD and POST the tx hash to /pass/activate for ${GECIS_GUN} days of access`;
  let tur = "agi-pass", limit = gunluk, sayacOnek = onek;
  if (!g.active) {
    if (!tutma) return { ok: false, reason: gecisYok };
    let t;
    try { t = await tutmaDurumu({ okur, kv, agi, adres, minimum: tutma.minimum, pencereBlok: tutma.pencereBlok, arsiv: tutma.arsiv, simdiMs }); }
    catch { return { ok: false, reason: "could not read AGI balance history right now; try again" }; }
    if (!t.eligible) return { ok: false, reason: `${gecisYok}; or hold at least ${tutma.minimum / 10n ** 18n} AGI for 24 hours for ${tutma.gunluk} free calls a day (lowest balance in the last 24 h: ${t.minBalance / 10n ** 18n} AGI)` };
    tur = "agi-hold"; limit = tutma.gunluk; sayacOnek = onek + "t";
  }
  let kalan = limit;
  if (kv) {
    const gun = new Date(simdiMs).toISOString().slice(0, 10);
    const anahtar = `${sayacOnek}:${adres.toLowerCase()}:${gun}`;
    const kullanilan = Number((await kv.get(anahtar)) || 0);
    if (kullanilan >= limit) return { ok: false, reason: `${tur === "agi-hold" ? "AGI holding" : "holder"} daily limit of ${limit} calls reached; resets at 00:00 UTC` };
    await kv.put(anahtar, String(kullanilan + 1), { expirationTtl: 2 * 86400 });
    kalan = limit - kullanilan - 1;
  }
  return { ok: true, address: adres, type: tur, passExpiresAt: tur === "agi-pass" ? g.expiresAt : null, remaining: kalan };
}

// Ücretsiz önizleme için IP başına günlük sayaç.
export async function ipSiniri(kv, ip, sinir, simdiMs = Date.now()) {
  if (!kv || !ip) return { ok: true, remaining: sinir };
  const anahtar = `l:${ip}:${new Date(simdiMs).toISOString().slice(0, 10)}`;
  const n = Number((await kv.get(anahtar)) || 0);
  if (n >= sinir) return { ok: false, remaining: 0 };
  await kv.put(anahtar, String(n + 1), { expirationTtl: 2 * 86400 });
  return { ok: true, remaining: sinir - n - 1 };
}

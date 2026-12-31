// Sağlam ödeme (31 Aralık 2026, kurucu isteği: bütün hizmetlerde kolaylık ve en yüksek güvenlik). Üç durum kapanır:
// 1) Para zincirde çekildi ama ödeme aracısı geç ya da hatalı cevap verdi: zincirden doğrulanır, hizmet verilir.
// 2) Ödeme tamam, cevap yolda kayboldu: aynı istek aynı ödeme başlığıyla 15 dakika içinde tekrar gelirse aynı cevap verilir, para çekilmez.
// 3) Aynı ödeme aynı anda iki istekte kullanıldı: yalnız biri işlenir.
// Saklanan cevap, ödeme imzasından + istekten + ağ adresinden (ya da Idempotency-Key'den) türetilen anahtarla kilitlidir. Anahtar saklanmaz: biz de açamayız.
// İmza ödemeyle birlikte zincirde görünür olduğu için tek başına yetmez; ağ adresi ya da gizli Idempotency-Key şarttır.
import { parseAbi } from "viem";
export const TEKRAR_SN = 900, EN_BUYUK = 250_000, KAYIT_GUN = 2;
const enc = new TextEncoder(), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""), sha = (t) => crypto.subtle.digest("SHA-256", typeof t === "string" ? enc.encode(t) : t);
const b64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, coz64 = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));

export async function tekrarAnahtari({ odeme, bakiye, idem, ip, istek, govde }) {
  const i = /^[\w.:-]{16,128}$/.test(String(idem || "")) ? "k:" + idem : null; if (!odeme && !(bakiye && i)) return null; const kisi = i || (ip ? "a:" + ip : null); if (!kisi) return null;
  const m = [odeme || bakiye, kisi, istek, hex(await sha(govde || ""))].join("\n"); return { k: hex(await sha("yer\n" + m)), aes: await crypto.subtle.importKey("raw", await sha("kilit\n" + m), "AES-GCM", false, ["encrypt", "decrypt"]) };
}
export async function kilitle(aes, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, enc.encode(JSON.stringify(o)))), t = new Uint8Array(12 + c.length); t.set(iv); t.set(c, 12); return b64(t); }
export async function ac(aes, v) { try { const t = coz64(v); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: t.slice(0, 12) }, aes, t.slice(12)))); } catch { return null; } }

/** Ödemenin tek kimliği: Base'de imzalayan + nonce, Solana'da işlemin özeti. */
export async function odemeNo(y) { const p = y?.payload, z = p?.authorization; if (z?.from && z?.nonce) return "e:" + String(z.from).toLowerCase() + ":" + String(z.nonce).toLowerCase(); return typeof p?.transaction === "string" ? "s:" + hex(await sha(p.transaction)) : null; }

// ── Kasa nesnesinde (tek iş parçacığı) ──
export const SAGLAM_TABLO = ["tekrar(k TEXT PRIMARY KEY, v TEXT, son INTEGER)", "tahsilat(n TEXT PRIMARY KEY, hal TEXT, zaman INTEGER)"];
const temizle = (D, simdi) => { D.sql.exec("DELETE FROM tekrar WHERE son<?", simdi); D.sql.exec("DELETE FROM tahsilat WHERE zaman<?", simdi - KAYIT_GUN * 864e5); };
export const SAGLAM_ISLEM = {
  async tekrarYaz(D, { k, v, simdi = Date.now() }) { temizle(D, simdi); if (typeof v !== "string" || v.length > EN_BUYUK * 1.5) return {}; D.sql.exec("INSERT OR REPLACE INTO tekrar VALUES(?,?,?)", k, v, simdi + TEKRAR_SN * 1000); try { if (!(await D.d.storage.getAlarm?.())) await D.d.storage.setAlarm?.(simdi + TEKRAR_SN * 1000 + 1000); } catch {} return { yazildi: true }; },
  tekrarOku(D, { k, simdi = Date.now() }) { return { v: D.bir("SELECT v FROM tekrar WHERE k=? AND son>=?", k, simdi)?.v || null }; },
  /** is: işleniyor · bitti: kullanıldı · belirsiz: sonucu bilinmeyen tahsilat (zincire bakılır) */
  tahsilAl(D, { n, simdi = Date.now() }) { const x = D.bir("SELECT * FROM tahsilat WHERE n=?", n); if (x?.hal === "bitti") return { hata: "used" }; if (x?.hal === "is" && simdi - x.zaman < 120e3) return { hata: "busy" }; D.sql.exec("INSERT INTO tahsilat VALUES(?,'is',?) ON CONFLICT(n) DO UPDATE SET hal='is', zaman=excluded.zaman", n, simdi); return { belirsiz: !!x }; },
  tahsilBit(D, { n, hal, simdi = Date.now() }) { if (hal === "bos") D.sql.exec("DELETE FROM tahsilat WHERE n=? AND hal<>'bitti'", n); else D.sql.exec("INSERT INTO tahsilat VALUES(?,?,?) ON CONFLICT(n) DO UPDATE SET hal=excluded.hal, zaman=excluded.zaman", n, hal === "bitti" ? "bitti" : "belirsiz", simdi); return {}; },
  tahsilBak(D, { n }) { return { hal: D.bir("SELECT hal FROM tahsilat WHERE n=?", n)?.hal || null }; },
};
export async function saglamAlarm(D, simdi = Date.now()) { temizle(D, simdi); const e = D.bir("SELECT MIN(son) m FROM tekrar")?.m; if (e) await D.d.storage.setAlarm(Math.max(simdi + 1000, e + 1000)); }

// ── Zincirde: bu imza gerçekten bize, tam tutarla ödendi mi? ──
const ABI = parseAbi(["function authorizationState(address,bytes32) view returns (bool)"]), KULLANILDI = { type: "event", name: "AuthorizationUsed", inputs: [{ type: "address", name: "authorizer", indexed: true }, { type: "bytes32", name: "nonce", indexed: true }] }, TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const ad = (t) => "0x" + String(t || "").slice(26).toLowerCase();
/** İptal de "kullanıldı" görünür; bu yüzden işlem bulunur ve içindeki aktarım (gönderen, alıcı, tutar) tek tek karşılaştırılır. */
export async function zincirdeTahsil(okur, z, s) {
  if (!z?.from || !/^0x[0-9a-f]{64}$/i.test(String(z.nonce)) || !/^eip155:/.test(s.network)) return null;
  if (!(await okur.readContract({ address: s.asset, abi: ABI, functionName: "authorizationState", args: [z.from, z.nonce] }))) return null;
  const son = await okur.getBlockNumber({ cacheTime: 0 }), L = await okur.getLogs({ address: s.asset, event: KULLANILDI, args: { authorizer: z.from, nonce: z.nonce }, fromBlock: son > 9000n ? son - 9000n : 0n, toBlock: son }); if (!L.length) return null;
  const r = await okur.getTransactionReceipt({ hash: L[0].transactionHash }); if (r.status !== "success") return null;
  const uygun = r.logs.some((l) => l.address.toLowerCase() === s.asset.toLowerCase() && l.topics[0] === TRANSFER && ad(l.topics[1]) === z.from.toLowerCase() && ad(l.topics[2]) === s.payTo.toLowerCase() && BigInt(l.data) === BigInt(s.amount));
  return uygun ? { success: true, transaction: L[0].transactionHash, network: s.network, payer: z.from } : null;
}
const KESIN = /insufficient|invalid[_ ](signature|exact|payload|network|scheme|request)|expired|valid_before|not match|recipient|too low|unsupported/i, bekle = (ms) => new Promise((r) => setTimeout(r, ms));
/** Ödeme aracısının tahsilatını sarar. kasa: (yol, gövde) → Kasa nesnesi; yoksa eskisi gibi çalışır. */
export async function saglamTahsil({ y, s, tahsil, kasa, okur, ara = [0, 1500, 3000] }) {
  const n = await odemeNo(y), z = y?.payload?.authorization, yaz = (hal) => (kasa ? kasa("tahsilBit", { n, hal }).catch(() => {}) : null); if (!n) return tahsil(); let al = null;
  if (kasa) { al = await kasa("tahsilAl", { n }).catch(() => null); if (al?.hata) return { success: false, errorReason: al.hata === "used" ? "this payment was already used. If the answer got lost, send exactly the same request again from the same network within 15 minutes" : "this payment is being processed by another request; wait a few seconds, then send the same request again" }; }
  const bak = () => (z ? zincirdeTahsil(okur, z, s).catch(() => null) : null); if (al?.belirsiz) { const b = await bak(); if (b) { await yaz("bitti"); return b; } }
  let t = null, h = null; try { t = await tahsil(); } catch (e) { h = e; } if (t?.success) { await yaz("bitti"); return t; }
  const neden = String(t?.errorReason || t?.errorMessage || h?.message || ""), kesin = KESIN.test(neden) && !/nonce|already|used/i.test(neden); // "zaten kullanılmış": para az önce çekilmiş olabilir
  if (z && al && !kesin) for (const ms of ara) { if (ms) await bekle(ms); const b = await bak(); if (b) { console.log("SETTLE_RECOVERED"); await yaz("bitti"); return b; } }
  await yaz(kesin ? "bos" : "belirsiz"); if (h) throw h; return t;
}
/** Doğrulama reddedildiyse: daha önce sonucu belirsiz kalan bir tahsilat sonradan zincire yazılmış mı? */
export async function saglamDogrula({ y, s, dogrula, kasa, okur }) {
  let d = null, h = null; try { d = await dogrula(); } catch (e) { h = e; } if (d?.isValid) return d; const z = y?.payload?.authorization;
  if (kasa && z?.nonce) try { if ((await kasa("tahsilBak", { n: await odemeNo(y) }))?.hal === "belirsiz" && (await zincirdeTahsil(okur, z, s))) return { isValid: true, payer: z.from }; } catch {} if (h) throw h; return d;
}

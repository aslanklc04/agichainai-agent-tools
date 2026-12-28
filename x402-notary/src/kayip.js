// Kayıp Para Bulucu (28 Aralık 2026, kurucu kararı: pay %20). Solana'da boş token hesaplarında kalan depozito ve kira indiriminden sonra hesaplarda kalan fazlalık.
// Anahtar istenmez, imza atılmaz: yalnız okunur, imzasız işlem hazırlanır ve ağda denenir (simulateTransaction). Pay aynı işlemin içindedir; para dönmezse pay da yoktur.
export const PAY_BPS = 2000, AZAMI_ISLEM = 8, FAZLA_ALT = 100_000n;
export const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", TOKEN22 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb", SISTEM = "11111111111111111111111111111111";
const A = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz", kul = (m, kod = "bad_input") => Object.assign(new Error(m), { kullanici: true, kod });
export function b58coz(s) { let n = 0n; for (const c of String(s)) { const i = A.indexOf(c); if (i < 0) return null; n = n * 58n + BigInt(i); } const b = []; while (n) { b.unshift(Number(n & 255n)); n >>= 8n; } for (const c of s) { if (c !== "1") break; b.unshift(0); } return Uint8Array.from(b); }
export function b58(b) { let n = 0n, s = ""; for (const x of b) n = n * 256n + BigInt(x); while (n) { s = A[Number(n % 58n)] + s; n /= 58n; } for (const x of b) { if (x) break; s = "1" + s; } return s; }
const b64coz = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), b64 = (b) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
export const solAdres = (x) => { const s = String(x ?? "").trim(); if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s) || b58coz(s)?.length !== 32) throw kul("wallet must be a Solana address (base58)"); return s; };
const u16 = (d, i) => d[i] | (d[i + 1] << 8), u32 = (d, i) => u16(d, i) + u16(d, i + 2) * 65536, u64 = (d, i) => { let n = 0n; for (let k = 7; k >= 0; k--) n = n * 256n + BigInt(d[i + k]); return n; };
/** Hesap verisi → durum. Token-2022 eklerinde bekleyen ücret ya da gizli bakiye varsa kapatılmaz. */
export function hesapOku({ pubkey, account }, program, wallet) {
  const d = b64coz(account.data[0]); if (d.length < 165) return null; const h = { adres: pubkey, program, boy: d.length, lamport: BigInt(account.lamports), mint: b58(d.slice(0, 32)), miktar: u64(d, 64), donmus: d[108] === 2, native: u32(d, 109) === 1, engel: null };
  if (b58(d.slice(32, 64)) !== wallet) return null; if (u32(d, 129) === 1 && b58(d.slice(133, 165)) !== wallet) h.engel = "another address may close it";
  if (d.length > 166) for (let i = 166; i + 4 <= d.length; ) { const t = u16(d, i), n = u16(d, i + 2); if (!t) break; if (t === 2 && n >= 8 && u64(d, i + 4) > 0n) h.engel = "transfer fees are still held in it"; if (t === 5) h.engel = "it may hold a confidential balance"; i += 4 + n; }
  return h;
}
const kisa = (n) => { const b = []; do { b.push((n & 127) | (n > 127 ? 128 : 0)); n >>= 7; } while (n); return b; };
/** Eski biçim (legacy) imzasız işlem. I: [{ tur: "kapat" | "fazla", adres, program }] */
export function islemKur({ wallet, I, pay, alici, blockhash }) {
  const P = [...new Set(I.map((x) => x.program))], K = [wallet, ...I.map((x) => x.adres), ...(pay > 0n ? [alici] : []), ...P, ...(pay > 0n ? [SISTEM] : [])], ix = new Map(K.map((k, i) => [k, i])), salt = P.length + (pay > 0n ? 1 : 0), m = [1, 0, salt, ...kisa(K.length)];
  for (const k of K) m.push(...b58coz(k)); m.push(...b58coz(blockhash), ...kisa(I.length + (pay > 0n ? 1 : 0)));
  for (const x of I) m.push(ix.get(x.program), 3, ix.get(x.adres), 0, 0, 1, x.tur === "kapat" ? 9 : 38); // CloseAccount | WithdrawExcessLamports: [hesap, hedef = cüzdan, yetkili = cüzdan]
  if (pay > 0n) { const v = [2, 0, 0, 0]; let n = pay; for (let i = 0; i < 8; i++) { v.push(Number(n & 255n)); n >>= 8n; } m.push(ix.get(SISTEM), 2, 0, ix.get(alici), 12, ...v); }
  return b64(Uint8Array.from([1, ...new Uint8Array(64), ...m]));
}
const boyu = (s) => (s.length * 3) / 4 - (s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0), sol = (l) => Number(l) / 1e9;
export function kayipKur({ rpcUrl, fetchFn = (u, i) => fetch(u, i), alici, bekle = (n) => new Promise((r) => setTimeout(r, n)) }) {
  // Sunucu "çok istek" (429) derse kısa aralıklarla yeniden denenir; son denemede açık bir cümleyle bırakılır.
  const rpc = async (method, params) => { for (let i = 0; ; i++) { let r = null, j = null; try { r = await fetchFn(rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(25000) }); j = await r.json().catch(() => null); } catch {} if (j && !j.error && r.ok !== false) return j.result; const yogun = !r || r.status === 429 || r.status >= 500 || j?.error?.code === -32429; if (yogun && i < 4) { await bekle(300 * 2 ** i + Math.random() * 250); continue; } throw Object.assign(new Error(yogun ? "Solana servers are busy. Try again in a minute." : "Solana server: " + String(j?.error?.message || r.status).slice(0, 120)), { gecici: true }); } };
  const bak = async (w) => {
    const wallet = solAdres(w), [a, b, kira0, bakiye] = await Promise.all([...[TOKEN, TOKEN22].map((programId) => rpc("getTokenAccountsByOwner", [wallet, { programId }, { encoding: "base64", commitment: "confirmed" }])), rpc("getMinimumBalanceForRentExemption", [0]), rpc("getBalance", [wallet])]), bayt = BigInt(kira0) / 128n;
    const H = [...a.value.map((x) => hesapOku(x, TOKEN, wallet)), ...b.value.map((x) => hesapOku(x, TOKEN22, wallet))].filter(Boolean), kapat = [], fazla = [], atla = {}; let dolu = 0;
    for (const h of H) { if (h.native) { atla["wrapped SOL"] = (atla["wrapped SOL"] || 0) + 1; continue; } if (h.donmus) { atla["frozen"] = (atla["frozen"] || 0) + 1; continue; } if (h.miktar === 0n && !h.engel) { kapat.push({ ...h, tur: "kapat", kazanc: h.lamport }); continue; } if (h.miktar > 0n) dolu++; else atla[h.engel] = (atla[h.engel] || 0) + 1; const f = h.lamport - bayt * BigInt(128 + h.boy); if (f >= FAZLA_ALT) fazla.push({ ...h, tur: "fazla", kazanc: f }); }
    return { wallet, hesap: H.length, dolu, kapat, fazla, atla, bakiye: BigInt(bakiye.value), kira0: BigInt(kira0), toplam: [...kapat, ...fazla].reduce((t, x) => t + x.kazanc, 0n) };
  };
  const ozet = (k, bps) => { const pay = (k.toplam * BigInt(bps)) / 10000n; return { wallet: k.wallet, found: k.toplam > 0n, lockedSol: sol(k.toplam), youReceiveSol: sol(k.toplam - pay), ourShareSol: sol(pay), ourSharePercent: bps / 100, emptyAccounts: { count: k.kapat.length, sol: sol(k.kapat.reduce((t, x) => t + x.kazanc, 0n)), what: "Token accounts with a zero balance. Closing them returns their deposit." }, surplus: { count: k.fazla.length, sol: sol(k.fazla.reduce((t, x) => t + x.kazanc, 0n)), what: "Accounts you still use that hold more than Solana requires since the 2026 rent cuts. They stay open and keep their tokens." }, checked: k.hesap, ...(Object.keys(k.atla).length ? { leftAlone: k.atla } : {}) }; };
  return {
    async tara(w, { bps = PAY_BPS } = {}) { return ozet(await bak(w), bps); },
    /** İmzasız işlemler: her biri ağda denenir; geçmeyen verilmez. */
    async hazirla(w, { surplus = true, bps = PAY_BPS } = {}) {
      const k = await bak(w), o = ozet(k, bps); if (!k.toplam) return { ...o, transactions: [] };
      const [{ value: { blockhash, lastValidBlockHeight } }, hazine] = await Promise.all([rpc("getLatestBlockhash", [{ commitment: "confirmed" }]), rpc("getBalance", [alici])]);
      const sira = (L) => [...L].sort((x, y) => (y.kazanc > x.kazanc ? 1 : y.kazanc < x.kazanc ? -1 : 0)), paket = (L) => { const T = []; let I = []; for (const x of sira(L)) { const dene = [...I, x]; if (boyu(islemKur({ wallet: k.wallet, I: dene, pay: 1n, alici, blockhash })) > 1232) { T.push(I); I = [x]; } else I = dene; } if (I.length) T.push(I); return T; };
      const B = [...paket(k.kapat), ...(surplus ? paket(k.fazla) : [])], secili = B.slice(0, AZAMI_ISLEM), T = [], red = [];
      await Promise.all(secili.map(async (I, n) => { const top = I.reduce((t, x) => t + x.kazanc, 0n); let pay = (top * BigInt(bps)) / 10000n; if (BigInt(hazine.value) + pay < k.kira0) pay = 0n; // payı alacak hesap bu tutarla açılamaz: pay alınmaz, işlem düşmez
        const tx = islemKur({ wallet: k.wallet, I, pay, alici, blockhash }), s = await rpc("simulateTransaction", [tx, { encoding: "base64", sigVerify: false, replaceRecentBlockhash: true, commitment: "confirmed" }]);
        if (s.value.err) red.push(JSON.stringify(s.value.err).slice(0, 120)); else T.push({ n, transaction: tx, does: (I[0].tur === "kapat" ? "closes " + I.length + " empty token accounts" : "takes the surplus out of " + I.length + " accounts; they stay open"), returnsSol: sol(top), ourShareSol: sol(pay), networkFeeSol: 0.000005, youReceiveSol: sol(top - pay - 5000n), accounts: I.map((x) => x.adres) }); }));
      T.sort((x, y) => x.n - y.n); for (const x of T) delete x.n;
      return { ...o, transactions: T, ...(B.length > secili.length ? { more: "There are more accounts. Send these first, then ask again." } : {}), ...(red.length ? { notOffered: { count: red.length, reason: k.bakiye < 5000n ? "The wallet needs about 0.00001 SOL for the network fee first." : "The network refused these in a test run, so we left them out.", detail: red[0] } } : {}), validUntilBlockHeight: lastValidBlockHeight };
    },
  };
}

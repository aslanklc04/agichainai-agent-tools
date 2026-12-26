// Alım satım paketi / Trader Pass (26 Aralık 2026, kurucu onayı): 30 gün 15 USDC. Kontroller günlük sınır içinde ücretsiz, takasta bizim payımız 0.
// Neden sabit ücret: para işlemden değil yazılımdan alınır. Bu dosya hiçbir şey içe aktarmaz (kalici.js paket döngüsü).
const kul = (m, kod = "bad_input", durum = 400) => Object.assign(new Error(m), { kullanici: true, kod, durum }), GUN = 864e5, iso = (t) => new Date(t).toISOString();
export const PAKET_GUN = 30, PAKET_CAGRI = 2000, PAKET_CUZDAN = 3, PAKET_USD = 15;
export const PAKET_YOLLARI = ["/token-check", "/quick/token-check", "/sol/token-check", "/lp-lock", "/exit-check", "/tx-check", "/agent-check", "/sanctions/check", "/base/price", "/base/balance", "/base/gas", "/base/tx", "/base/call", "/evm/decode"];
export const paketMi = (k) => /^tp_[0-9a-f]{48}$/.test(String(k || ""));
export const paketOzet = async (k) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k)))].map((x) => x.toString(16).padStart(2, "0")).join("");
/** Kasa nesnesinde çalışır (tek iş parçacığı: sayaç yarışmaz). */
export const PAKET_TABLO = "paket(sahip TEXT PRIMARY KEY, cuzdan TEXT, biter INTEGER, gun TEXT, n INTEGER, acildi INTEGER)";
export const PAKET_ISLEM = {
  paketBak(D, { sahip, simdi = Date.now() }) { const x = D.bir("SELECT * FROM paket WHERE sahip=?", sahip); if (!x) return { yok: true }; const g = iso(simdi).slice(0, 10); return { biter: x.biter, bitti: x.biter <= simdi, cuzdan: JSON.parse(x.cuzdan), kalan: Math.max(0, PAKET_CAGRI - (x.gun === g ? x.n : 0)) }; },
  paketSay(D, { sahip, simdi = Date.now() }) { const b = this.paketBak(D, { sahip, simdi }); if (b.yok || b.bitti || b.kalan < 1) return { hata: "no_calls" }; const g = iso(simdi).slice(0, 10); D.sql.exec("UPDATE paket SET n=CASE WHEN gun=? THEN n+1 ELSE 1 END, gun=? WHERE sahip=?", g, g, sahip); return { bakiye: b.kalan - 1, no: crypto.randomUUID() }; },
  paketYaz(D, { sahip, cuzdan, no, simdi = Date.now() }) {
    // no: aynı ödemenin tekrar denenen kaydı süreyi iki kez uzatmasın
    const x = D.bir("SELECT * FROM paket WHERE sahip=?", sahip); if (D.bir("SELECT tx FROM islem WHERE tx=?", "paket:" + no)) return { biter: x?.biter }; D.sql.exec("INSERT INTO islem VALUES(?,?)", "paket:" + no, simdi);
    const biter = Math.max(simdi, x?.biter || 0) + PAKET_GUN * GUN; if (x) D.sql.exec("UPDATE paket SET biter=?, cuzdan=? WHERE sahip=?", biter, JSON.stringify(cuzdan), sahip); else D.sql.exec("INSERT INTO paket VALUES(?,?,?,'',0,?)", sahip, JSON.stringify(cuzdan), biter, simdi); return { biter };
  },
};
export const PAKET = { "/trader-pass": {
  id: "traderPass", ad: "Trader Pass", grup: "safety", dox: "KASA", mcpYok: true, uyesiz: true, fiyat: "$" + PAKET_USD,
  ne: `${PAKET_GUN} days for a trading agent: up to ${PAKET_CAGRI} safety and price checks a day at no further cost, and swaps at /swap without our fee for up to ${PAKET_CUZDAN} wallets. Does not renew by itself.`, kisa: `${PAKET_GUN} days of checks (${PAKET_CAGRI} a day) and swaps without our fee`,
  girdi: { wallets: { type: "array", items: { type: "string" }, description: `1 to ${PAKET_CUZDAN} Base wallets that may swap without our fee` }, pass: { type: "string", description: "Optional: your existing pass, to add 30 days to it" } }, gerekli: ["wallets"],
  ornek: { wallets: ["0x1111111111111111111111111111111111111111"] }, etiket: ["trading", "subscription", "token-safety", "base"],
  sonuc: { pass: "tp_…", validUntil: "2027-01-25T12:00:00.000Z", checksPerDay: PAKET_CAGRI, swapFeePercent: 0, use: "send the header TRADER-PASS: tp_…" },
  async hazirla(g, cag, { kok }) {
    const L = [...new Set((Array.isArray(g.wallets) ? g.wallets : [g.wallets || g.wallet]).filter(Boolean).map((x) => String(x).trim().toLowerCase()))]; if (!L.length || L.length > PAKET_CUZDAN || L.some((x) => !/^0x[0-9a-f]{40}$/.test(x))) throw kul(`wallets: 1 to ${PAKET_CUZDAN} addresses on Base (0x…)`);
    let k = g.pass, son = 0; if (k !== undefined && k !== "") { if (!paketMi(k)) throw kul("pass is not a valid pass", "bad_pass", 401); const b = await cag("paketBak", { sahip: await paketOzet(k) }); if (b.yok) throw kul("this pass is not known; leave pass out to buy a new one", "bad_pass", 401); son = b.biter; } else k = "tp_" + [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
    const sahip = await paketOzet(k), no = crypto.randomUUID();
    return { sonuc: { pass: k, passNote: "Keep it secret: we store only its hash and cannot restore it.", validUntil: iso(Math.max(Date.now(), son) + PAKET_GUN * GUN), wallets: L, checksPerDay: PAKET_CAGRI, swapFeePercent: 0, use: "send the header TRADER-PASS: " + k, coversChecks: PAKET_YOLLARI.map((y) => kok + y), swap: { method: "POST", url: kok + "/swap", header: "TRADER-PASS" }, status: kok + "/trader-pass/status", renews: "never by itself; buy again with your pass to add 30 days", note: "Checks can miss things and are not financial advice. We never hold your money and never sign." }, yaz: () => cag("paketYaz", { sahip, cuzdan: L, no }) };
  },
} };

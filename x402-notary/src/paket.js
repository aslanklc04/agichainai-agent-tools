// Alım satım paketi / Trader Pass (26 Aralık 2026, kurucu onayı): 30 gün 15 USDC. Kontroller günlük sınır içinde ücretsiz, takasta bizim payımız 0.
// Neden sabit ücret: para işlemden değil yazılımdan alınır. Bu dosya hiçbir şey içe aktarmaz (kalici.js paket döngüsü).
const kul = (m, kod = "bad_input", durum = 400) => Object.assign(new Error(m), { kullanici: true, kod, durum }), GUN = 864e5, iso = (t) => new Date(t).toISOString();
export const PAKET_GUN = 30, PAKET_CAGRI = 2000, PAKET_CUZDAN = 3, PAKET_USD = 15;
export const PAKET_YOLLARI = ["/token-check", "/token-card", "/quick/token-check", "/sol/token-check", "/lp-lock", "/exit-check", "/tx-check", "/agent-check", "/sanctions/check", "/base/price", "/base/balance", "/base/gas", "/base/tx", "/base/call", "/evm/decode"];
// Uzun paketler (28 Aralık 2026, kurucu isteği: 100 / 250 / 500 / 1000 USDC). azami: aynı anda en çok kaç tane; verdiğimiz sınırları kaldırabilelim diye.
export const PLAN = {
  // Giriş paketi (31 Aralık 2026, kurucu onayı). Bot Seatbelt içermez: o da 5 USDC.
  week: { yol: "/trader-pass/week", id: "traderPassWeek", ad: "Trader Pass, week", usd: 5, gun: 7, cuzdan: 1, cagri: 500, kitYok: true },
  month: { yol: "/trader-pass", id: "traderPass", ad: "Trader Pass", usd: PAKET_USD, gun: PAKET_GUN, cuzdan: PAKET_CUZDAN, cagri: PAKET_CAGRI },
  "half-year": { yol: "/trader-pass/half-year", id: "traderPassHalfYear", ad: "Trader Pass, half year", usd: 100, gun: 180, cuzdan: 10, cagri: 2000, azami: 50 },
  year: { yol: "/trader-pass/year", id: "traderPassYear", ad: "Trader Pass, year", usd: 250, gun: 365, cuzdan: 25, cagri: 3000, azami: 20 },
  desk: { yol: "/trader-pass/desk", id: "traderPassDesk", ad: "Trader Pass, desk", usd: 500, gun: 365, cuzdan: 100, cagri: 5000, azami: 10 },
  builder: { yol: "/trader-pass/builder", id: "traderPassBuilder", ad: "Builder license", usd: 1000, gun: 365, cuzdan: 0, cagri: 10000, azami: 5 },
};
const planOku = (t) => PLAN[t] || PLAN.month;
export const IADE = "If we end this service or lower these limits before your time is over, we refund the unused days. Write to hello@agichainai.com with the payment transaction.";
export const paketMi = (k) => /^tp_[0-9a-f]{48}$/.test(String(k || ""));
export const paketOzet = async (k) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k)))].map((x) => x.toString(16).padStart(2, "0")).join("");
/** Kasa nesnesinde çalışır (tek iş parçacığı: sayaç yarışmaz). */
export const PAKET_TABLO = "paket(sahip TEXT PRIMARY KEY, cuzdan TEXT, biter INTEGER, gun TEXT, n INTEGER, acildi INTEGER)";
export const PAKET_TUR_TABLO = "paket_tur(sahip TEXT PRIMARY KEY, tur TEXT)";
export const PAKET_ISLEM = {
  paketTur(D, sahip) { return D.bir("SELECT tur FROM paket_tur WHERE sahip=?", sahip)?.tur || "month"; },
  paketYer(D, { tur, simdi = Date.now() }) { const a = planOku(tur).azami; return { yer: a ? Math.max(0, a - D.bir("SELECT COUNT(*) n FROM paket p JOIN paket_tur t ON t.sahip=p.sahip WHERE t.tur=? AND p.biter>?", tur, simdi).n) : null }; },
  paketBak(D, { sahip, simdi = Date.now() }) { const x = D.bir("SELECT * FROM paket WHERE sahip=?", sahip); if (!x) return { yok: true }; const g = iso(simdi).slice(0, 10), tur = this.paketTur(D, sahip), azami = planOku(tur).cagri; return { tur, azami, biter: x.biter, bitti: x.biter <= simdi, cuzdan: JSON.parse(x.cuzdan), kalan: Math.max(0, azami - (x.gun === g ? x.n : 0)) }; },
  paketSay(D, { sahip, simdi = Date.now() }) { const b = this.paketBak(D, { sahip, simdi }); if (b.yok || b.bitti || b.kalan < 1) return { hata: "no_calls" }; const g = iso(simdi).slice(0, 10); D.sql.exec("UPDATE paket SET n=CASE WHEN gun=? THEN n+1 ELSE 1 END, gun=? WHERE sahip=?", g, g, sahip); return { bakiye: b.kalan - 1, no: crypto.randomUUID() }; },
  paketYaz(D, { sahip, cuzdan, no, tur = "month", simdi = Date.now() }) {
    // no: aynı ödemenin tekrar denenen kaydı süreyi iki kez uzatmasın
    const x = D.bir("SELECT * FROM paket WHERE sahip=?", sahip); if (D.bir("SELECT tx FROM islem WHERE tx=?", "paket:" + no)) return { biter: x?.biter }; D.sql.exec("INSERT INTO islem VALUES(?,?)", "paket:" + no, simdi);
    const biter = Math.max(simdi, x?.biter || 0) + planOku(tur).gun * GUN; if (!x) D.sql.exec("INSERT OR REPLACE INTO paket_tur VALUES(?,?)", sahip, tur); if (x) D.sql.exec("UPDATE paket SET biter=?, cuzdan=? WHERE sahip=?", biter, JSON.stringify(cuzdan), sahip); else D.sql.exec("INSERT INTO paket VALUES(?,?,?,'',0,?)", sahip, JSON.stringify(cuzdan), biter, simdi); return { biter };
  },
};
const cumle = (t, p) => t === "builder" ? `One year of our swap desk inside your own bot or app: scam check, best route and unsigned transaction for any wallet, ${p.cagri} calls a day, with your own fee of 0 to 1% paid to your wallet. We take no fee.` : `${p.gun} days for ${p.cuzdan > 10 ? "a team of trading agents" : "a trading agent"}: up to ${p.cagri} safety and price checks a day at no further cost, and swaps at /swap without our fee for ${p.cuzdan === 1 ? "1 wallet" : `up to ${p.cuzdan} wallets`}. Does not renew by itself.`;
const paketKur = (tur, p) => ({
  id: p.id, ad: p.ad, grup: "safety", dox: "KASA", mcpYok: true, uyesiz: true, fiyat: "$" + p.usd, ne: cumle(tur, p), kisa: tur === "builder" ? "our swap desk in your app for a year, with your own fee" : `${p.gun} days of checks (${p.cagri} a day) and swaps without our fee`,
  girdi: { ...(tur === "builder" ? {} : { wallets: { type: "array", items: { type: "string" }, description: `${p.cuzdan === 1 ? "The Base wallet" : `1 to ${p.cuzdan} Base wallets`} that may swap without our fee` } }), pass: { type: "string", description: `Optional: your existing pass of this kind, to add ${p.gun} days to it` }, ...(p.usd >= 100 ? { ownerApproved: { type: "boolean", description: `true: your owner agreed to pay ${p.usd} USDC` } } : {}) }, gerekli: [...(tur === "builder" ? [] : ["wallets"]), ...(p.usd >= 100 ? ["ownerApproved"] : [])],
  ornek: { ...(tur === "builder" ? {} : { wallets: ["0x1111111111111111111111111111111111111111"] }), ...(p.usd >= 100 ? { ownerApproved: true } : {}) }, etiket: ["trading", "subscription", "token-safety", "base"],
  sonuc: { pass: "tp_…", validUntil: tur === "week" ? "2027-01-07T12:00:00.000Z" : tur === "month" ? "2027-01-25T12:00:00.000Z" : "2027-12-28T12:00:00.000Z", checksPerDay: p.cagri, swapFeePercent: 0, use: "send the header TRADER-PASS: tp_…" },
  async hazirla(g, cag, { kok }) {
    const L = [...new Set((Array.isArray(g.wallets) ? g.wallets : [g.wallets || g.wallet]).filter(Boolean).map((x) => String(x).trim().toLowerCase()))]; if (tur === "builder") L.length = 0; else if (!L.length || L.length > p.cuzdan || L.some((x) => !/^0x[0-9a-f]{40}$/.test(x))) throw kul(p.cuzdan === 1 ? "wallets: one address on Base (0x…)" : `wallets: 1 to ${p.cuzdan} addresses on Base (0x…)`);
    if (p.usd >= 100 && g.ownerApproved !== true && g.ownerApproved !== "true") throw kul(`this costs ${p.usd} USDC. Ask your owner first, then send ownerApproved: true`, "owner_approval_needed");
    let k = g.pass, son = 0; if (k !== undefined && k !== "") { if (!paketMi(k)) throw kul("pass is not a valid pass", "bad_pass", 401); const b = await cag("paketBak", { sahip: await paketOzet(k) }); if (b.yok) throw kul("this pass is not known; leave pass out to buy a new one", "bad_pass", 401); if (b.tur !== tur) throw kul(`this is a pass of the kind "${b.tur}"; renew it at ${planOku(b.tur).yol}, or leave pass out to buy a new one`, "other_plan", 409); son = b.biter; } else { if (p.azami && !(await cag("paketYer", { tur })).yer) throw kul(`all ${p.azami} places of this kind are taken right now`, "full", 409); k = "tp_" + [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join(""); }
    const sahip = await paketOzet(k), no = crypto.randomUUID();
    return { sonuc: { pass: k, passNote: "Keep it secret: we store only its hash and cannot restore it.", kind: tur, validUntil: iso(Math.max(Date.now(), son) + p.gun * GUN), wallets: tur === "builder" ? "any" : L, checksPerDay: p.cagri, swapFeePercent: 0, use: "send the header TRADER-PASS: " + k, coversChecks: PAKET_YOLLARI.map((y) => kok + y), swap: { method: "POST", url: kok + "/swap", header: "TRADER-PASS", ...(tur === "builder" ? { yourFee: { body: { yourFeePct: 0.5, yourFeeTo: "0xYourWallet" }, means: "0 to 1% of the swap, taken inside the transaction and sent to your wallet. Show it to your users before they sign. The Velora route keeps 15% of the fee; swaps of AGI carry no fee." }, keepOnYourServer: "Call us from your server. Never put the pass into an app or a web page." } : {}) }, ...(p.kitYok ? {} : { botSeatbelt: { free: true, method: "GET", url: kok + "/bot-seatbelt/mine", header: "TRADER-PASS" } }), status: kok + "/trader-pass/status", renews: `never by itself; buy again with your pass to add ${p.gun} days`, refund: IADE, note: "Checks can miss things and are not financial advice. We never hold your money and never sign." }, yaz: () => cag("paketYaz", { sahip, cuzdan: L, no, tur }) };
  },
});
export const KIT_USD = 5, KIT_NE = "Bot Seatbelt: a small Python program that says yes or no before each order of your trading bot (order size, open money, loss of the day, repeats, price gap) and keeps the true result after costs. Runs on your side, no keys, no network. With tests and a skill file.";
export const PAKET = { ...Object.fromEntries(Object.entries(PLAN).map(([t, p]) => [p.yol, paketKur(t, p)])), "/bot-seatbelt": {
  id: "botSeatbelt", ad: "Bot Seatbelt", grup: "safety", dox: "KASA", mcpYok: true, uyesiz: true, fiyat: "$" + KIT_USD, ne: KIT_NE, kisa: "limits and an honest profit record for a trading bot (Python files)", girdi: {}, gerekli: [], ornek: {}, etiket: ["trading", "risk", "bot", "python"], sonuc: { files: { "SKILL.md": "…", "seatbelt.py": "…", "test_seatbelt.py": "…" } },
  async hazirla(g, cag, { kitAc }) { return { sonuc: await kitAc(), yaz: async () => {} }; },
} };

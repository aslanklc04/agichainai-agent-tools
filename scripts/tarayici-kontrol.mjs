// Headless-browser part of the daily live check: opens the JS-driven pages of agichainai.com and records what a
// visitor actually sees after the page's own chain reads finish (Morpho rates, bond pool balance, claim list, prices).
// Read-only: no wallet is connected, nothing is signed. Writes checks/<date>-tarayici.md and .json.
// Usage: node scripts/tarayici-kontrol.mjs [site=https://agichainai.com]
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";

const SITE = (process.argv[2] || "https://agichainai.com").replace(/\/$/, "");
const SAYFALAR = [
  { yol: "/borrow/", alanlar: ["piyasa", "fiyat", "lltv", "oFee", "uyari", "durum"], dolu: ["fiyat", "lltv"] },
  { yol: "/bond/", alanlar: ["havuz", "deger", "tavan", "sure", "bekleme", "cekme", "hakem", "talepler", "durum"], dolu: ["havuz", "deger", "talepler"] },
  { yol: "/exchange/", alanlar: ["fiyat", "one-cikan-liste", "t-bilgi"], dolu: ["fiyat"] },
];
const BOS = /^(\s*|—|-|…|\.\.\.|loading.*|yükleniyor.*|0x?)$/i;

// Actions koşucusunda kurulu Google Chrome kullanılır (PW_CHANNEL=chrome); tarayıcı indirmeye gerek kalmaz.
const tarayici = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
const out = { at: new Date().toISOString(), site: SITE, sayfalar: {}, sorunlar: [] };
for (const s of SAYFALAR) {
  const sayfa = await tarayici.newPage();
  const hatalar = [];
  sayfa.on("console", (m) => { if (m.type() === "error") hatalar.push(m.text().slice(0, 200)); });
  sayfa.on("pageerror", (e) => hatalar.push("pageerror: " + String(e.message).slice(0, 200)));
  // Konsol 404 iletisi adres vermiyor: başarısız yanıtların adresini ayrıca yaz (sorgu dizesi kesilir, anahtar sızmaz)
  const basarisiz = [];
  sayfa.on("response", (y) => { if (y.status() >= 400) basarisiz.push(`HTTP ${y.status()} ${y.url().split("?")[0].slice(0, 160)}`); });
  // Ağ düzeyinde düşen istekler (CORS, bağlantı reddi) yanıt olayı üretmez: ayrıca yaz
  sayfa.on("requestfailed", (q) => basarisiz.push(`FAILED ${(q.failure() && q.failure().errorText) || "?"} ${q.url().split("?")[0].slice(0, 160)}`));
  // RPC istekleri: sunucu başına sayı, tamamlanan, bekleyen ve en yavaş süre (sayfa "…" ile asılı kalırsa nedeni görünsün)
  const rpc = {}, basla = new Map();
  const rpcMu = (u) => /publicnode|1rpc|base\.org|llamarpc|alchemy|infura|drpc/.test(u);
  sayfa.on("request", (q) => { if (q.method() === "POST" && rpcMu(q.url())) { basla.set(q, Date.now()); const h = new URL(q.url()).host; (rpc[h] = rpc[h] || { istek: 0, tamam: 0, hata: 0, enYavasMs: 0 }).istek++; } });
  const bitti = (q, hata) => { if (!basla.has(q)) return; const h = new URL(q.url()).host; const ms = Date.now() - basla.get(q); basla.delete(q); rpc[h][hata ? "hata" : "tamam"]++; rpc[h].enYavasMs = Math.max(rpc[h].enYavasMs, ms); };
  sayfa.on("requestfinished", (q) => bitti(q, false));
  sayfa.on("requestfailed", (q) => bitti(q, true));
  const r = { durum: null, alanlar: {}, konsolHatalari: hatalar, basarisizIstekler: basarisiz, rpc };
  try {
    const cev = await sayfa.goto(SITE + s.yol, { waitUntil: "domcontentloaded", timeout: 30000 });
    r.durum = cev ? cev.status() : null;
    // Sayfanın kendi RPC okumalarına süre tanı: dolması gereken alanlar dolana ya da 25 sn geçene kadar bekle
    await sayfa.waitForFunction((ids) => ids.every((i) => { const e = document.getElementById(i); return e && e.innerText.trim().length > 1 && !/yükleniyor|loading/i.test(e.innerText); }), s.dolu, { timeout: 25000 }).catch(() => {});
    for (const id of s.alanlar) r.alanlar[id] = await sayfa.evaluate((i) => { const e = document.getElementById(i); return e ? e.innerText.trim().replace(/\s+/g, " ").slice(0, 240) : null; }, id);
    for (const id of s.dolu) if (r.alanlar[id] === null || BOS.test(r.alanlar[id])) out.sorunlar.push(`${s.yol}: #${id} boş kaldı ("${r.alanlar[id] ?? "yok"}")`);
  } catch (e) { out.sorunlar.push(`${s.yol}: açılamadı: ${e.message.slice(0, 160)}`); }
  if (hatalar.length) out.sorunlar.push(`${s.yol}: ${hatalar.length} konsol hatası`);
  out.sayfalar[s.yol] = r;
  await sayfa.close();
}
await tarayici.close();

const gun = out.at.slice(0, 10);
mkdirSync("checks", { recursive: true });
writeFileSync(`checks/${gun}-tarayici.json`, JSON.stringify(out, null, 1));
const md = [`# Browser check ${out.at}`, "", out.sorunlar.length ? "## Problems\n\n" + out.sorunlar.map((x) => "- " + x).join("\n") : "## No problems found", ""];
for (const [yol, r] of Object.entries(out.sayfalar)) {
  md.push(`## ${yol} (HTTP ${r.durum})`, "", "| element | text |", "|---|---|");
  for (const [id, t] of Object.entries(r.alanlar)) md.push(`| #${id} | ${(t ?? "missing").replace(/\|/g, "/")} |`);
  if (r.konsolHatalari.length) md.push("", "Console errors:", ...r.konsolHatalari.slice(0, 8).map((x) => "- " + x));
  if (r.basarisizIstekler.length) md.push("", "Failed requests:", ...r.basarisizIstekler.slice(0, 8).map((x) => "- " + x));
  if (r.rpc && Object.keys(r.rpc).length) md.push("", "RPC: " + Object.entries(r.rpc).map(([h, v]) => `${h} ${v.tamam}/${v.istek} ok, ${v.hata} failed, ${v.istek - v.tamam - v.hata} pending, slowest ${v.enYavasMs} ms`).join("; "));
  md.push("");
}
writeFileSync(`checks/${gun}-tarayici.md`, md.join("\n"));
console.log(md.join("\n"));

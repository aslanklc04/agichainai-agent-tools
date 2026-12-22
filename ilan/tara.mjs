// Pano keşfi (Common Crawl dizini) + tüm panoların günlük okunması. Çıktı: dizin.jsonl.gz ve özet.
import fs from "node:fs"; import zlib from "node:zlib";
import { ATS, slugBul, panoOku } from "./kaynak.mjs";
const T0 = Date.now(), sn = () => Math.round((Date.now() - T0) / 1000), bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const al = async (u) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(60000), headers: { "user-agent": "company-jobs-index/1 (+https://agichainai.com)" } }); if (r.ok) return await r.text(); if (r.status === 404) return ""; } catch {} await bekle(3000 * (i + 1)); } return null; };
const P = Object.fromEntries(Object.keys(ATS).map((a) => [a, new Set()]));
const LISTE = new URL("./panolar.json", import.meta.url);
if (fs.existsSync(LISTE)) for (const [a, L] of Object.entries(JSON.parse(fs.readFileSync(LISTE, "utf8")))) for (const s of L) P[a]?.add(s);
// Pano keşfi yavaştır (~55 dk); yalnız KESIF=1 iken çalışır, günlük okuma kayıtlı listeyi kullanır.
if (process.env.KESIF === "1") {
const kol = JSON.parse(await al("https://index.commoncrawl.org/collinfo.json")).slice(0, Number(process.env.KOL || 2));
for (const k of kol) for (const [a, o] of Object.entries(ATS)) for (const d of o.cc) {
  const taban = `${k["cdx-api"]}?url=${encodeURIComponent(d)}&output=json&fl=url&filter=status:200`;
  const n = await al(taban + "&showNumPages=true"); let sayfa = 1; try { sayfa = Math.min(JSON.parse(n).pages, 40); } catch {}
  for (let p = 0; p < sayfa; p++) { const t = await al(taban + "&page=" + p); if (!t) continue; for (const l of t.split("\n")) { if (!l) continue; try { const s = slugBul(a, JSON.parse(l).url); if (s) P[a].add(s); } catch {} } await bekle(400); }
  console.log(`kesif ${sn()}s ${k.id} ${d} sayfa=${sayfa} toplam=${P[a].size}`);
}
}
const T1 = Date.now();
fs.mkdirSync("cikti", { recursive: true });
const gz = zlib.createGzip({ level: 9 }), dosya = fs.createWriteStream("cikti/dizin.jsonl.gz"); gz.pipe(dosya);
const SIRA = [], bugun = new Date(Date.now() + 864e5).toISOString().slice(0, 10); const O = {}, gor = new Set(); let top = 0, ham = 0, uzakta = 0, ucret = 0, yeni7 = 0; const sinir = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
await Promise.all(Object.entries(P).map(async ([a, S]) => { const L = [...S], o = O[a] = { pano: L.length, canli: 0, bos: 0, yok: 0, hata: 0, sinirlandi: 0, ilan: 0 }; let i = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (i < L.length && Date.now() - T1 < 2400e3) { const s = L[i++]; try { let r = await panoOku(a, s); if (r.http === 429) { o.sinirlandi++; await bekle(10000); r = await panoOku(a, s); }
    if (r.http === 404) o.yok++; else if (r.http !== 200) o.hata++; else if (!r.ilan.length) o.bos++; else { o.canli++; for (const x of r.ilan) { const k = a + x.i; if (gor.has(k)) continue; gor.add(k); const y = JSON.stringify(x) + "\n"; ham += y.length; o.ilan++; top++; if (x.r) uzakta++; if (x.m) ucret++; if (x.p >= sinir) yeni7++; SIRA.push([x.p && x.p <= bugun ? x.p : "", y]); } } } catch { o.hata++; } await bekle(60); } })); o.islenen = i; console.log(`bitti ${sn()}s ${a} ${JSON.stringify(o)}`); }));
// En yeni ilan önce: arama azami sayıya ulaşınca durduğundan kullanıcı en taze ilanları alır.
SIRA.sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0));
for (const [, y] of SIRA) if (!gz.write(y)) await new Promise((q) => gz.once("drain", q));
await new Promise((r) => { dosya.on("finish", r); gz.end(); });
// Örnek arama: gerçek bir isteğin hızını ve kaç sonuç bulduğunu ölçer.
{ const t = Date.now(), L = zlib.gunzipSync(fs.readFileSync("cikti/dizin.jsonl.gz")).toString().split("\n"); const ac = L.filter(Boolean).map((x) => JSON.parse(x)); const son = {};
  for (const q of ["data engineer", "product manager", "registered nurse", "account executive"]) son[q] = ac.filter((x) => q.split(" ").every((k) => x.t.toLowerCase().includes(k))).length;
  console.log("ORNEK " + JSON.stringify({ ms: Date.now() - t, sirket: new Set(ac.map((x) => x.c)).size, son, ornek: ac.filter((x) => x.m).slice(0, 2) })); }
const boy = fs.statSync("cikti/dizin.jsonl.gz").size;
fs.writeFileSync("cikti/panolar.json", JSON.stringify(Object.fromEntries(Object.entries(P).map(([a, S]) => [a, [...S].sort()]))));
console.log("OZET " + JSON.stringify({ ilan: top, uzakta, ucret, son7gun: yeni7, hamMB: +(ham / 1e6).toFixed(1), gzMB: +(boy / 1e6).toFixed(1), sure: sn(), O }));

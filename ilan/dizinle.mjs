// dizin.jsonl.gz → parçalı dizin (ilan-<zaman>.bin + manifest.json). Kullanım: node ilan/dizinle.mjs <girdi.gz> <çıktı klasörü>
import fs from "node:fs"; import zlib from "node:zlib"; import path from "node:path";
import { SURUM, BLOK, KOVA, SKOVA, terimler, kova, sirketAd } from "./parca.mjs";
const [girdi, cik] = process.argv.slice(2); fs.mkdirSync(cik, { recursive: true });
const B = zlib.gunzipSync(fs.readFileSync(girdi)).toString().split("\n").filter(Boolean).map((l) => JSON.parse(l));
const zaman = new Date(), gun = (n) => new Date(zaman - n * 864e5).toISOString().slice(0, 10), g7 = gun(7), g30 = gun(30);
const ad = "ilan-" + zaman.toISOString().replace(/\D/g, "").slice(0, 14) + ".bin", fd = fs.openSync(path.join(cik, ad), "w"); let boy = 0;
const yaz = (o) => { const z = zlib.gzipSync(JSON.stringify(o), { level: 9 }); fs.writeSync(fd, z); boy += z.length; return z.length; };
const belge = []; for (let i = 0; i < B.length; i += BLOK) belge.push(yaz(B.slice(i, i + BLOK)));
const son = new Map(), D = new Map(); B.forEach((x, i) => { for (const t of terimler(x)) { let d = D.get(t); if (!d) D.set(t, (d = [])); d.push(i - (son.get(t) ?? 0)); son.set(t, i); } });
const K = Array.from({ length: KOVA }, () => ({})); let kayit = 0; for (const [t, d] of D) { K[kova(t, KOVA)][t] = d; kayit += d.length; }
const terim = K.map(yaz);
// Şirket özetleri: açık ilan sayısı, son 7/30 gün, bölümler, yerler, son ilanlar.
const S = new Map(); for (const x of B) { const k = x.a + "/" + x.s; let s = S.get(k); if (!s) S.set(k, (s = [])); s.push(x); }
const say = (L, f, n) => { const m = new Map(); for (const x of L) { const v = f(x); if (v) m.set(v, (m.get(v) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, open]) => ({ name, open })); };
const SK = Array.from({ length: SKOVA }, () => ({})); let sirket = 0;
for (const L of S.values()) {
  const x = L[0], tarihli = L.filter((y) => y.p).length;
  const o = { company: x.c, board: { source: x.a, id: x.s }, openJobs: L.length, ...(x.a === "smartrecruiters" && L.length >= 100 ? { openJobsIsMinimum: true } : {}), postedLast7Days: tarihli ? L.filter((y) => y.p >= g7).length : null, postedLast30Days: tarihli ? L.filter((y) => y.p >= g30).length : null, remote: L.filter((y) => y.r).length, withSalary: L.filter((y) => y.m).length, departments: say(L, (y) => y.d, 12), locations: say(L, (y) => y.l, 12), newestJobs: L.slice(0, 10).map((y) => ({ title: y.t, location: y.l ?? null, postedAt: y.p ?? null, url: y.u })) };
  sirket++; for (const k of new Set([sirketAd(x.c), sirketAd(x.s)])) if (k) (SK[kova(k, SKOVA)][k] ??= []).push(o);
}
const sir = SK.map((o) => { for (const k in o) o[k].sort((a, b) => b.openJobs - a.openJobs).splice(5); return yaz(o); });
fs.closeSync(fd);
// Gün sınırı: her tarihin ilk belge numarası (belgeler tarihe göre azalan sıralı).
const tarih = {}; B.forEach((x, i) => { if (x.p && x.p >= gun(400)) tarih[x.p] = i + 1; });
fs.writeFileSync(path.join(cik, "manifest.json"), JSON.stringify({ v: SURUM, dosya: ad, boy, zaman: zaman.toISOString(), ilan: B.length, sirket, blok: BLOK, belge, terim, sir, tarih }));
console.log("DIZINLE " + JSON.stringify({ ad, MB: +(boy / 1e6).toFixed(1), ilan: B.length, sirket, terim: D.size, kayit, manifestKB: Math.round(fs.statSync(path.join(cik, "manifest.json")).size / 1e3), enBuyukKovaKB: Math.round(Math.max(...terim) / 1e3), enBuyukBlokKB: Math.round(Math.max(...belge) / 1e3), enBuyukSirKB: Math.round(Math.max(...sir) / 1e3) }));

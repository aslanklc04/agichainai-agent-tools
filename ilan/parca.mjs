// Parçalı ilan dizini: tek ikili dosya, HTTP Range ile okunur. Hem üretici (dizinle.mjs) hem sunucu (ilan-ara.js) kullanır.
// Belgeler en yeniden eskiye sıralıdır; belge numarası küçükse ilan yenidir.
import { suzgec, sirketAd, ULKE, dizi, panoTani, cikti } from "./actor/src/ara.mjs";
export const SURUM = 1, BLOK = 48, KOVA = 4096, SKOVA = 1024;
const EK = ["s", "es", "ed", "er", "ers", "ing", "ship", "ships"];
export const duz = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const kelimeler = (s) => duz(s).split(/[^a-z0-9]+/).filter(Boolean);
/** ara.mjs'deki ek kuralının tersi: "engineers" → engineers, engineer, engine. Sorgu kelimesi böylece tek bakışta bulunur. */
export const kokler = (w) => { const o = [w]; for (const e of EK) if (w.length > e.length + 1 && w.endsWith(e)) o.push(w.slice(0, -e.length)); return o; };
export const kova = (s, n) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % n; };
/** Bir ilanın dizin terimleri: t kelime, b ikili, l yer, c şirket, r uzaktan, m maaş. */
export function terimler(x) {
  const T = new Set(), w = kelimeler(x.t).slice(0, 24), k = w.map(kokler);
  k.forEach((ks, i) => { for (const a of ks) { T.add("t:" + a); if (k[i + 1]) for (const b of k[i + 1]) T.add("b:" + a + " " + b); } });
  const l = duz(x.l); for (const y of new Set(kelimeler(l).slice(0, 40))) T.add("l:" + y);
  for (const [u, kod] of [["us", "us"], ["uk", "uk"], ["germany", "de"]]) if (l && ULKE[u].test(l)) T.add("u:" + kod);
  for (const c of new Set([sirketAd(x.c), sirketAd(x.s)])) if (c) T.add("c:" + c);
  if (x.r) T.add("r:1"); if (x.m) T.add("m:1");
  return T;
}
const ulkeKod = (d) => ({ "united states": "us", usa: "us", us: "us", "united kingdom": "uk", uk: "uk", germany: "de" })[d];
/** Sorguyu terim planına çevirir: her grup VEYA, gruplar arası VE. Kesin denetimi suzgec yapar. */
export function plan(g) {
  const grup = [];
  const kel = dizi(g.keywords).map(kelimeler).filter((w) => w.length);
  if (kel.length) grup.push(kel.map((w) => (w.length === 1 || g.anyWordOrder ? w.map((a) => "t:" + a) : w.slice(0, -1).map((a, i) => "b:" + a + " " + w[i + 1]))));
  const yer = dizi(g.locations).map((y) => { const d = duz(y).trim(), u = ulkeKod(d); return u ? ["u:" + u] : kelimeler(d).map((a) => "l:" + a); }).filter((w) => w.length);
  if (yer.length) grup.push(yer);
  const sir = dizi(g.companies).filter((s) => !panoTani(s)).map(sirketAd).filter(Boolean); if (sir.length) grup.push(sir.map((s) => ["c:" + s]));
  if (g.remoteOnly) grup.push([["r:1"]]); if (g.withSalaryOnly) grup.push([["m:1"]]);
  return grup;
}
export const coz = (d) => { const o = new Array(d.length); let t = 0; for (let i = 0; i < d.length; i++) o[i] = t += d[i]; return o; };
const kesis = (a, b) => { const o = []; let i = 0, j = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { o.push(a[i]); i++; j++; } else if (a[i] < b[j]) i++; else j++; } return o; };
const birles = (L) => (L.length === 1 ? L[0] : [...new Set(L.flat())].sort((a, b) => a - b));
/** Plan + terim listeleri → aday belge numaraları (artan = en yeni önce). Plan boşsa null (tüm belgeler). */
export function adaylar(p, liste) { let s = null; for (const g of p) { const v = birles(g.map((ve) => ve.map((t) => liste.get(t) || []).sort((a, b) => a.length - b.length).reduce(kesis))); s = s ? kesis(s, v) : v; if (!s.length) break; } return s; }
export { suzgec, sirketAd, dizi, cikti, panoTani };

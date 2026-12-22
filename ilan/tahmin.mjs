// Bilinen şirketlerin ilan panolarını bulur: ad tahminiyle resmi, herkese açık API'lere sorar. Bulunanlar panolar.json'a eklenir.
// Adres tahmini yanlış şirkete gidebilir; pano kendi adıyla ("c") kaydedildiği için veri yine doğru etiketlidir.
import fs from "node:fs"; import { panoOku } from "./kaynak.mjs";
const D = new URL("./panolar.json", import.meta.url), P = JSON.parse(fs.readFileSync(D, "utf8"));
const ad = fs.readFileSync(new URL("./sirketler.txt", import.meta.url), "utf8").split(/\s+/).filter(Boolean), S = {}; for (const a of ["greenhouse", "lever", "ashby"]) S[a] = new Set((P[a] || []).map((x) => x.toLowerCase()));
const is = []; for (const n of new Set(ad)) for (const a of ["greenhouse", "lever", "ashby"]) if (!S[a].has(n)) is.push([a, n]);
let i = 0, yeni = 0, ilan = 0; const B = [];
await Promise.all(Array.from({ length: 10 }, async () => { while (i < is.length) { const [a, n] = is[i++]; try { const r = await panoOku(a, n); if (r.http === 200 && r.ilan.length) { (P[a] ??= []).push(n); yeni++; ilan += r.ilan.length; B.push(`${n}:${a}:${r.ilan.length}`); } } catch {} await new Promise((r) => setTimeout(r, 120)); } }));
for (const a in P) P[a] = [...new Set(P[a])].sort(); fs.writeFileSync(D, JSON.stringify(P)); console.log("TAHMIN", JSON.stringify({ denenen: is.length, yeni, ilan })); console.log("BULUNAN", B.sort().join(" "));

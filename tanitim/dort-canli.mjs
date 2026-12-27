// Fiyat sorularının dağılımı: yalnız toplam sayılar.
const K = "https://agichainai-notary.aslanklc04.workers.dev", yaz = (...x) => console.log("####", ...x), f = await (await fetch(K + "/funnel")).json();
yaz("anahtarlar", Object.keys(f).join(","));
const g = (f.days || f.gunler || Object.values(f).find(Array.isArray)); yaz("gun ornek", JSON.stringify(Array.isArray(g) ? g[0] : g).slice(0, 300));
const s = JSON.stringify(f); for (const gun of ["2026-12-27", "2026-12-26", "2026-12-25"]) { const i = s.indexOf(gun); const p = s.slice(i, s.indexOf("2026-12-", i + 12) < 0 ? undefined : s.indexOf("2026-12-", i + 12)); const L = [...p.matchAll(/"([^"]+) paywall402[^"]*":(\d+)/g)].map((m) => [m[1], +m[2]]).sort((a, b) => b[1] - a[1]); yaz(gun, "yol", L.length, "toplam", L.reduce((a, x) => a + x[1], 0), JSON.stringify(L.slice(0, 45))); }
yaz("diger", s.slice(0, 2500));

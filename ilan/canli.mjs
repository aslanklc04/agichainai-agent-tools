// Canlı kontrol, ödeme YOK: geçersiz ödeme başlığı aramayı çalıştırır, sonra ödeme reddedilir (402). Hiçbir şey tahsil edilmez.
const K = "https://agichainai-notary.aslanklc04.workers.dev", UA = { "user-agent": "agichainai-live-check/1" }, S = { ...UA, "PAYMENT-SIGNATURE": "not-a-payment" }; let kotu = 0;
const bak = async (ad, yol, bekle, h = UA, ek) => { const t = Date.now(); let d = 0, g = ""; try { const r = await fetch(K + yol, { headers: h, signal: AbortSignal.timeout(40000) }); d = r.status; g = await r.text(); } catch (e) { g = String(e); } const ok = d === bekle && (!ek || ek(g)); if (!ok) kotu++; console.log(`${ok ? "OK " : "KÖTÜ"} ${ad} HTTP ${d} ${Date.now() - t} ms ${ok ? "" : g.slice(0, 300)}`); };
await bak("sürüm", "/catalog.json", 200, UA, (g) => { console.log("sürüm", JSON.parse(g).version, "hizmet", JSON.parse(g).services.length); return true; });
await bak("sayfa", "/", 200, { ...UA, accept: "text/html" }, (g) => g.includes("Services and prices")); await bak("ajan kökü JSON", "/", 200, UA, (g) => g.startsWith("{"));
await bak("sayım", "/jobs/check?q=nurse&location=us&days=30", 200, UA, (g) => { console.log(g.slice(0, 140)); return JSON.parse(g).matches > 0; });
await bak("ödemesiz fiyat", "/jobs/search?q=data%20engineer", 402);
for (const q of ["q=data%20engineer", "q=engineer&location=Berlin&remote=true", "q=nurse|product%20manager&location=us", "days=3", "q=manager&exclude=senior|sales|account|product|project"]) await bak("arama çalışıyor: " + q, "/jobs/search?" + q, 402, S, (g) => /invalid payment header/.test(g));
await bak("sonuç yoksa ücret yok", "/jobs/search?q=zzzyxqq", 404, S); await bak("şirket", "/jobs/company?company=ramp", 402, S, (g) => /invalid payment header/.test(g)); await bak("bilinmeyen şirket", "/jobs/company?company=zzzyxqq", 404, S);
process.exit(kotu ? 1 : 0);

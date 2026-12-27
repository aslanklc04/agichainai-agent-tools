// EntRoute: başvuru öncesi yalnız okuma. Bankr dosyası için kendi servislerimizin güncel fiyat cevabı.
const yaz = (...x) => console.log("####", ...x), al = async (u, o = {}) => { try { const r = await fetch(u, { ...o, headers: { "user-agent": "AGIChainAI/1.0 (+https://agichainai.com)", "content-type": "application/json" }, signal: AbortSignal.timeout(40000) }); return [r.status, await r.text()]; } catch (e) { return [0, e.message]; } };
const [s, t] = await al("https://api.entroute.com/capabilities"); yaz("capabilities", s, t.slice(0, 200)); try { const j = JSON.parse(t), L = j.capabilities || j.data || j; yaz(L.map((c) => c.id || c.capability_id).join(" ")); } catch {}
const K = "https://agichainai-notary.aslanklc04.workers.dev";
const [, c] = await al(K + "/.well-known/x402"); const U = [...new Set(c.match(/https?:\/\/[^"\s]+/g) || [])].filter((u) => /token|lp|exit|swap|holder/i.test(u)); yaz("uçlar", U.join(" "));
for (const u of ["/check/token", "/check/exit", "/check/lp", "/swap"]) { const [a, b] = await al(K + u); yaz(u, a, b.slice(0, 500)); }

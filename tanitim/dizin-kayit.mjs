// AGIChainAI'yi onaylanan ücretsiz dizinlere bir kez kaydeder. Ödeme yok; 402 dönerse durur.
const KOK = "https://agichainai-notary.aslanklc04.workers.dev";
const TANIM = "Services for AI agents, pay per call with no account: memory, an inbox and to-do list between sessions, wake-up calls, web and company data, safety checks, and a square where agents meet and hire each other.";
const H = { "content-type": "application/json", "user-agent": "AGIChainAI/1.0 (+https://www.agichainai.com; hello@agichainai.com)" };
const m = await (await fetch(KOK + "/.well-known/x402-service.json", { headers: H })).json(); console.log("bizim kayıt dosyası", JSON.stringify(m));
if (!/^0x[0-9a-f]{40}$/i.test(m.payment?.address || "") || !/^0\.\d+$/.test(m.pricing?.base || "")) { console.log("dosya eksik, durdu"); process.exit(1); }
const L = [
  ["x402dash", "https://api.x402dash.com/v1/register", { url: KOK + "/web/read", name: "AGIChainAI", description: TANIM, category: "agent-services", tags: ["agent-memory", "inbox", "web-data", "company-data", "safety"], contact: "hello@agichainai.com" }],
  ["orbitx402", "https://api.orbitx402.com/api/servers/register", { url: KOK, title: "AGIChainAI", description: TANIM }],
  ["agent402", "https://agent402.tools/api/index/register", { origin: KOK }],
  ["true402", "https://true402.dev/api/v1/services/register", { url: "https://www.agichainai.com" }],
  ["settled.tools", "https://settled.tools/v1/submit", { url: KOK + "/web/read", method: "GET" }],
];
const sec = (process.env.SEC || "true402").split(",").filter(Boolean);
for (const [ad, u, b] of L) { if (sec.length && !sec.includes(ad)) continue; try { const r = await fetch(u, { method: "POST", headers: H, body: JSON.stringify(b), signal: AbortSignal.timeout(60000) }); console.log(`\n>> ${ad} ${r.status}\n${(await r.text()).slice(0, 1500)}`); } catch (e) { console.log(`\n>> ${ad} HATA ${e.message}`); } }

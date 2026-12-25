// Web araması satıcılarının ÖDEMESİZ 402 cevabı: fiyat, hız, ağ. Para harcanmaz, imza atılmaz.
const R = [
  ["bizim", "POST", "https://agichainai-notary.aslanklc04.workers.dev/route/web-search", { input: { query: "x402 payment protocol" } }],
  ["bizim-duz", "POST", "https://agichainai-notary.aslanklc04.workers.dev/route/web-search", { query: "x402 payment protocol" }],
  ["bizim-get", "GET", "https://agichainai-notary.aslanklc04.workers.dev/route/web-search?query=x402"],
  ["bizim-get-q", "GET", "https://agichainai-notary.aslanklc04.workers.dev/route/web-search?q=x402"],
  ["mrscraper", "GET", "https://api.mrscraper.com/v1/cdp/web-search?query=x402&numResults=10&country=us"],
  ["exa", "POST", "https://api.exa.ai/search", { query: "x402 payment protocol", numResults: 5, type: "auto" }],
  ["stableenrich", "POST", "https://stableenrich.dev/api/exa/search", { query: "x402 payment protocol", numResults: 5 }],
  ["oneshot", "POST", "https://win.oneshotagent.com/v1/tools/search", { query: "x402 payment protocol" }],
  ["pocket", "POST", "https://agent.pocket.network/v1/agentsearch-web-search-v1", { query: "x402", max_results: 5 }],
  ["you", "GET", "https://api.you.com/v1/search?query=x402&count=5"],
  ["agentsearchhq", "POST", "https://api.agentsearchhq.com/x402/v1/search", { query: "x402", max_results: 5 }],
  ["cyberwarex", "GET", "https://search.cyberwarex.com/search?q=x402&max_results=5&category=general"],
  ["orthogonal", "POST", "https://x402.orthogonal.com/serper/search", { q: "x402" }],
  ["webintel", "GET", "https://api.webintel-api.workers.dev/api/search/google-search?q=x402&limit=5"],
  ["serpgrab", "GET", "https://api.serpgrab.com/search?q=x402"],
];
for (const [ad, m, u, g] of R) {
  const sure = []; let r, t, j;
  try {
    for (let i = 0; i < 3; i++) { const b = performance.now(); r = await fetch(u, { method: m, headers: { "content-type": "application/json", accept: "application/json", "user-agent": "agichainai-live-check" }, body: g ? JSON.stringify(g) : undefined, signal: AbortSignal.timeout(15000) }); t = await r.text(); sure.push(Math.round(performance.now() - b)); }
    const h = r.headers.get("payment-required"); try { j = h ? JSON.parse(Buffer.from(h, "base64").toString()) : JSON.parse(t); } catch {}
    const a = (j?.accepts || []).filter((x) => /8453|^base$/.test(x.network) && x.scheme === "exact").map((x) => [x.amount ?? x.maxAmountRequired, x.payTo]);
    console.log("####", ad, r.status, sure.sort((x, y) => x - y)[1] + "ms", JSON.stringify(a.slice(0, 2)), "ağ:" + [...new Set((j?.accepts || []).map((x) => x.network))].length, String(j?.error || "").slice(0, 160), a.length ? "" : t.slice(0, 200));
    if (ad.startsWith("mrs") || ad === "oneshot" || ad === "orthogonal") console.log("#### ÇIKTI", ad, JSON.stringify(j?.extensions?.bazaar?.info?.output || {}).slice(0, 900));
  } catch (e) { console.log("####", ad, "HATA", String(e.message).slice(0, 100)); }
}

// 10 sonuç istenince fiyat değişiyor mu? (ödemesiz)
for (const [ad, m, u, g] of [["agentsearchhq-10", "POST", "https://api.agentsearchhq.com/x402/v1/search", { query: "x402", max_results: 10 }], ["cyberwarex-10", "GET", "https://search.cyberwarex.com/search?q=x402&max_results=10&category=general"]]) {
  const r = await fetch(u, { method: m, headers: { "content-type": "application/json", accept: "application/json" }, body: g ? JSON.stringify(g) : undefined }), t = await r.text(), h = r.headers.get("payment-required");
  let j; try { j = h ? JSON.parse(Buffer.from(h, "base64").toString()) : JSON.parse(t); } catch {}
  console.log("####", ad, r.status, JSON.stringify((j?.accepts || []).map((x) => x.amount ?? x.maxAmountRequired)), "ŞEMA", JSON.stringify(j?.extensions?.bazaar || {}).slice(0, 1800));
}

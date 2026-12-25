// Web araması: ödemesiz canlı kontrol.
const K = "https://agichainai-notary.aslanklc04.workers.dev", H = { "content-type": "application/json", "user-agent": "agichainai-live-check" };
const p = (r) => JSON.parse(Buffer.from(r.headers.get("payment-required") || "e30=", "base64").toString());
const v = await (await fetch(K + "/route", { headers: H })).json(); console.log("####", JSON.stringify(v.tasks["web-search"]));
for (const [ad, y, g] of [["yeni", "/route/web-search", { input: { query: "x402", max_results: 10, freshness: "week" } }], ["düz", "/route/web-search", { q: "x402", numResults: 3 }], ["get", "/route/web-search?q=x402&count=7"], ["kötü", "/route/web-search", { input: { query: "x", max_results: 99 } }]]) {
  const r = await fetch(K + y, { method: g ? "POST" : "GET", headers: H, body: g && JSON.stringify(g) }), j = p(r);
  console.log("####", ad, r.status, j.accepts?.[0]?.amount, j.error || "", Object.keys(j.extensions?.bazaar?.schema?.properties?.input?.properties?.body?.properties?.input?.properties || {}).join());
}
console.log("#### öztest", (await (await fetch(K + "/route/selftest", { headers: H })).text()).slice(0, 1500));

// AGI üyeliğinin bugünkü gerçek maliyeti ve ajanın bunu görüp görmediği (salt okuma; işlem yok).
const K = "https://agichainai-notary.aslanklc04.workers.dev", H = { "content-type": "application/json", "user-agent": "agichainai-live-check" }, G = "0x4200000000000000000000000000000000000006";
for (const w of ["ETH", "USDC"]) { const r = await fetch(K + "/agi/join", { method: "POST", headers: H, body: JSON.stringify({ from: G, payWith: w }) }), t = await r.text(); console.log("#### join", w, r.status, t.slice(0, 700)); }
console.log("#### guide", (await (await fetch(K + "/agi", { headers: H })).text()).slice(0, 2500));
for (const y of ["/base/price?token=" + G, "/base/gas", "/fx?to=USD", "/lp-lock?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631"]) { const j = await (await fetch(K + y, { headers: H })).json(); console.log("#### 402", y.slice(0, 14), Object.keys(j).join(","), JSON.stringify(j.holderAccess || j.membership || j.freeWithAgi || null).slice(0, 600)); }

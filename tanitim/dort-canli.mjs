// ClawHub metnindeki yarışma bilgileri canlıyla aynı mı?
const K = "https://agichainai-notary.aslanklc04.workers.dev", j = await (await fetch(K + "/contest")).json(), h = await (await fetch(K + "/contest/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ routes: [[3, 17, 8]] }) })).text();
console.log("####", JSON.stringify(j.contests), JSON.stringify(j.rules)); console.log("#### check", h.slice(0, 300));

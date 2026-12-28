// Hangi iş kaç satır okuyor? Özet uçları birer kez çağrılır, sonra ölçer okunur.
const K = "https://agichainai-notary.aslanklc04.workers.dev", al = async (y) => { const r = await fetch(K + y, { headers: { accept: "application/json", "user-agent": "agichainai-live-check" }, signal: AbortSignal.timeout(60000) }); return [r.status, await r.text()]; };
const yaz = async (n) => { const j = JSON.parse((await al("/storage"))[1]); for (const k of ["visitors", "store", "square"]) console.log("####", n, k, j[k]?.since, j[k]?.rowsRead, Object.entries(j[k]?.byWork || {}).map(([a, x]) => `${a}:${x.calls}x=${x.rowsRead}`).join(" | ")); };
if (true) { for (const y of ["/funnel", "/social?full=1", "/shop/list"]) console.log("####", y, (await al(y))[0]); await yaz("sonra"); }

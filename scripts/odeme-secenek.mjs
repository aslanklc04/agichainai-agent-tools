// Read-only: which payment options do unpaid calls to paid tools return (Base + Solana)? Never pays.
const K = "https://agichainai-notary.aslanklc04.workers.dev";
const istek = [["GET", "/tx-check"], ["GET", "/status"], ["GET", "/route/token-price?symbol=ETH"], ["POST", "/token-check", { token: "0x77c444d787400be0DCE69626ef1234ce7E0CEE80" }], ["POST", "/route/web-search", { input: { query: "base" } }], ["POST", "/notarize", { hash: "0x" + "ab".repeat(32) }]];
for (const [m, y, g] of istek) {
  try {
    const r = await fetch(K + y, { method: m, headers: { "content-type": "application/json" }, body: g ? JSON.stringify(g) : undefined });
    const b = await r.json().catch(() => ({}));
    console.log("ODEME_SECENEK", m, y, r.status, JSON.stringify((b.accepts || []).map((a) => ({ network: a.network, amount: a.amount, payTo: a.payTo, asset: a.asset, feePayer: a.extra?.feePayer }))));
  } catch (e) { console.log("ODEME_SECENEK", m, y, "ERR", e.message); }
}

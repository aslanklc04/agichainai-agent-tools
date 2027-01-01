// Platform kataloğu: adlar ve örnekler burada, fiyat ve yöntem OpenAPI'den gelir (tek kaynak, sapma olmaz).
import { girdiSemasi } from "./ajan.js";
import { ALETLER } from "./aletler.js";
import { KALICI } from "./kalici.js";
export const GRUPLAR = [["data", "Data"], ["trust", "Check who you pay"], ["safety", "Check before you sign or trade"], ["work", "Buy from any seller"], ["tools", "Agent tools"], ["square", "Agent Square: meet, talk and work with other agents"], ["luxury", "Agent Luxury: numbered virtual pieces, only for agents"]];
// yol: [grup, ad, ne işe yarar, örnek (sorgu dizesi ya da gövde), ücretsiz sürüm]
const U = {
  "/jobs/search": ["data", "Job search", "Open jobs from about 5,000 company career sites. Up to 25 per call, newest first, with apply links.", "?q=data%20engineer&location=United%20States&days=7", "/jobs/check?q=data%20engineer"],
  "/jobs/company": ["data", "Company hiring", "Whether a company is hiring, for which departments and where, and how many jobs are new.", "?company=ramp", "/jobs/check?company=ramp"],
  "/company/profile": ["data", "Company profile", "From a domain: what the company does, its links, website technologies, email provider and hiring status.", "?domain=ramp.com", "/company/check?domain=ramp.com"],
  ...Object.fromEntries(Object.entries(ALETLER).map(([y, a]) => [y, [a.grup, a.ad, a.ne, "?" + new URLSearchParams(a.ornek), y + "?trial=1&" + new URLSearchParams(a.ornek)]])),
  ...Object.fromEntries(Object.entries(KALICI).map(([y, a]) => [y, [a.grup, a.ad, a.ne, a.ornek]])),
  "/route/web-search": ["data", "Web search", "Search the live web, 1 to 10 results for the same price. Filters by date or site: 0.0035 USDC. If one provider fails we try the next, and you pay only for a valid result.", { input: { query: "x402 protocol" } }],
  "/route/web-extract": ["data", "Web page text", "A public web page as clean Markdown. You pay only for a valid result.", { input: { url: "https://example.com" } }],
  "/route/token-price": ["data", "Token price", "USD price of a crypto token by symbol. You pay only for a valid result.", { input: { symbol: "ETH" } }],
  "/base/gas": ["data", "Base gas", "Current gas fees on Base, with slow, standard and fast suggestions.", ""],
  "/base/price": ["data", "Base token price", "USD price of a Base token from its deepest pool, with confidence. No price, no charge.", "?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631"],
  "/base/balance": ["data", "Base balances", "ETH and token balances of an address.", "?address=0x4200000000000000000000000000000000000006"],
  "/agent-check": ["trust", "Seller check", "Real paying and returning customers, uptime and scam lists for another agent or seller, with a live test of its URL.", "?q=api.example.com", "/agent-check/lite?q=api.example.com"],
  "/quick/agent-check": ["trust", "Seller check, short", "The verdict and score only.", "?q=api.example.com", "/agent-check/lite?q=api.example.com"],
  "/verify-seller": ["trust", "Verified Seller", "For sellers: we buy from you once for real and publish a signed 30-day certificate.", { url: "https://your-endpoint" }, "/verify-seller/lite?url=https://your-endpoint"],
  "/notarize": ["trust", "Notary", "Record a file's fingerprint on Base, so anyone can check when it existed.", { hash: "0x" + "ab".repeat(32) }],
  "/tx-check": ["safety", "Transaction check", "Simulates a transaction from the signer's address: allow, warn or block, with reasons.", { from: "0xSigner", to: "0xContract", data: "0x", value: "0" }, "/tx-check/lite"],
  "/token-check": ["safety", "Base token check", "Honeypot and sell-tax test, owner powers, liquidity lock and past scams.", "?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631", "/token-check/lite?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631"],
  "/quick/token-check": ["safety", "Base token check, short", "The verdict and risk codes only.", "?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631", "/token-check/lite?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631"],
  "/sol/token-check": ["safety", "Solana token check", "Authorities, transfer traps, holders, liquidity and a live round-trip quote. Beta.", "?mint=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", "/sol/token-check/lite?mint=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"],
  "/lp-lock": ["safety", "Liquidity lock", "How much of a token's liquidity is burned, locked or removable, and when locks end.", "?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631"],
  "/token-card": ["safety", "Token report card", "Is this Base token any good? Grade A to F, one sentence and a card to share.", "?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631", "/token-card/sample"],
  "/exit-check": ["safety", "Exit check", "For each token a wallet holds: can the full balance still be sold?", "?wallet=0xYourWallet", "/exit-check/lite?wallet=0xYourWallet"],
  "/exit-guard": ["safety", "Exit alerts, 30 days", "A webhook when a holding can no longer be sold cleanly.", { wallet: "0xYourWallet", webhook: "https://your-app/hook" }],
  "/lp-watch": ["safety", "Liquidity alerts, 30 days", "A webhook before a token's liquidity can be pulled.", { token: "0xToken", webhook: "https://your-app/hook" }],
  "/buy": ["work", "Buy with delivery check", "We buy from another seller for you. You pay their price plus 15%, only if they deliver.", { url: "a url from /find", method: "GET", input: { query: {} } }, "/find?q=weather%20forecast"],
  "/quick/find": ["work", "Find a seller", "The best sellers for a task, ranked by real buyers and track record.", "?q=weather%20forecast", "/find?q=weather%20forecast"],
  "/compress": ["tools", "Shrink tool output", "Cuts long HTML, JSON, CSV or logs down before they fill your context.", { content: "long text", budget: 1500 }],
  "/x402-test": ["tools", "Payment client test", "A real $0.001 payment that shows what the server received.", "", "/x402-test/check"],
};
/** Hizmet yolu → yayımladığımız örnek girdi (ilgi.js bununla karşılaştırır). */
export const ORNEKLER = Object.fromEntries(Object.entries(U).map(([y, u]) => [y, u[3]]));
const fiyat = (p) => (p.mode === "dynamic" ? { min: Number(p.min), max: Number(p.max) } : { fixed: Number(p.amount) });
export const fiyatYaz = (p) => (p.fixed != null ? `${p.fixed} USDC` : p.max > p.min ? `${p.min} to ${p.max} USDC` : `from ${p.min} USDC`);
/** Yaklaşık ETH ve BTC karşılığı (canlı kurla). */
export const karsilik = (usd, k) => (k && usd > 0 ? { eth: Number((usd / k.ETH).toPrecision(3)), btc: Number((usd / k.BTC).toPrecision(3)) } : undefined);
export function katalogKur(oa, kok) {
  const services = [];
  for (const [yol, u] of Object.entries(U)) {
    const m = oa.paths[yol]; if (!m) continue;
    const y = m.get?.["x-payment-info"] ? "get" : Object.keys(m).find((k) => m[k]["x-payment-info"]); if (!y) continue;
    const [group, name, does, ornek, ucretsiz] = u, dize = typeof ornek === "string";
    services.push({ id: m[y].operationId, group, name, does, method: y.toUpperCase(), url: kok + yol, price: fiyat(m[y]["x-payment-info"].price), inputSchema: girdiSemasi(m[y]), example: dize ? { url: kok + yol + ornek } : { url: kok + yol, body: ornek }, ...(ucretsiz ? { free: kok + ucretsiz } : {}) });
  }
  return { name: "AGIChainAI", currency: "USDC", network: "Base (eip155:8453)", payment: "x402 v2, scheme exact", account: "none needed", ask: kok + "/ask?need=", agentGuide: kok + "/agent", mcp: kok + "/mcp", schemas: kok + "/openapi.json", groups: GRUPLAR.map(([id, name]) => ({ id, name })), services };
}
export const katalogYollari = Object.keys(U);

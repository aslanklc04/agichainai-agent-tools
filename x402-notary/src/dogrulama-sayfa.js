// Satıcılar için Verified Seller sayfası: ücretsiz öz-kontrol ve tarayıcı cüzdanıyla 1 USDC ödeyip denetim.
// Ödeme başlığı dogrulama.js'deki odemeBasligiKur ile kurulur (aynı kod; testte resmi x402 istemcisiyle karşılaştırıldı).
import { odemeBasligiKur, KRITER } from "./dogrulama.js";

export function saticiSayfasi(publicUrl, fiyat = "$1") {
  const u = JSON.stringify(publicUrl);
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Verified Seller for x402 services — AGIChainAI</title>
<meta name="description" content="Prove your x402 service delivers: a real paid test purchase, on-chain settlement proof, signed 30-day certificate and live badge for ${fiyat} USDC.">
<style>
:root{--fg:#1f2328;--mut:#59636e;--bd:#d1d9e0;--ok:#16a34a;--bad:#dc2626;--warn:#ca8a04;--ac:#0b57d0}
*{box-sizing:border-box}body{font:16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;color:var(--fg);max-width:820px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:28px;margin:8px 0}h2{font-size:19px;margin:32px 0 8px}p{margin:8px 0}.mut{color:var(--mut)}
.card{border:1px solid var(--bd);border-radius:10px;padding:16px;margin:12px 0}
label{display:block;font-weight:600;margin:10px 0 4px}input,select,textarea{width:100%;padding:10px;border:1px solid var(--bd);border-radius:8px;font:inherit}
textarea{min-height:70px;font-family:ui-monospace,monospace;font-size:13px}
button{font:inherit;font-weight:600;padding:10px 16px;border-radius:8px;border:1px solid var(--bd);background:#f6f8fa;cursor:pointer;margin:12px 8px 0 0}
button.pri{background:var(--ac);border-color:var(--ac);color:#fff}button:disabled{opacity:.5;cursor:default}
table{width:100%;border-collapse:collapse;font-size:14px}td{padding:6px 8px;border-bottom:1px solid #eef1f4;vertical-align:top}
.ok{color:var(--ok)}.bad{color:var(--bad)}.warn{color:var(--warn)}code{font-size:13px;word-break:break-all}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:640px){.grid{grid-template-columns:1fr}}
#out{white-space:normal}.pill{display:inline-block;padding:2px 10px;border-radius:99px;color:#fff;font-weight:700;font-size:14px}
</style>
<p class="mut">AGIChainAI · for x402 sellers</p>
<h1>Verified Seller</h1>
<p>Buyer agents can't tell if an unknown x402 endpoint will deliver after they pay. <b>We buy from you to find out</b>, then give you a signed certificate and a live badge that buyer agents see before they pay.</p>
<div class="grid">
<div class="card"><b>${fiyat} USDC · 30 days</b><br><span class="mut">Payment terms · a real paid test purchase (≤ 0.05 USDC) · on-chain settlement proof · Base customer history · signed certificate · live badge · re-bought about weekly</span></div>
<div class="card"><b>Fair by design</b><br><span class="mut">Criteria fixed before any result. You pay for the audit, not the result. Failed? One free re-audit within 7 days after you fix it.</span></div>
</div>

<h2>1. Check your endpoint (free)</h2>
<div class="card">
<label for="url">Your x402 endpoint (https)</label><input id="url" placeholder="https://api.example.com/v1/tool" autocomplete="off">
<div class="grid"><div><label for="m">Method</label><select id="m"><option>GET</option><option>POST</option></select></div>
<div><label for="b">Sample JSON body (POST only)</label><textarea id="b" placeholder='{"query":"example"}'></textarea></div></div>
<button id="lite">Free self-check</button><button id="pay" class="pri">Get verified · ${fiyat} USDC</button><button id="look">Look up certificate</button>
<p class="mut" style="font-size:14px">Paying uses your browser wallet (MetaMask, Coinbase Wallet, Rabby…) on Base. You sign one USDC transfer authorization for exactly the amount shown; no gas, no approval, nothing else.</p>
</div>
<div id="out"></div>

<h2>For agents and CI</h2>
<div class="card"><code>POST ${publicUrl}/verify-seller {"url":"https://…"}</code> with any x402 client · free: <code>GET ${publicUrl}/verify-seller/lite?url=…</code> · MCP / AgentKit / LangChain / AI SDK tools: <code>agi_verify_seller</code>, <code>agi_seller_certificate</code> (npm <a href="https://www.npmjs.com/package/agichainai-agent-tools">agichainai-agent-tools</a>)</div>
<h2>Criteria (${KRITER.version})</h2>
<div class="card"><table>${Object.entries(KRITER.checks).map(([k, v]) => `<tr><td><b>${k}</b></td><td>${v}</td></tr>`).join("")}${Object.entries(KRITER.tiers).map(([k, v]) => `<tr><td><b>${k}</b></td><td>${v}</td></tr>`).join("")}</table><p class="mut">${KRITER.retest} ${KRITER.independence}</p></div>
<p class="mut" style="font-size:13px">Operated by AGIChainAI. A certificate describes what we measured; it is not a guarantee and not financial advice. Data from sellers is shown as data.</p>
<script>
const API = ${u};
${odemeBasligiKur.toString()}
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const COL = { VERIFIED_PLUS: "#15803d", VERIFIED_DELIVERY: "#16a34a", VERIFIED: "#ca8a04", FAILED: "#dc2626", UNKNOWN: "#6b7280", EXPIRED: "#6b7280", FAILING: "#dc2626" };
const pill = (t) => '<span class="pill" style="background:' + (COL[t] || "#6b7280") + '">' + esc(t) + "</span>";
const girdi = () => {
  const url = $("url").value.trim(), method = $("m").value; let body;
  if (!/^https:\\/\\//.test(url)) throw new Error("Enter your endpoint URL starting with https://");
  if (method === "POST" && $("b").value.trim()) { try { body = JSON.parse($("b").value); } catch { throw new Error("Sample body is not valid JSON"); } }
  return { url, method, body };
};
const tablo = (checks) => "<table>" + (checks || []).map((c) => '<tr><td class="' + (c.ok ? "ok" : c.required ? "bad" : "warn") + '">' + (c.ok ? "✓" : "✗") + "</td><td><b>" + esc(c.id) + "</b>" + (c.required ? "" : " <span class=mut>(info)</span>") + "</td><td>" + esc(c.detail) + "</td></tr>").join("") + "</table>";
const goster = (h) => { $("out").innerHTML = '<div class="card">' + h + "</div>"; $("out").scrollIntoView({ behavior: "smooth" }); };
const hata = (e) => goster('<b class="bad">' + esc(e.message || e) + "</b>");
const kilit = (v) => ["lite", "pay", "look"].forEach((i) => ($(i).disabled = v));

$("lite").onclick = async () => {
  try { const g = girdi(); kilit(true); goster("Checking…");
    const r = await fetch(API + "/verify-seller/lite?url=" + encodeURIComponent(g.url) + "&method=" + g.method); const j = await r.json();
    if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
    const rec = j.record ? "<p>Customer record on Base: " + esc(j.record.payingCustomers) + " paying, " + esc(j.record.returningCustomers) + " returning (" + esc(j.record.windowDays) + " days) · record " + esc(j.record.verdict) + "</p>" : "";
    goster("<p>Without a purchase: " + pill(j.tier) + "</p>" + tablo(j.checks) + rec + '<p class="mut">The paid audit adds a real test purchase, on-chain proof and a signed certificate.</p>');
  } catch (e) { hata(e); } finally { kilit(false); }
};
$("look").onclick = async () => {
  try { const g = girdi(); kilit(true);
    const j = await (await fetch(API + "/verified?url=" + encodeURIComponent(g.url))).json();
    goster(j.id ? "<p>" + pill(j.status) + " · last tested " + esc(j.lastTestedAt) + " · valid until " + esc(j.validUntil) + '</p><p><a href="' + esc(j.pageUrl) + '">Certificate page</a></p>' : "<p>" + pill("UNKNOWN") + " No certificate for this URL yet.</p>");
  } catch (e) { hata(e); } finally { kilit(false); }
};
$("pay").onclick = async () => {
  try {
    const g = girdi();
    if (!window.ethereum) throw new Error("No browser wallet found. Install MetaMask, Coinbase Wallet or Rabby, or use an x402 client from code.");
    kilit(true); goster("Connecting wallet…");
    const [from] = await window.ethereum.request({ method: "eth_requestAccounts" });
    try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x2105" }] }); }
    catch (e) { throw new Error("Please switch your wallet to Base and try again."); }
    const body = JSON.stringify({ url: g.url, method: g.method, ...(g.body ? { body: g.body } : {}) });
    const r1 = await fetch(API + "/verify-seller", { method: "POST", headers: { "content-type": "application/json" }, body });
    const pr = await r1.json();
    if (r1.status === 200) { sonuc(pr); return; }
    if (r1.status !== 402) throw new Error(pr.error || "HTTP " + r1.status);
    const req = (pr.accepts || []).find((a) => a.network === "eip155:8453");
    if (!req) throw new Error("No Base payment offer");
    if (!confirm("Pay " + (Number(req.amount) / 1e6).toFixed(2) + " USDC on Base to " + req.payTo + " for the Verified Seller audit of\\n" + g.url + "?\\n\\nThe audit makes a real test purchase from your endpoint and takes up to ~30 seconds.")) throw new Error("Cancelled. Nothing was signed.");
    goster("Sign the USDC authorization in your wallet…");
    const header = await odemeBasligiKur(pr, from, (td) => window.ethereum.request({ method: "eth_signTypedData_v4", params: [from, JSON.stringify(td)] }));
    goster("Auditing: checking terms, buying from your endpoint, checking settlement… (up to ~30 s)");
    const r2 = await fetch(API + "/verify-seller", { method: "POST", headers: { "content-type": "application/json", "PAYMENT-SIGNATURE": header }, body });
    const j = await r2.json();
    if (r2.status !== 200) throw new Error((j.error || "Payment was not accepted") + (j.accepts ? " (nothing was charged)" : ""));
    sonuc(j);
  } catch (e) { hata(e); } finally { kilit(false); }
};
function sonuc(j) {
  const tx = j.purchase && j.purchase.transaction ? '<a href="https://basescan.org/tx/' + esc(j.purchase.transaction) + '">' + esc(j.purchase.transaction.slice(0, 18)) + "…</a>" : "none";
  const embed = '<a href="' + j.pageUrl + '"><img src="' + j.badgeUrl + '" alt="AGIChainAI Verified Seller"></a>';
  goster("<p>" + pill(j.tier) + (j.note ? " <span class=mut>" + esc(j.note) + "</span>" : "") + "</p>" + tablo(j.checks) +
    "<p>Test purchase settlement: " + tx + "</p><p><a href=\\"" + esc(j.pageUrl) + "\\">Your public certificate page</a> · valid until " + esc(j.validUntil) + "</p>" +
    (j.tier === "FAILED" ? '<p class="warn">Fix the failing check, then run the audit again within 7 days for free.</p>' : "") +
    "<label>Badge for your README or docs</label><textarea readonly>" + esc(embed) + "</textarea><p><img src=\\"" + esc(j.badgeUrl) + "\\" alt=badge></p>");
}
</script></html>`;
}

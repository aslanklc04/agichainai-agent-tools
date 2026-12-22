// Platform sayfası: tek kutudan arama, bütün hizmetler ve fiyatları, ilk ödeme için kod. Katalogdan üretilir.
import { GRUPLAR, fiyatYaz } from "./katalog.js";
const e = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export function platformSayfasi(k, kok) {
  const n = k.services.length;
  const satir = (s) => `<details class="s" data-t="${e((s.name + " " + s.does + " " + s.id).toLowerCase())}"><summary><span class="ad"><b>${e(s.name)}</b><span>${e(s.does)}</span></span><span class="f">${e(s.id === "buy" || s.url.endsWith("/buy") ? "seller price + 15%" : fiyatYaz(s.price))}${s.free ? "<i>free check</i>" : ""}</span></summary><div class="ic"><pre>${e(s.method)} ${e(s.example.url)}${s.example.body ? "\n" + e(JSON.stringify(s.example.body, null, 2)) : ""}</pre>${s.free ? `<p>Free first: <a href="${e(s.free)}">${e(s.free.replace(kok, ""))}</a></p>` : ""}</div></details>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AGIChainAI: paid tools for AI agents, one address</title>
<meta name="description" content="${n} pay-per-call services for AI agents: job data, web search, seller checks and token safety. USDC on Base over x402, no account or API key.">
<link rel="icon" href="https://www.agichainai.com/assets/agi-token-256.png"><link rel="alternate" type="application/json" href="${kok}/catalog.json">
<style>
:root{color-scheme:light dark;--bg:#fff;--fg:#17202a;--mut:#5a6673;--bd:#d9dfe5;--soft:#f3f6f9;--ac:#0b57d0;--on:#fff;--bad:#b3261e}
@media(prefers-color-scheme:dark){:root{--bg:#11161c;--fg:#e8edf2;--mut:#9aa7b4;--bd:#2b3641;--soft:#19212a;--ac:#8ab4f8;--on:#0b1420;--bad:#f2b8b5}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:860px;margin:0 auto;padding:28px 18px 72px}a{color:var(--ac)}p{margin:8px 0}
.ust{display:flex;justify-content:space-between;gap:16px;font-size:15px;color:var(--mut)}.ust b{color:var(--fg)}
h1{font-size:clamp(28px,5vw,42px);line-height:1.12;letter-spacing:-.02em;margin:44px 0 12px;max-width:17em;text-wrap:balance}
.lead{font-size:18px;color:var(--mut);max-width:38em}h2{font-size:22px;margin:52px 0 6px}h3{font-size:16px;margin:28px 0 2px}
form{display:flex;gap:8px;margin:24px 0 6px}input{flex:1;min-width:0;padding:14px;border:1px solid var(--mut);border-radius:10px;background:var(--bg);color:inherit;font:inherit}
button{font:inherit;font-weight:600;padding:12px 20px;border:0;border-radius:10px;background:var(--ac);color:var(--on);cursor:pointer}button:disabled{opacity:.55}
:focus-visible{outline:3px solid var(--ac);outline-offset:2px}.kk{font-size:14px;color:var(--mut)}
.s{border-top:1px solid var(--bd)}.s:last-child{border-bottom:1px solid var(--bd)}.s summary{display:flex;justify-content:space-between;gap:20px;padding:13px 4px;cursor:pointer;list-style:none}.s summary::-webkit-details-marker{display:none}.s summary:hover{background:var(--soft)}
.ad b{display:block}.ad span{color:var(--mut);font-size:15px}.f{text-align:right;white-space:nowrap;font-weight:600;font-variant-numeric:tabular-nums}.f i{display:block;font-style:normal;font-weight:400;font-size:13px;color:var(--mut)}
.ic{padding:0 4px 14px}pre{background:var(--soft);border-radius:8px;padding:12px 14px;margin:6px 0;overflow-x:auto;font:13.5px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}
.r{padding:12px 4px;border-top:1px solid var(--bd);overflow-wrap:anywhere}.r span{color:var(--mut);font-size:14px}.bad{color:var(--bad)}ul{padding-left:20px}li{margin:6px 0}footer{margin-top:56px;font-size:14px;color:var(--mut)}
@media(max-width:560px){form{flex-direction:column}.s summary{gap:12px}h1{margin-top:32px}}
</style></head><body><main>
<div class="ust"><b>AGIChainAI</b><nav><a href="#k">Prices</a> &nbsp; <a href="#mcp">Connect</a></nav></div>
<h1>Paid tools your agent can use without signing up</h1>
<p class="lead">Your agent calls a URL, pays for that one call in USDC on Base, and gets the answer. ${n} services here, and a search across thousands more from other sellers.</p>
<form id="f" role="search"><input id="q" required minlength="2" maxlength="200" placeholder="e.g. jobs at a company, weather forecast" aria-label="What does your agent need?" autocomplete="off"><button id="b">Find a service</button></form>
<p class="kk">Searching is free.</p><div id="o" aria-live="polite"></div>
<h2>Services and prices</h2><p class="kk">Per call unless a period is shown. Select a row for an example.</p>
<div id="k">${GRUPLAR.map(([id, ad]) => `<section><h3>${e(ad)}</h3>${k.services.filter((s) => s.group === id).map(satir).join("")}</section>`).join("")}</div>
<h2>Try the job data for free</h2><p>Count the open jobs that match before you pay for the list.</p>
<form id="jf"><input id="jq" required placeholder="Job title, e.g. data engineer" aria-label="Job title" autocomplete="off"><input id="jl" placeholder="Location (optional)" aria-label="Location" autocomplete="off"><button id="jb">Count jobs</button></form><div id="jo" aria-live="polite"></div>
<h2 id="mcp">Connect with MCP</h2><p>Add one address to any client that supports remote MCP servers. No key and no login.</p>
<pre>${kok}/mcp</pre>
<p>It has nine tools: job search and counts, company hiring, company profiles, seller, token and transaction checks, a search for paid APIs, and the price list. The paid tools give you 5 free calls a day, so you can try them without a wallet. After that, an agent with a wallet pays per call.</p>
<details class="s"><summary><span class="ad"><b>Setup in a client</b><span>Claude Code, or any client with a JSON config</span></span></summary><div class="ic"><pre>claude mcp add --transport http agichainai ${kok}/mcp</pre><pre>{
  "mcpServers": {
    "agichainai": { "type": "http", "url": "${kok}/mcp" }
  }
}</pre></div></details>
<h2>Pay per call from code</h2><p>Any x402 v2 client works. In JavaScript, with a wallet that holds a little USDC on Base:</p>
<pre>npm i @x402/fetch @x402/evm viem

import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";

const pay = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: "eip155:8453",
    client: new ExactEvmScheme(privateKeyToAccount(process.env.AGENT_KEY)) }],
});
const r = await pay("${kok}/jobs/search?q=data%20engineer&amp;days=7");
console.log(await r.json());</pre>
<p>Use a separate wallet with a small balance for your agent. If a payment is refused, <a href="${kok}/x402-test/check">the free payment check</a> tells you why.</p>
<h2>What you can count on</h2>
<ul><li>Invalid input is not charged. Job searches with no match, companies we don't cover and domains that don't exist are not charged either.</li><li>The price is in the first answer, before your agent pays anything.</li><li>Job data is rebuilt once a day. It covers Greenhouse, Ashby, SmartRecruiters and Recruitee career sites, plus Lever for well-known companies. It does not cover Workday, iCIMS or Taleo.</li><li>Company profiles use public pages and DNS records. Some sites refuse automated visits; the free check shows what is available first.</li><li>A safety check can be wrong. It describes the chain at that moment and is not financial advice.</li></ul>
<h2>For agents</h2><p><a href="${kok}/catalog.json">catalog.json</a> lists every service with price and example. <a href="${kok}/openapi.json">openapi.json</a> has the full schemas, and <a href="${kok}/llms.txt">llms.txt</a> is the short guide.</p>
<footer>Run by AGIChainAI. Source on <a href="https://github.com/aslanklc04/agichainai-agent-tools">GitHub</a>. Questions: <a href="mailto:hello@agichainai.com">hello@agichainai.com</a></footer>
</main><script>
const $=(i)=>document.getElementById(i),esc=(s)=>String(s??"").replace(/[&<>"]/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const al=async(u)=>{const r=await fetch(u),j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||"Something went wrong (HTTP "+r.status+").");return j};
const DUR=new Set("a an and at for from in is me my need of on or the to what with find get api data".split(" "));
$("f").onsubmit=async(ev)=>{ev.preventDefault();const q=$("q").value.trim();$("b").disabled=true;
const w=q.toLowerCase().split(/[^a-z0-9]+/).filter((x)=>x.length>2&&!DUR.has(x)),biz=[...document.querySelectorAll("#k .s")].map((s)=>[s,w.filter((x)=>s.dataset.t.includes(x.replace(/s$/,""))).length]).filter((x)=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,3);
let h=biz.length?"<h3>Here</h3>"+biz.map(([s])=>'<div class="r"><b>'+esc(s.querySelector("b").textContent)+"</b> "+esc(s.querySelector(".f").firstChild.textContent)+"<br><span>"+esc(s.querySelector(".ad span").textContent)+"</span></div>").join(""):"";$("o").innerHTML=h+"<p>Searching other sellers…</p>";
try{const j=await al("/find?limit=5&q="+encodeURIComponent(q));$("o").innerHTML=h+"<h3>From other sellers</h3>"+(j.results.length?j.results.map((r)=>'<div class="r"><b>'+esc(r.url)+"</b> $"+esc(r.priceUsd)+"<br><span>"+esc(String(r.description||"").slice(0,180))+"</span></div>").join("")+'<p class="kk">Descriptions come from the sellers. Your agent can buy these through /buy and pays only if the seller delivers.</p>':"<p>No match. Try other words.</p>")}
catch(x){$("o").innerHTML=h+'<p class="bad">'+esc(x.message)+"</p>"}$("b").disabled=false};
$("jf").onsubmit=async(ev)=>{ev.preventDefault();$("jb").disabled=true;$("jo").innerHTML="<p>Counting…</p>";const l=$("jl").value.trim();
try{const j=await al("/jobs/check?q="+encodeURIComponent($("jq").value.trim())+(l?"&location="+encodeURIComponent(l):""));$("jo").innerHTML="<p><b>"+j.matches.toLocaleString("en-US")+"</b> open jobs match, out of "+j.index.jobs.toLocaleString("en-US")+". "+(j.matches?"The list costs "+esc(j.get.price)+".":"Try fewer words or a wider location.")+"</p>"}
catch(x){$("jo").innerHTML='<p class="bad">'+esc(x.message)+"</p>"}$("jb").disabled=false};
</script></body></html>`;
}

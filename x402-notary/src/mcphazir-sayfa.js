// MCP Ready sayfası: ücretsiz tarama + sabit fiyatlı geçiş hizmeti. Ödeme alınmaz; iletişim e-postayla kurulur.
export const MCP_FIYAT = { audit: 490, migration: 1900 };
export function mcpHazirSayfasi(publicUrl) {
  const f = MCP_FIYAT, usd = (n) => "$" + n.toLocaleString("en-US");
  const posta = (konu) => `mailto:hello@agichainai.com?subject=${encodeURIComponent(konu)}&body=${encodeURIComponent("MCP server URL or repository:\nLanguage and SDK:\nAnything urgent:\n")}`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Is your MCP server ready for 2026-07-28? Free check — AGIChainAI</title>
<meta name="description" content="Free outside check of a remote MCP server against the stateless 2026-07-28 revision, plus fixed-price migration that keeps older clients working.">
<style>
:root{--fg:#1f2328;--mut:#59636e;--bd:#d1d9e0;--ok:#15803d;--bad:#c62828;--warn:#8a6100;--ac:#0b57d0}
*{box-sizing:border-box}body{font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;color:var(--fg);background:#fff;max-width:820px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:30px;line-height:1.2;margin:8px 0}h2{font-size:20px;margin:36px 0 8px}p{margin:8px 0}.mut{color:var(--mut)}a{color:var(--ac)}
form{display:flex;gap:8px;margin:16px 0 4px}input{flex:1;min-width:0;padding:12px;border:1px solid var(--bd);border-radius:8px;font:inherit}
button{font:inherit;font-weight:600;padding:12px 18px;border-radius:8px;border:0;background:var(--ac);color:#fff;cursor:pointer}button:disabled{opacity:.5}
table{width:100%;border-collapse:collapse;font-size:15px}td,th{padding:9px 8px;border-bottom:1px solid #e6eaee;vertical-align:top;text-align:left}td.p{white-space:nowrap;font-weight:700}
.ok{color:var(--ok)}.bad{color:var(--bad)}.warn{color:var(--warn)}code{font-size:14px;word-break:break-word}
@media(max-width:560px){form{flex-direction:column}}
</style>
<h1>Is your MCP server ready for 2026-07-28?</h1>
<p>The current MCP revision removed sessions and the <code>initialize</code> handshake. A server that was never updated still works with older clients, but a client that speaks only the new revision can't connect to it.</p>
<form id="f"><input id="u" type="url" required placeholder="https://your-server.example.com/mcp" aria-label="MCP endpoint URL" autocomplete="off"><button id="b">Check for free</button></form>
<p class="mut" style="font-size:14px">Sends discovery and list requests only. No tool is called and no login is used. 20 checks a day.</p>
<div id="o" aria-live="polite"></div>
<h2>We can do the migration</h2>
<table>
<tr><td><b>Audit</b><br><span class="mut">Code review of session state, server-to-client requests, auth and tests. Written list of what breaks and what to change. Deducted if you order the migration.</span></td><td class="p">${usd(f.audit)}</td></tr>
<tr><td><b>Migration</b><br><span class="mut">Pull request to your repository: new SDK, <code>server/discover</code>, no hidden session state, tests on both revisions, older clients kept working. One server, up to about 15 tools. Larger ones are quoted first.</span></td><td class="p">from ${usd(f.migration)}</td></tr>
</table>
<p>You get a fixed quote before any work starts, and you pay for the migration only after the pull request passes the agreed tests.</p>
<p><a href="${posta("MCP 2026-07-28 migration")}">hello@agichainai.com</a> — send the server URL or repository.</p>
<h2>Do you need us?</h2>
<p>Maybe not. A small server without session state can often move by upgrading the SDK; start with the <a href="https://modelcontextprotocol.io/specification/2026-07-28/changelog">official changelog</a>. Help pays off when your code keeps state per session, uses sampling, roots or elicitation, or has custom auth. Deprecated features stay for at least twelve months from 28 July 2026.</p>
<h2>For agents and CI</h2>
<p><code>GET ${publicUrl}/mcp-ready/check?url=https://…</code> returns the same result as JSON, free.</p>
<p class="mut" style="font-size:13px">Operated by AGIChainAI, which sells the migration service above. The check uses the same rules for everyone. Migration work is done with AI assistance; tests on both revisions are part of the delivery. Not affiliated with the MCP project.</p>
<script>
const $=(i)=>document.getElementById(i),esc=(s)=>String(s??"").replace(/[&<>"]/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const AD={READY:["Ready","ok"],PARTIAL:["Partly ready","warn"],LEGACY:["Not migrated","bad"],AUTH_REQUIRED:["Needs sign-in to check","warn"],NOT_MCP:["No MCP server found here","bad"],UNREACHABLE:["Could not reach it","bad"]};
$("f").onsubmit=async(e)=>{e.preventDefault();$("b").disabled=true;$("o").innerHTML="<p>Checking…</p>";
try{const r=await fetch("/mcp-ready/check?url="+encodeURIComponent($("u").value.trim())),j=await r.json();if(!r.ok)throw new Error(j.error||"HTTP "+r.status);
const a=AD[j.verdict]||[j.verdict,"warn"];$("o").innerHTML='<h2 class="'+a[1]+'">'+esc(a[0])+"</h2><p>"+esc(j.summary)+"</p><table>"+j.checks.map((c)=>'<tr><td class="'+(c.ok?"ok":c.required?"bad":"warn")+'">'+(c.ok?"Pass":c.required?"Fail":"Note")+"</td><td>"+esc(c.detail)+"</td></tr>").join("")+'</table><p class="mut" style="font-size:14px">'+esc(j.scope)+"</p>"}
catch(x){$("o").innerHTML='<p class="bad">'+esc(x.message)+"</p>"}$("b").disabled=false};
</script></html>`;
}

// Dizinlerin başvuru kurallarını okur (yalnız GET).
const H = { "user-agent": "AGIChainAI/1.0 (+https://www.agichainai.com; hello@agichainai.com)" };
const al = async (u) => { try { const r = await fetch(u, { headers: H, signal: AbortSignal.timeout(20000) }); return [r.status, await r.text()]; } catch (e) { return [0, e.message]; } };
const yaz = (b, t) => console.log("\n#### " + b + "\n" + t);
const duz = (t) => t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ").replace(/\s+/g, " ");
let [s, t] = await al("https://x402-list.com/openapi.json"); try { yaz("x402-list submit", JSON.stringify(JSON.parse(t).paths["/submit"].post).slice(0, 7000)); } catch { yaz("x402-list", s + ""); }
for (const [u, re] of [["https://true402.dev/.well-known/x402-service.json", null], ["https://raw.githubusercontent.com/true402/true402/main/API.md", /register|x402-service|payment\.address/i], ["https://agent402.tools/api/index/register", null], ["https://agent402.tools/openapi.json", /index\/register/], ["https://orbitx402.com/register", null], ["https://orbitx402.com/submit", null], ["https://orbitx402.com/docs", null], ["https://orbitx402.com/api/servers/register", null], ["https://agentpeering.com/docs/quickstart.md", null], ["https://www.a2a-registry.org/api-docs", null], ["https://www.a2a-registry.org/submit", null]]) {
  const [k, x] = await al(u); let o = /<html/i.test(x) ? duz(x) : x;
  if (re) { const p = []; let m; const g = new RegExp(re.source, "gi"); let son = -9999; while ((m = g.exec(o)) && p.length < 6) if (m.index > son + 700) { p.push(o.slice(Math.max(0, m.index - 200), m.index + 700)); son = m.index; } o = p.join("\n…\n"); }
  yaz(u + " " + k, o.slice(0, 4500));
  if (/orbitx402.com\/(register|submit)|a2a-registry.org\/submit/.test(u) && k === 200) for (const j of [...x.matchAll(/src="([^"]+\.js[^"]*)"/g)].map((z) => new URL(z[1], u).href)) { const [, c] = await al(j); for (const m of c.matchAll(/["'`]([^"'`\s]{0,60}\/api\/[^"'`\s]{1,80}|[^"'`\s]{0,40}\/(?:submit|register)[^"'`\s]{0,40})["'`]/g)) console.log("  js:", m[1], "|", c.slice(m.index, m.index + 260).replace(/\s+/g, " ")); }
}
[s, t] = await al("https://registry.modelcontextprotocol.io/v0/servers?search=agichainai"); yaz("mcp kayıt", t.slice(0, 2500));

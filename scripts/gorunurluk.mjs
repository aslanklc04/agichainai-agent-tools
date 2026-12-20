// Görünürlük kontrolü: ajanların bizi bulduğu yerlerde gerçekten var mıyız?
// Coinbase Bazaar keşif listesi (Agentic Market'i besler), MCP Kayıt Defteri, npm, x402scan.
// Çıktı yalnız bizim kaynaklarımız hakkındadır; başka satıcıların verisi yazılmaz.
const BIZ = "agichainai-notary.aslanklc04.workers.dev";
const ucretli = ["/token-check", "/agent-check", "/verify-seller", "/tx-check", "/sol/token-check", "/lp-lock", "/exit-check", "/exit-guard", "/lp-watch", "/notarize", "/compress", "/route/web-search", "/route/web-extract", "/route/token-price", "/base/gas", "/base/price", "/base/balance"];
const al = async (u) => { const r = await fetch(u, { headers: { accept: "application/json", "user-agent": "agichainai-visibility/1" } }); if (!r.ok) throw new Error(`${u} HTTP ${r.status}`); return r.json(); };
const satir = [];
const yaz = (s) => { satir.push(s); console.log(s); };

// 1) Coinbase CDP Bazaar keşif listesi
try {
  const bulunan = new Map();
  let offset = 0, toplam = null, sayfa = 0;
  while (sayfa++ < 60) {
    const j = await al(`https://api.cdp.coinbase.com/platform/v2/x402/discovery/resources?limit=1000&offset=${offset}`);
    const items = j.items || j.resources || [];
    toplam = j.pagination?.total ?? toplam;
    for (const it of items) {
      const u = String(it.resource || it.url || "");
      if (u.includes(BIZ)) bulunan.set(new URL(u).pathname, it.lastUpdated || it.updatedAt || "");
    }
    if (items.length < 1000) break;
    offset += 1000;
  }
  yaz(`## Coinbase Bazaar (feeds Agentic Market)\nindexed: ${bulunan.size} of our paid paths (catalog total ${toplam ?? "?"})`);
  for (const y of ucretli) yaz(`- ${bulunan.has(y) ? "YES" : "no "} ${y}${bulunan.get(y) ? " (updated " + bulunan.get(y) + ")" : ""}`);
} catch (e) { yaz("## Coinbase Bazaar\nerror: " + e.message); }

// 2) MCP Kayıt Defteri
try {
  const j = await al("https://registry.modelcontextprotocol.io/v0/servers?search=agichainai");
  const son = (j.servers || []).map((s) => s.server || s).find((s) => (s._meta?.["io.modelcontextprotocol.registry/official"]?.isLatest) ?? true);
  const surumler = (j.servers || []).map((s) => (s.server || s).version);
  yaz(`\n## MCP Registry\nlatest listed: ${surumler.at(-1)} (${surumler.length} versions)`);
} catch (e) { yaz("\n## MCP Registry\nerror: " + e.message); }

// 3) npm
for (const p of ["agichainai-agent-tools", "plugin-agichainai"]) {
  try { const j = await al(`https://registry.npmjs.org/${p}/latest`); const d = await al(`https://api.npmjs.org/downloads/point/last-week/${p}`).catch(() => ({})); yaz(`\n## npm ${p}\nlatest ${j.version} · downloads last week ${d.downloads ?? "?"}`); }
  catch (e) { yaz(`\n## npm ${p}\nerror: ` + e.message); }
}

// 4) Kendi keşif dosyalarımız
try {
  const o = await al(`https://${BIZ}/openapi.json`);
  const w = await al(`https://${BIZ}/.well-known/x402`);
  yaz(`\n## Our discovery files\nopenapi paths: ${Object.keys(o.paths || {}).length} · well-known resources: ${(w.resources || []).length} · version ${o.info?.version}`);
} catch (e) { yaz("\n## Our discovery files\nerror: " + e.message); }

if (process.env.GITHUB_STEP_SUMMARY) { const fs = await import("node:fs"); fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, satir.join("\n") + "\n"); }

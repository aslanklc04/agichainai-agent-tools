// Arama satıcılarının herkese açık şartlarında yeniden satışla ilgili cümleler. Yalnız okur, para yok.
const S = ["https://mrscraper.com", "https://www.mrscraper.com", "https://oneshotagent.com", "https://win.oneshotagent.com", "https://orthogonal.com", "https://www.orthogonal.com", "https://serper.dev", "https://agentsearchhq.com", "https://api.agentsearchhq.com", "https://cyberwarex.com", "https://search.cyberwarex.com", "https://api.webintel-api.workers.dev"];
const Y = ["/terms", "/terms-of-service", "/terms-and-conditions", "/tos", "/legal/terms", "/legal", "/terms-of-use", "/llms.txt", "/terms.html"];
const al = async (u) => { try { const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0 agichainai-research" }, signal: AbortSignal.timeout(12000) }); return [r.status, await r.text(), r.url]; } catch (e) { return [0, "", String(e.message).slice(0, 40)]; } };
const duz = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&\w+;|&#\d+;/g, " ").replace(/\s+/g, " ");
for (const s of S) {
  const [d, h] = await al(s), bag = [...new Set([...h.matchAll(/href="([^"]*(?:terms|legal|tos)[^"]*)"/gi)].map((m) => { try { return new URL(m[1], s).href; } catch { return ""; } }).filter(Boolean))].slice(0, 5);
  const gor = new Set();
  for (const u of [...bag, ...Y.map((y) => s + y)]) {
    const [k, t, son] = await al(u); if (k !== 200 || gor.has(son)) continue; gor.add(son); const x = duz(t); if (x.length < 300) continue;
    const c = [...new Set(x.split(/(?<=[.;])\s/).filter((z) => /resell|resale|re-sell|redistribut|sublicen|competing|competitive|third part(y|ies) access|white.?label|proxy the/i.test(z)))].slice(0, 7).map((z) => z.slice(0, 260));
    console.log("####", u, x.length, /terms/i.test(x.slice(0, 3000)) ? "ŞART" : "", JSON.stringify(c));
  }
  console.log("####", s, d, "bağ", bag.length, "sayfa", gor.size);
}

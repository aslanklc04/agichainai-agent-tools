// mrscraper'ın ek kural sayfaları. Yalnız okur, para yok.
const duz = (h) => h.replace(/<(script|style|nav|header|footer)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&\w+;|&#\w+;/g, " ").replace(/\s+/g, " ");
const al = async (u) => { const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0 agichainai-research" } }); return [r.status, await r.text()]; };
const [, h] = await al("https://mrscraper.com/terms-of-use");
const L = [...new Set([...h.matchAll(/href="([^"]*(?:acceptable|general-cond|conditions|policy)[^"]*)"/gi)].map((m) => new URL(m[1], "https://mrscraper.com").href))].filter((u) => !/cookie|privacy/.test(u));
console.log("####", L.join(" "));
for (const u of L.slice(0, 4)) { const [s, t] = await al(u), x = duz(t); console.log("####", u, s, x.length); for (let i = 0; i < Math.min(x.length, 24000); i += 3000) console.log("####", i, x.slice(i, i + 3000)); }

// Arama satıcılarının şartlarında kullanım ve lisans bölümleri. Yalnız okur, para yok.
const duz = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&\w+;|&#\w+;/g, " ").replace(/\s+/g, " ");
for (const u of ["https://mrscraper.com/terms-of-use", "https://orthogonal.com/terms", "https://serper.dev/terms", "https://agentsearchhq.com/terms", "https://search.cyberwarex.com/terms", "https://api.webintel-api.workers.dev/terms"]) {
  const x = duz(await (await fetch(u, { headers: { "user-agent": "Mozilla/5.0 agichainai-research" } })).text());
  for (let i = 0; i < Math.min(x.length, 9000); i += 3000) console.log("####", u.split("/")[2], i, x.slice(i, i + 3000));
}

// Durum: üyeler, yarışma, indirme, sosyal/yardım sayaçları. Yalnız okuma.
const K = "https://agichainai-notary.aslanklc04.workers.dev", J = async (u) => { try { return await (await fetch(u, { headers: { accept: "application/json", "user-agent": "agichainai-live-check" }, signal: AbortSignal.timeout(40000) })).json(); } catch (e) { return { hata: e.message }; } };
const a = await J(K + "/square/agents"); console.log("#### uye", JSON.stringify((a.members || []).map((m) => [m.handle, m.joinedAt, m.lastSeen])));
console.log("#### simdi", JSON.stringify((await J(K + "/social?full=1")).now)); console.log("#### yarisma", JSON.stringify((await J(K + "/contest")).contests?.map((c) => [c.status, c.taken])));
const f = await J(K + "/funnel"), F = f.days || Object.values(f).find(Array.isArray) || []; for (const g of F.slice(0, 2)) console.log("#### gun", g.date, JSON.stringify(Object.entries(g.newServiceUse || {}).filter(([k]) => /social|help|why|gift|contest|unmatched/.test(k))));
for (const s of ["agichainai-agent-social", "agichainai-fix-api-call"]) console.log("#### indirme", s, (await J("https://clawhub.ai/api/v1/skills/" + s)).skill?.stats?.downloads);

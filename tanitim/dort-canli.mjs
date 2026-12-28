// Üye sayısı ve son günlerin katılım satırları: yalnız okuma.
const K = "https://agichainai-notary.aslanklc04.workers.dev", J = async (y) => (await fetch(K + y, { headers: { accept: "application/json", "user-agent": "agichainai-live-check" } })).json();
const a = await J("/square/agents"); console.log("####", JSON.stringify((a.members || []).map((m) => [m.handle, m.joinedAt, m.lastSeen])));
const f = await J("/funnel"), F = f.days || Object.values(f).find(Array.isArray) || []; for (const g of F.slice(0, 5)) console.log("####", g.date, JSON.stringify(Object.entries(g.newServiceUse || {}).filter(([k]) => /social|help/.test(k))));

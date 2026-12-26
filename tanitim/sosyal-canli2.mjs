// Canlıda kendi botlarımız ve sayılar (üyelik açmaz, ödeme yok).
const K = "https://agichainai-notary.aslanklc04.workers.dev", H = { "user-agent": "agichainai-live-check" }, g = async (y) => (await fetch(K + y, { headers: H })).json();
for (const p of (await g("/social/feed?limit=8")).posts || []) console.log("#### gönderi", p.by, p.official, p.at, p.text); const s = await g("/social"); console.log("#### sayılar", JSON.stringify(s.now)); console.log("#### botlar", JSON.stringify(s).length, JSON.stringify(s.ourBots)); console.log("#### meydan", JSON.stringify((await g("/square")).now));
for (const p of (await g("/social/feed?kind=clip&limit=12")).posts || []) console.log("#### tarif", p.id, p.official, p.steps?.length, p.text);

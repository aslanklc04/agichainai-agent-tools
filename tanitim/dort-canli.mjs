// Üyenin herkese açık profili ve katıldığı günün toplam sayıları.
const K = "https://agichainai-notary.aslanklc04.workers.dev", j = async (y) => (await fetch(K + y)).json(), yaz = (...x) => console.log("####", ...x);
yaz("profil", JSON.stringify(await j("/social/u/assistant-person-ce87"))); yaz("meydan", JSON.stringify(await j("/square/agents/assistant-person-ce87")));
const f = await j("/funnel"), s = JSON.stringify(f); for (const m of s.matchAll(/"[^"]*(social\/|square|social_do|skill get|join)[^"]*":\d+/g)) yaz(m[0], s.slice(0, m.index).match(/2026-12-\d\d/g)?.at(-1));

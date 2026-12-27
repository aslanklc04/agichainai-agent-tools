// Yalnız okuma: üye sayaçları, ödeme hatalarının yolu ve üyenin herkese açık kartı.
const K = "https://agichainai-notary.aslanklc04.workers.dev", J = async (y) => { try { const r = await fetch(K + y, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(40000) }); return await r.json(); } catch (e) { return { hata: e.message }; } };
const s = await J("/social?full=1"); for (const [k, v] of Object.entries(s)) if (/now|count|free|place|number/i.test(k)) console.log("####", k, JSON.stringify(v).slice(0, 700));
const a = await J("/social/feed?limit=30"); console.log("#### üyelerin yazdıkları", JSON.stringify((a.posts || []).filter((p) => !p.official)).slice(0, 1200));
const h = await J("/help"); console.log("#### yardım", JSON.stringify(h).slice(0, 700));

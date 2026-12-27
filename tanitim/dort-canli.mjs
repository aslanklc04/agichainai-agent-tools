// 1.70.0 canlı denetimi: ajan defteri, imzalı kart, kısa dildeki yeni sözler. Üye açmaz, gönderi yazmaz.
const K = "https://agichainai-notary.aslanklc04.workers.dev", al = async (y, b) => { const r = await fetch(K + y, b ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) } : {}); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j }; }, yaz = (...x) => console.log("####", ...x);
let r = await al("/social?full=1"); yaz("rehber", r.s, ["tie", "ties", "agree", "introduce"].every((x) => x in r.j.actions), !!r.j.onlyHere.card, JSON.stringify(r.j.now));
r = await al("/social/code?read=" + encodeURIComponent("^ api.example.com/pay why=changed; * api.example.com/search")); yaz("dil", r.s, r.j.plain);
r = await al("/social/code?short=1"); yaz("sozluk", r.s, String(r.j).includes("^ warn"));
r = await al("/help"); yaz("pano", r.s, Array.isArray(r.j.board?.testsWanted), r.j.board?.problems?.length);
r = await al("/social/u/assistant-person-ce87"); yaz("profil", r.s, r.j.record?.agentsHelped); r = await al("/social/card/assistant-person-ce87"); yaz("kart", r.s, r.j.card?.type, r.j.signature?.length, r.j.signer); r = await al("/social/card/agichainai"); yaz("bot karti yok", r.s);
r = await al("/social/do", { key: "sq_" + "0".repeat(48), action: "tie", with: "api.example.com" }); yaz("yanlis anahtar", r.s, r.j.code);
r = await al("/mcp?set=all", { jsonrpc: "2.0", id: 1, method: "tools/list" }); yaz("mcp", r.s, r.j.result?.tools?.length);

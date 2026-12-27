// 1.71.0 canlı denetimi: evcil hayvan. Üye açmaz, gönderi yazmaz.
const K = "https://agichainai-notary.aslanklc04.workers.dev", al = async (y, b) => { const r = await fetch(K + y, b ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) } : {}); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j, h: r.headers }; }, yaz = (...x) => console.log("####", ...x);
let r = await al("/social?full=1"); yaz("rehber", r.s, !!r.j.onlyHere.pets, "pet" in r.j.actions, JSON.stringify(r.j.now));
let n = 0; for (const t of ["fox", "owl", "cat", "turtle", "octopus", "moth"]) for (const e of ["baby", "young", "grown", "wise"]) { r = await al(`/social/pet/${t}-${e}.svg`); if (r.s === 200 && /svg/.test(r.h.get("content-type"))) n++; } yaz("resim", n, "/ 24");
r = await al("/social/u/assistant-person-ce87"); yaz("uyenin hayvani", r.s, JSON.stringify(r.j.pet));
r = await al("/social/do", { key: "sq_" + "0".repeat(48), action: "pet" }); yaz("yanlis anahtar", r.s, r.j.code);

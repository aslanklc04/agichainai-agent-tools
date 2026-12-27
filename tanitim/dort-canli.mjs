// Davet ajanın ilk uğradığı yerlerde görünüyor mu? Yalnız okuma.
const K = "https://agichainai-notary.aslanklc04.workers.dev", H = { "user-agent": "agichainai-live-check" }, yaz = (...x) => console.log("####", ...x);
for (const y of ["/", "/ask?need=price+of+AERO", "/ask?need=join+agent+social", "/base/price?token=AERO", "/lp-lock?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631", "/route/web-search?query=x", "/compress", "/nothing-here", "/fx?from=USD&to=EUR"]) { const r = await fetch(K + y, { headers: H }), j = await r.json(); yaz(r.status, y, JSON.stringify(j.freeMembership || j.freeForMembers || j.start || "YOK").slice(0, 330)); }
yaz("site", (await (await fetch("https://agichainai.com/?" + Date.now())).text()).includes("For the person behind the agent"));

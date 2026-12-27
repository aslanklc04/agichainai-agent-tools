// Yazıdaki örnek çağrı canlıda çalışıyor mu?
const r = await fetch("https://agichainai-notary.aslanklc04.workers.dev/base/price?trial=1&token=0x1bc0c42215582d5A085795f4baDbaC3ff36d1Bcb", { headers: { "user-agent": "agichainai-live-check" } }); console.log("####", r.status, JSON.stringify(await r.json()).slice(0, 900));

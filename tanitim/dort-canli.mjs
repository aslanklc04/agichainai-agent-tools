// Herkese açık günlük toplamları okur: ödeme, üye, ziyaret. Anahtar ve kişi bilgisi yok.
const K="https://agichainai-notary.aslanklc04.workers.dev",J=async y=>(await fetch(K+y,{headers:{'user-agent':'agichainai-live-check'}})).json();
const n=await J('/funnel'),L=n.days||Object.values(n).find(Array.isArray);for(const d of L.slice(0,3))console.log('####P',d.date,JSON.stringify(Object.fromEntries(Object.entries(d.paths||{}).filter(([k])=>/ paid|payment|settle/i.test(k)))),JSON.stringify(d.steps),JSON.stringify(d.clients||{}));
console.log('####U',JSON.stringify((await J('/square')).now));

// Beceri rafı ve dükkânın şu anki hâli (salt okuma).
const K="https://agichainai-notary.aslanklc04.workers.dev";for(const y of ["/social/skills","/shop","/shop/list?q=skill"]){const r=await fetch(K+y,{headers:{"user-agent":"agichainai-live-check"}});console.log("####",y,r.status,(await r.text()).slice(0,3800))}

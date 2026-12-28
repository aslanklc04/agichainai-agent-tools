const K="https://agichainai-notary.aslanklc04.workers.dev",UA={"user-agent":"agichainai-live-check","content-type":"application/json"};
for(const y of ["/sealed-key","/trader-pass/plans"]){const r=await fetch(K+y,{headers:UA});console.log("####",y,r.status,(await r.text()).slice(0,2600))}

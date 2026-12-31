const y=(...a)=>console.log("####",...a.map(x=>typeof x==="string"?x:JSON.stringify(x))),K="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"};
for(const u of["/tasks","/tasks/open","/agi","/agi/liquidity"]){try{const r=await fetch(K+u,{headers:h});y(u,r.status,(await r.text()).slice(0,1300).replace(/\s+/g," "))}catch(e){y(u,String(e))}}

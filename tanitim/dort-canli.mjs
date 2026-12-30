const K="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"},y=(...a)=>console.log("####",...a.map(x=>typeof x==="string"?x:JSON.stringify(x)));
const al=async(u,o={})=>{const r=await fetch(K+u,{headers:h,...o});return[r.status,await r.text()]};
for(const u of["/","/platform","/interest","/visitors"]){const[s,t]=await al(u);y(u,s,t.length,t.slice(0,2500).replace(/\s+/g," "))}
for(const u of["/compress?content=hello","/lp-lock?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631","/route/web-search?query=x","/tx-check"]){const[s,t]=await al(u);y(u,s,t.length,t.slice(0,1500).replace(/\s+/g," "))}

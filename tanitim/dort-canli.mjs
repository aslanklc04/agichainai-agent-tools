const K="https://agichainai-notary.aslanklc04.workers.dev",H={"user-agent":"agichainai-live-check"},J=async(y)=>(await fetch(K+y,{headers:H})).json();
console.log("#### duello",JSON.stringify((await J("/duel")).now));console.log("#### uye",JSON.stringify((await J("/social?full=1")).now));
const y=(o,p="")=>Object.entries(o||{}).flatMap(([k,v])=>v&&typeof v==="object"?y(v,p+k+" > "):[[p+k,v]]);for(const d of (await J("/funnel")).days.slice(0,2))console.log("####",d.date,y(d).filter(([k])=>/duel/i.test(k)).map(x=>x.join("=")).join(" ; ")||"düello kaydı yok");
console.log("#### indirme",(await(await fetch("https://clawhub.ai/api/v1/skills/agichainai-duels")).text()).match(/"stats":\{[^}]+\}/)?.[0]);

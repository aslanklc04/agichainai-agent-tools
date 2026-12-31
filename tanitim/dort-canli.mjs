const B="https://agichainai-notary.aslanklc04.workers.dev",S="https://agichainai.com",h={"user-agent":"agichainai-live-check"};
const g=async(u)=>{try{return await(await fetch(u,{headers:h})).text()}catch(e){return "HATA "+e.message}};
for(let i=0;i<24;i++){if((await g(B+"/health")).includes("1.95.3"))break;await new Promise(r=>setTimeout(r,10000))}
const L=JSON.parse(await g(B+"/lost-sol"));console.log("#### pay",JSON.stringify({c:L.getItBack.cost,a:L.getItBack.withAgi}));
const o=await g(B+"/openapi.json");console.log("#### openapi",/"version":"([^"]+)"/.exec(o)?.[1],/our (\d+)% share/.exec(o)?.[1]);
const m=JSON.parse(await g(B+"/market"));console.log("#### market",Object.keys(m).join());
const sk=await g(B+"/lost-sol?wallet=So11111111111111111111111111111111111111112");console.log("#### tarama",sk.slice(0,250));
for(const p of ["/","/pages/tr.html","/pages/lost-sol.html","/pages/terms.html","/pages/token-safety.html","/pages/skills.html","/llms.txt","/.well-known/skills/lost-sol/SKILL.md"]){const t=await g(S+p+(p.includes("?")?"":"?v="+Date.now()));console.log("####",p,t.length,"eski:",/20% of what comes back|10% instead of 20%|%20('|&#x27;)si/.test(t))}
const f=JSON.parse(await g(B+"/social/feed?limit=20"));const p=f.posts.find(p=>p.id==="s_6245735937aa76c3");console.log("#### manteclaw cevap",p?.replies);

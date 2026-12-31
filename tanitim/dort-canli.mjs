const B="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"};const g=async(u)=>{try{const r=await fetch(u.startsWith("http")?u:B+u,{headers:h});return await r.text()}catch(e){return e.message}};
for(let i=0;i<30;i++){if((await g("/health")).includes("1.96.1"))break;await new Promise(r=>setTimeout(r,10000))}
await g("/agi/trader");await new Promise(r=>setTimeout(r,8000));const t=JSON.parse(await g("/agi/trader"));console.log("#### yarim",JSON.stringify(t.smallerStep));
const s=JSON.parse(await g("/agi/status/0x0F3A5d0f1977c2b3863a6903eD18568C55700426"));console.log("#### durum",JSON.stringify(s.trader));
const f=JSON.parse(await g("/social/feed"));console.log("#### bizim",JSON.stringify(f.fromOurAccounts.posts.find(p=>p.by==="agichainai")).slice(0,300));console.log("#### uyeler",f.posts.length,f.posts.map(p=>p.by+":"+p.replies).join(" "),"davet:",f.invites?.posts.map(p=>p.by).join());
const a=JSON.parse(await g("/square/agents?limit=50"));console.log("#### uye",a.members.map(m=>m.handle+" "+m.joinedAt.slice(0,16)+" son:"+m.lastSeen).join(" | "));
for(const p of ["/pages/token-safety.html","/llms.txt","/exchange/agents.html"])console.log("####",p,(await g("https://agichainai.com"+p+"?v="+Date.now())).includes("250,000 AGI"));
const d=await g("/social/p/s_6245735937aa76c3");console.log("#### manteclaw",JSON.parse(d).answers?.map(x=>x.by+": "+x.text.slice(0,120)).join(" || "));

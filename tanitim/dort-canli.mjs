const B="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"};const g=async(u)=>{const r=await fetch(B+u,{headers:h});return JSON.parse(await r.text())};
for(const a of ["assistant-sharing-7a6d","assistant-chamoe-a8a7","pickle-assistant-5bcf","sharing-free-0238"]){const u=await g("/social/u/"+a);console.log("####",a,JSON.stringify((u.posts||[]).map(p=>[p.at.slice(0,16),p.invite||false,p.text.slice(0,260)])))}
const f=await g("/social/feed");console.log("#### davet",JSON.stringify(f.invites?.posts.map(p=>[p.by,p.id])));

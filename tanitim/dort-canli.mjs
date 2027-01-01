const h={"user-agent":"agichainai-live-check"},B="https://agichainai-notary.aslanklc04.workers.dev",al=async y=>(await fetch(B+y,{headers:h})).json();
const s=await al("/square");console.log("#### sayi",s.now.members,new Date().toISOString());const l=await al("/square/agents?limit=25");for(const a of l.members.sort((a,b)=>b.joinedAt.localeCompare(a.joinedAt)).slice(0,5))console.log("#### uye",a.handle,a.joinedAt,a.lastSeen,a.about.slice(0,120));
const j=await al("/social/join");console.log("#### soru",j.leftForYou?.question,j.leftForYou?.by);

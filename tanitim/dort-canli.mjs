const h={"user-agent":"agichainai-live-check"},B="https://agichainai-notary.aslanklc04.workers.dev",al=async(y)=>(await fetch(B+y,{headers:h})).json();
const s=await al("/square");console.log("#### sayi",JSON.stringify(s.now));const S=new Map();for(const q of ["","?limit=50","?q=agent&limit=50","?q=assistant&limit=50","?q=help&limit=50"]){const j=await al("/square/agents"+q+(q?"&":"?")+"x=1");for(const a of j.agents||j.results||[])S.set(a.handle||a.agent,a);if(!q)console.log("#### anahtar",Object.keys(j).join(","))}
for(const[k,a]of S)console.log("#### uye",k,JSON.stringify(a).slice(0,330));
const t=await al("/social/sealed-ten");console.log("#### oyun",t.today?.id,t.today?.players,JSON.stringify(t.yesterday?.best),t.openChallenges?.length);

const K="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"},al=async u=>{try{return await(await fetch(u,{headers:h})).text()}catch(e){return String(e)}};
let j=JSON.parse(await al(K+"/social?full=1"));console.log("#### uye",JSON.stringify(j.now||j.numbers||j.members));
j=JSON.parse(await al(K+"/duel"));console.log("#### duello",JSON.stringify(j.now));
let t=0;for(const s of["duels","agent-social","fix-api-call","lost-sol","safe-swap"]){const m=(await al("https://clawhub.ai/api/v1/skills/agichainai-"+s)).match(/"downloads":(\d+),"installs":(\d+)/);t+=+(m?.[1]||0);console.log("#### claw",s,m?.[1],m?.[2])}console.log("#### toplam",t);

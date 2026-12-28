// AGI Trader canlı bakış (imza yok, para yok).
const K="https://agichainai-notary.aslanklc04.workers.dev",UA={"user-agent":"agichainai-live-check","content-type":"application/json"},W="0x000000000000000000000000000000000000bEEF";
const y=async(p,b,n=900)=>{const r=await fetch(K+p,{headers:UA,...(b?{method:"POST",body:JSON.stringify(b)}:{})}),t=await r.text();console.log("####",p,b?.payWith||"",r.status,t.replace(/0x[0-9a-f]{200,}/g,"0x…").slice(0,n));};
await y("/agi/trader",null,2600);for(const payWith of ["ETH","USDC"])await y("/agi/join",{from:W,payWith,for:"trader"},700);await new Promise(r=>setTimeout(r,8000));
const g=await(await fetch(K+"/agi/trader",{headers:UA})).json();console.log("#### maliyet",JSON.stringify(g.costToday));
await y("/agi/status/"+W,null,500);const s=await(await fetch(K+"/swap",{method:"POST",headers:UA,body:JSON.stringify({sell:"USDC",buy:"ETH",amount:"50",wallet:W})})).json();console.log("#### takas",JSON.stringify({d:s.decision,fee:s.fee,lowerCost:s.lowerCost,get:s.youGetAbout}));
await y("/lost-sol?wallet=JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4",null,250);

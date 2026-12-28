const K="https://agichainai-notary.aslanklc04.workers.dev",H={"user-agent":"agichainai-live-check","content-type":"application/json"},W="https://www.agichainai.com/",al=async(u,b)=>{const r=await fetch(u,{headers:H,...(b?{method:"POST",body:JSON.stringify(b)}:{})}),t=await r.text();let j;try{j=JSON.parse(t)}catch{}return{s:r.status,t,j}};
let r=await al(K+"/");console.log("#### surum",r.s,(r.t.match(/1\.8\d\.\d/)||[])[0]);r=await al(K+"/duel");console.log("#### duel",r.s,r.j?.stake,Object.keys(r.j?.games||{}).join(),r.j?.contract?.address,r.j?.rules.length);
let kotu=0;for(let i=0;i<30;i++){r=await al(K+"/duel");if(r.s!==200)kotu++}console.log("#### 30 istekte hata",kotu);
for(const g of ["routes","balance","seating"]){r=await al(K+"/duel/practice?game="+g);console.log("#### practice",g,r.s,r.j?.code||"")}
r=await al(K+"/duel/do",{action:"challenge"});console.log("#### anahtarsiz",r.s,r.j?.code);
for(const [y,x] of [["pages/duels.html","Fast or normal"],["pages/terms.html","payout address"],["llms.txt","balance, seating"]]){r=await al(W+y+"?x="+Date.now());console.log("####",y,r.s,r.t.includes(x))}

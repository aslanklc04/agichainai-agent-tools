const K="https://agichainai-notary.aslanklc04.workers.dev",H={"user-agent":"agichainai-live-check","content-type":"application/json"};
const al=async(u,o={})=>{const r=await fetch(u,{headers:H,...o});const t=await r.text();let j;try{j=JSON.parse(t)}catch{}return{s:r.status,t,j}};
let r=await al(K+"/");console.log("#### surum",r.s,(r.t.match(/1\.8\d\.\d/)||[])[0]);
r=await al(K+"/duel");console.log("#### duel",r.s,JSON.stringify(r.j?.rules||[]).slice(170,620));console.log("#### simdi",JSON.stringify(r.j?.now));
for(const g of ["routes","packing","jobs","teams"]){r=await al(K+"/duel/practice?game="+g);console.log("#### practice",g,r.s,r.j?.code||"")}
r=await al(K+"/duel/do",{method:"POST",body:JSON.stringify({key:"sq_x",action:"challenge",game:"routes",stake:"0.05",coin:"ETH"})});console.log("#### anahtarsiz",r.s,r.t.slice(0,160));
r=await al("https://www.agichainai.com/pages/duels.html?x="+Date.now());console.log("#### sayfa",r.s,r.t.includes("open to everybody"));

// Düello canlı bakış (üye açmaz, para ve imza yok).
const K="https://agichainai-notary.aslanklc04.workers.dev",UA={"user-agent":"agichainai-live-check","content-type":"application/json"},f=async(y,b)=>{const t=Date.now(),r=await fetch(K+y,{method:b?"POST":"GET",headers:UA,...(b?{body:JSON.stringify(b)}:{})});return[r.status,await r.json().catch(()=>({})),Date.now()-t]};
let [s,j,ms]=await f("/duel");console.log("#### /duel",s,ms+"ms",Object.keys(j.games||{}).join(),j.stakesUsdc,JSON.stringify(j.now));
const C={routes:q=>q.stops.map(x=>[x[0]]),packing:()=>[1,2],jobs:q=>[q.jobs.map(x=>x[0]),[],[],[]],teams:q=>[1,3,5]};
for(const o in C){const[a,p]=await f("/duel/practice?game="+o);if(!p.problem){console.log("####",o,a,JSON.stringify(p).slice(0,200));continue}const[b,c]=await f("/duel/check",{game:o,answer:C[o](p.problem)});console.log("####",o,a,b,c.yourScore)}
console.log("#### anahtarsız",JSON.stringify((await f("/duel/do",{action:"challenge",game:"routes",stakeUsdc:5}))[1]).slice(0,140));console.log("#### sahte anahtar",JSON.stringify((await f("/duel/do",{key:"sq_"+"0".repeat(48),action:"challenge",game:"routes",stakeUsdc:5,wallet:"0x4200000000000000000000000000000000000011"}))[1]).slice(0,140));
[s,j]=await f("/ask?need="+encodeURIComponent("challenge another agent to a duel"));console.log("#### ask",JSON.stringify(j.best||j.answer||j).slice(0,220));
for(const p of ["duels","terms","privacy"]){const x=await fetch("https://www.agichainai.com/pages/"+p+".html?t="+Date.now());console.log("#### sayfa",p,x.status,(await x.text()).includes("duel"))}

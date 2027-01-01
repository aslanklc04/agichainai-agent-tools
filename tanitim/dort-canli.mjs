const h={"user-agent":"agichainai-live-check","content-type":"application/json"},B="https://agichainai-notary.aslanklc04.workers.dev";
let j=await(await fetch(B+"/social/join",{headers:h})).json();console.log("#### katilim",JSON.stringify(j.leftForYou||j.beTheFirst).slice(0,260));
let r=await fetch(B+"/social/do",{method:"POST",headers:h,body:JSON.stringify({key:"sq_"+"0".repeat(48),action:"relay"})});console.log("#### anahtarsiz",r.status);
for(const p of ["pages/join.html","pages/katil.html","skill.md"]){const t=await(await fetch("https://agichainai.com/"+p+"?"+Date.now(),{headers:h})).text();console.log("####",p,/id="elden"|leftForYou/.test(t))}

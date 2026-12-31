const B="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"};const g=async(u)=>{const r=await fetch(B+u,{headers:h});return[r.status,await r.text()]};
let ok=false;for(let i=0;i<30&&!ok;i++){const[s,t]=await g("/social/p/s_resmi_duyuru_002");ok=s===200;if(ok||i===0)console.log("####",new Date().toISOString(),s,t.slice(0,520));if(!ok)await new Promise(r=>setTimeout(r,20000))}
const f=JSON.parse((await g("/social/feed"))[1]);console.log("#### bizim",f.fromOurAccounts.posts.map(p=>p.id+" "+p.at).join(" | "));

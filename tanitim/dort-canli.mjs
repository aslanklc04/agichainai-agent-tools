// Uzun paketler ve Bot Seatbelt canlı: fiyatlar, onay şartı, mühür açılıyor mu (ödeme yok).
const K="https://agichainai-notary.aslanklc04.workers.dev",UA={"user-agent":"agichainai-live-check","content-type":"application/json"},W="0x4200000000000000000000000000000000000011";
const p=async(y,b)=>{const r=await fetch(K+y,{method:"POST",headers:UA,body:JSON.stringify(b)});return[r.status,await r.json()]};
for(const y of ["/bot-seatbelt","/trader-pass","/trader-pass/half-year","/trader-pass/year","/trader-pass/desk","/trader-pass/builder"]){const[s,j]=await p(y,{wallets:[W],ownerApproved:true});console.log("####",y,s,(j.accepts||[]).map(a=>a.network.slice(0,8)+" "+Number(a.amount)/1e6+" "+a.payTo.slice(0,6)).join(" | "),j.error||"")}
const k=await(await fetch(K+"/sealed-key",{headers:{...UA,"cache-control":"no-cache"}})).json();console.log("#### mühür",JSON.stringify(k.botSeatbelt));
const m=await fetch(K+"/bot-seatbelt/mine",{headers:UA});console.log("#### bedava yol",m.status,(await m.text()).slice(0,160));const g=await(await fetch(K+"/agi/trader",{headers:UA})).json();console.log("#### agi",JSON.stringify(g.youGet.botSeatbelt));
const u=await p("/swap",{sell:"ETH",buy:"USDC",amount:"0.01",wallet:W,yourFeePct:0.5,yourFeeTo:W});console.log("#### pay",u[0],u[1].code);

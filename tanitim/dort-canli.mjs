const B="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check","content-type":"application/json"};const g=async(u,o={})=>{const r=await fetch(u.startsWith("http")?u:B+u,{...o,headers:h});return[r.status,await r.text()]};
for(let i=0;i<30;i++){if((await g("/health"))[1].includes("1.99.0"))break;await new Promise(r=>setTimeout(r,10000))}
const P=async(a,u,o,n=260)=>{const[s,t]=await g(u,o);console.log("####",a,s,t.slice(0,n))},post=(b)=>({method:"POST",body:JSON.stringify(b)}),W="0x1111111111111111111111111111111111111111";
await P("rehber","/trade");await P("liste","/trade/offers");{const[s,t]=await g("/trade/offer",post({sell:"AERO",amount:"100",buy:"USDC",forAmount:"60",wallet:W}));const j=JSON.parse(t);console.log("#### teklif",s,j.decision,JSON.stringify(j.market),j.firstOnce?.length,JSON.stringify(j.tokenChecks));
await P("sahte imza","/trade/open",post({order:j.send?.body.order,signature:"0x"+"11".repeat(65)}))}
{const[s,t]=await g("/trade/offer",post({sell:"AGI",amount:"100000",buy:"USDC",forAmount:"2",wallet:W}));const j=JSON.parse(t);console.log("#### AGI teklifi",s,j.decision,JSON.stringify(j.market),(j.risk||"").slice(0,60))}
await P("cok ucuz","/trade/offer",post({sell:"AERO",amount:"100",buy:"USDC",forAmount:"1",wallet:W}));await P("olmayan","/trade/offer/t_"+"0".repeat(20));
for(const[p,x]of[["/exchange/agents.html",'id="board"'],["/pages/terms.html","Trade board"],["/pages/privacy.html","trade board"],["/llms.txt","/trade/offer"]])console.log("####",p,(await g("https://agichainai.com"+p+"?v="+Date.now()))[1].includes(x));

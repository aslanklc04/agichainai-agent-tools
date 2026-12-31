const B="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check","content-type":"application/json"};const g=async(u,o={})=>{try{const r=await fetch(u.startsWith("http")?u:B+u,{headers:h,...o});return[r.status,await r.text()]}catch(e){return[0,e.message]}};
const P=async(ad,u,n=1500,o)=>{const[s,t]=await g(u,o);console.log("####",ad,s,t.slice(0,n))};
await P("ziyaret","/visitors",2500);await P("ilgi","/interest",2500);await P("agi","/agi/trader",1800);await P("swap","/swap",2600);
await P("sosyal","/social",1800);
{const[s,t]=await g("/social/feed?limit=40");const f=JSON.parse(t).posts;for(const p of f)console.log("#### gonderi",p.by,p.kind,p.likes,p.replies,p.at.slice(0,16),p.text.slice(0,90))}
await P("gecko","https://api.geckoterminal.com/api/v2/networks/base/tokens/0x77c444d787400be0DCE69626ef1234ce7E0CEE80/pools",2200);
await P("takasUSDC","/swap",1800,{method:"POST",body:JSON.stringify({sell:"USDC",buy:"AERO",amount:"50",wallet:"0x1111111111111111111111111111111111111111"})});
await P("takasAGI","/swap",1500,{method:"POST",body:JSON.stringify({sell:"USDC",buy:"AGI",amount:"5",wallet:"0x1111111111111111111111111111111111111111"})});

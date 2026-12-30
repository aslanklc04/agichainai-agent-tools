const K="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check","content-type":"application/json"},y=(...a)=>console.log("####",...a.map(x=>typeof x==="string"?x:JSON.stringify(x)));
const al=async(u,g)=>{const r=await fetch(K+u,{method:g?"POST":"GET",headers:h,body:g&&JSON.stringify(g)});return[r.status,await r.json()]};
const g={content:"<h1>Pricing</h1>"+"<p>filler text here</p>".repeat(900)+"<h2>Pro</h2><p>Pro costs 20 USD a month</p>",focus:"price of Pro"};
for(let i=0;i<2;i++){let[s,j]=await al("/compress?trial=1",g);y("deneme",s,JSON.stringify(j).slice(0,700))}
let[s,j]=await al("/lp-lock?token=0x940181a94A35A4569E4529A3CDfB74e38FD98631&trial=1");y("lp",s,JSON.stringify(j).slice(0,300));

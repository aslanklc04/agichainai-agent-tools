const K="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check","content-type":"application/json"},y=(...a)=>console.log("####",...a.map(x=>typeof x==="string"?x:JSON.stringify(x)));
const al=async(u,g)=>{const r=await fetch(K+u,{method:g?"POST":"GET",headers:h,body:g&&JSON.stringify(g)});return[r.status,await r.json()]};
let[s,j]=await al("/");y("kök",s,j.name,j.version,j.description.slice(0,120));
const g={content:"<h1>Pricing</h1>"+"<p>filler text here</p>".repeat(900)+"<h2>Pro</h2><p>Pro costs 20 USD a month</p>",focus:"price of Pro"};
[s,j]=await al("/compress",g);y("fiyat",s,Object.keys(j)[0],j.tryFreeFirst);
[s,j]=await al("/compress?trial=1",g);y("deneme",s,j.tokens,j.trial,JSON.stringify(j.content||"").slice(0,200));
for(const u of["","pages/tr.html","assets/versus-tr.jpg","pages/versus-tr.html"]){const r=await fetch("https://agichainai.com/"+u);const t=await r.text();y("site",u,r.status,/Three things|üç şey|location.hash/.test(t))}

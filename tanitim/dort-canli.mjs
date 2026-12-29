// Site haritasındaki sayfaları denetler ve IndexNow ile arama motorlarına bildirir (kendi sayfalarımız).
const S="https://agichainai.com/",K="6c86f47fc34c2811b3d1c5b70a0fe077",h={"user-agent":"agichainai-live-check"},al=async u=>{const r=await fetch(u,{headers:h});return{s:r.status,t:await r.text()}};
for(let i=0;i<25;i++){if((await al(S+"exchange/lp-lock.html?t="+Date.now())).t.includes('id="sorular"'))break;await new Promise(z=>setTimeout(z,8000))}
const L=[...(await al(S+"sitemap.xml?t="+Date.now())).t.matchAll(/<loc>([^<]*)/g)].map(x=>x[1]);let k=0;
for(const u of L){const r=await al(u+"?t="+Date.now()),c=(r.t.match(/rel="canonical" href="([^"]*)/)||[])[1];if(r.s!==200||(c&&c!==u)||r.t.includes("https://www.agichainai.com")){k++;console.log("#### KÖTÜ",u,r.s,c)}}
console.log("#### sayfa",L.length,"sorunlu",k,"anahtar",(await al(S+K+".txt")).t.trim()===K);
if(!k){const r=await fetch("https://api.indexnow.org/indexnow",{method:"POST",headers:{"content-type":"application/json; charset=utf-8"},body:JSON.stringify({host:"agichainai.com",key:K,keyLocation:S+K+".txt",urlList:L})});console.log("#### IndexNow",r.status,(await r.text()).slice(0,200))}

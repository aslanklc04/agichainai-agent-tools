// Yeni sayfaları arama motorlarına bildirir (IndexNow: Bing, Yandex ve diğerleri).
const key="6c86f47fc34c2811b3d1c5b70a0fe077",host="www.agichainai.com",u=["/","/pages/skills.html","/pages/trading-bot-checks.html","/pages/lost-sol.html","/llms.txt"].map(x=>"https://"+host+x);
for(const x of [...u,"https://"+host+"/"+key+".txt"]){const r=await fetch(x,{method:"GET"});console.log("####",x.slice(26),r.status)}
const r=await fetch("https://api.indexnow.org/indexnow",{method:"POST",headers:{"content-type":"application/json; charset=utf-8"},body:JSON.stringify({host,key,keyLocation:"https://"+host+"/"+key+".txt",urlList:u})});console.log("#### indexnow",r.status,(await r.text()).slice(0,200));

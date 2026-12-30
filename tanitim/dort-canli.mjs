const K="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"},al=async u=>{try{return await(await fetch(K+u,{headers:h})).json()}catch(e){return{e:String(e)}}},y=(...a)=>console.log("####",...a.map(x=>typeof x==="string"?x:JSON.stringify(x)));
const v=await al("/visitors");y("ziyaret",v.days.slice(0,2).map(d=>[d.date,d.visitors,d.byBehaviour]));y("sosyal",(await al("/social")).now);y("ring",(await al("/ring/fighters")).total,(await al("/ring/matches")).total);y("yarışma",(await al("/contest")).contests.map(c=>c.taken));
const s=await al("/storage");y("uyanık",Object.fromEntries(Object.entries(s.heavyAwakeSeconds||{}).map(([k,x])=>[k,Math.round(x.uyanik)])));
const i=await al("/interest");y("ilgi",i.services.slice(0,6).map(x=>[x.service,x.own]));
const fn=await al("/funnel");y("huni",JSON.stringify(fn).slice(0,1500));

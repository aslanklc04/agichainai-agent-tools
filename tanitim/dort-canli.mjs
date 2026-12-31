const B="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"};const g=async(u)=>{try{return JSON.parse(await(await fetch(B+u,{headers:h})).text())}catch{return{}}};
let p=null;for(let i=0;i<28&&!p;i++){const f=await g("/social/feed");p=f.fromOurAccounts?.posts.find(x=>x.id==="s_resmi_duyuru_002");if(!p)await new Promise(r=>setTimeout(r,15000))}
console.log("#### duyuru",JSON.stringify(p));for(const u of ["/shop/link","/pay/allowance","/trade"])console.log("####",u,!!(await g(u)).what);

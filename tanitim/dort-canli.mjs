const g=async(u)=>{const r=await fetch("https://agichainai.com"+u+"?v="+Date.now(),{headers:{"user-agent":"agichainai-live-check"}});return await r.text()};
for(let i=0;i<30;i++){if((await g("/pages/join.html")).includes('id="s-uye"'))break;await new Promise(r=>setTimeout(r,10000))}
for(const[u,x]of[["/pages/join.html",'id="s-uye"'],["/","kb-giris"],["/pages/tr.html","Giriş yap"],["/exchange/","kb-giris"],["/pages/social.html","kb-giris"],["/assets/kabuk.css","kb-giris"],["/assets/site.js","My account"]])console.log("####",u,(await g(u)).includes(x));
console.log("#### giris",await(await fetch("https://agichainai-notary.aslanklc04.workers.dev/auth",{headers:{"user-agent":"agichainai-live-check"}})).text().then(t=>JSON.stringify(JSON.parse(t).open)));

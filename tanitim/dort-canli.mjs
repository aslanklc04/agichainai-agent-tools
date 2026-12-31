const g=async(u)=>(await fetch("https://agichainai.com"+u+"?v="+Date.now(),{headers:{"user-agent":"agichainai-live-check"}})).text();
let a=false;for(let i=0;i<30&&!a;i++){a=(await g("/pages/katil.html")).includes("Zaten üyeyim");if(!a)await new Promise(r=>setTimeout(r,10000))}console.log("#### katil",a);
console.log("#### tr menu",(await g("/pages/tr.html")).includes("katil.html#signin"),"join donus",(await g("/pages/join.html")).includes('id="don"'),"harita",(await g("/sitemap.xml")).includes("katil.html"));

const g=async(u)=>(await fetch("https://agichainai.com"+u+"?v="+Date.now(),{headers:{"user-agent":"agichainai-live-check"}})).text();
let a=false;for(let i=0;i<30&&!a;i++){a=(await g("/exchange/")).includes("Member sign-in");if(!a)await new Promise(r=>setTimeout(r,10000))}console.log("#### borsa",a,"menu",(await g("/assets/kabuk.css")).includes("max-width:1190px"));

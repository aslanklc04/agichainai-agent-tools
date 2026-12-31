const B="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"};const g=async(u)=>(await fetch(B+u,{headers:h})).text();
console.log("#### shop",(await g("/shop")).slice(0,3800));console.log("#### liste",(await g("/shop/list")).slice(0,900));

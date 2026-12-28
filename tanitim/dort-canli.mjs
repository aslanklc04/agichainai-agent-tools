const K="https://agichainai-notary.aslanklc04.workers.dev",UA={"user-agent":"agichainai-live-check","content-type":"application/json"};const A="0x77c444d787400be0DCE69626ef1234ce7E0CEE80";
const y=async(p,b)=>{const r=await fetch(K+p,{headers:UA,...(b?{method:"POST",body:JSON.stringify(b)}:{})});console.log("####",p,r.status,(await r.text()).slice(0,3000))};
await y("/agi");await y("/agi/join");await y("/swap");
for(const u of ["10","100","1000"])await y("/swap/quote",{sell:"USDC",buy:"AGI",amount:u});
const d=await(await fetch("https://api.dexscreener.com/latest/dex/tokens/"+A)).json();console.log("#### dex",JSON.stringify((d.pairs||[]).map(p=>({dex:p.dexId,liq:p.liquidity,price:p.priceUsd,vol:p.volume,tx:p.txns?.h24,fdv:p.fdv}))));

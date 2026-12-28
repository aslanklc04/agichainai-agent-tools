// Takas cevabının tam biçimi (beceri yazımı için; imza yok).
const K="https://agichainai-notary.aslanklc04.workers.dev",UA={"user-agent":"agichainai-live-check","content-type":"application/json"},W="0x4200000000000000000000000000000000000011";
for(const g of [{sell:"USDC",buy:"AERO",amount:"20"},{sell:"ETH",buy:"AERO",amount:"0.01"}]){const j=await(await fetch(K+"/swap",{method:"POST",headers:UA,body:JSON.stringify({...g,wallet:W})})).json();console.log("####",JSON.stringify(j).replace(/0x[0-9a-f]{300,}/g,"0x…uzun").slice(0,3500));}

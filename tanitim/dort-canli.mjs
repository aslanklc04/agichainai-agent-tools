const B="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"};const g=async(u,n)=>{const s=Date.now(),r=await fetch(B+u,{headers:h}),t=await r.text();console.log("####",u.slice(0,70),r.status,Date.now()-s+"ms",t.slice(0,n));return t};
const o=JSON.parse(await g("/openapi.json",20));console.log("#### surum",o.info?.version);
const Q=["0x0000000000000000000000000000000000000000","0x4200000000000000000000000000000000000006","0x833589fcd6edb6e08f4c7c32d4f71b54bda02913","0x1111111111166b7fe7bd91427724b487980afc69"];
const rpc=async(m,p)=>(await(await fetch("https://base-rpc.publicnode.com",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:m,params:p})})).json()).result;
const son=parseInt(await rpc("eth_blockNumber",[]),16),L=await rpc("eth_getLogs",[{address:"0x498581ff718922c3f8e6a244956af099b2652b2b",topics:["0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438"],fromBlock:"0x"+(son-4000).toString(16),toBlock:"0x"+son.toString(16)}]);console.log("#### yeni havuz",L?.length);
const T=[...new Set((L||[]).map(l=>["0x"+l.topics[2].slice(26),"0x"+l.topics[3].slice(26)].find(x=>!Q.includes(x))))].filter(Boolean).slice(-2);
for(const t of T){await g("/lp-lock?trial=1&token="+t,1500);await g("/token-check/lite?token="+t,350)}
await g("/base/price?trial=1&token=0x532f27101965dd16442E59d40670FaF5eBB142E4",200);await g("/lp-lock?token=0x532f27101965dd16442E59d40670FaF5eBB142E4",60);

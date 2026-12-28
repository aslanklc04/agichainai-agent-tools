const K="https://agichainai-notary.aslanklc04.workers.dev",H={"user-agent":"agichainai-live-check","content-type":"application/json",accept:"application/json, text/event-stream"};

let n=0;const mcp=async(name,args)=>{const r=await fetch(K+"/mcp",{method:"POST",headers:H,body:JSON.stringify({jsonrpc:"2.0",id:++n,method:"tools/call",params:{name,arguments:args}})});const t=await r.text();console.log("#### mcp",name,JSON.stringify(args).slice(0,80),r.status,t.replace(/^event.*\ndata: /,"").slice(0,300))};
const L=await(await fetch(K+"/mcp",{method:"POST",headers:H,body:JSON.stringify({jsonrpc:"2.0",id:9,method:"tools/list"})})).text();const tl=JSON.parse(L.replace(/^event.*\ndata: /,"")).result.tools.find(t=>t.name==="fix_api_call");console.log("#### şema",JSON.stringify(tl?.inputSchema).slice(0,700));
await mcp("swap_tokens",{sell:"ETH",buy:"USDC",amount:0.01,wallet:"0x000000000000000000000000000000000a11ce01"});await mcp("swap_tokens",{sell:"USDC",buy:"ETH",amount:"5",wallet:"0x000000000000000000000000000000000a11ce01"});
{const r=await fetch(K+"/swap",{method:"POST",headers:H,body:JSON.stringify({sell:"ETH",buy:"USDC",amount:0.01,wallet:"0x000000000000000000000000000000000a11ce01"})});console.log("#### /swap sayı ile",r.status,(await r.text()).slice(0,160))}
{const r=await fetch(K+"/");console.log("#### surum",(await r.text()).match(/1\.8\d\.\d/)[0])}

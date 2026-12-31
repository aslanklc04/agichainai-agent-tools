const B="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"};const g=async(u)=>{const s=Date.now();try{const r=await fetch(B+u,{headers:h});return [r.status,Date.now()-s,await r.text()]}catch(e){return[0,0,e.message]}};
for(let i=0;i<20;i++){if((await g("/health"))[2].includes("1.95.4"))break;await new Promise(r=>setTimeout(r,10000))}
for(const t of ["0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42","0x6982508145454Ce325dDbE47a25d4ec3d2311933","0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"]){const [s,ms,x]=await g("/token-check/lite?token="+t);console.log("####",s,ms,x.slice(0,480))}
for(const a of ["0x0F3A5d0f1977c2b3863a6903eD18568C55700426","0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"]){const [s,ms,x]=await g("/agent-check/lite?address="+a);console.log("#### cuzdan",s,ms,x.slice(0,1100))}
console.log("#### pass",(await g("/trader-pass"))[2].slice(0,700));

// Yedek takas yolları: sağlayıcının ham cevabı (para yok).
const U="0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",A="0x940181a94A35A4569E4529A3CDfB74e38FD98631",W="0x4200000000000000000000000000000000000011",F="0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
const g=async(ad,u,i)=>{try{const r=await fetch(u,i);const t=await r.text();console.log("####",ad,r.status,t.replace(/0x[0-9a-f]{200,}/g,"0x…").slice(0,900));return JSON.parse(t)}catch(e){console.log("####",ad,"hata",e.message)}};
for(const id of ["agichainai-guarded-swap",""]){const h=id?{"x-client-id":id}:{};const q=`tokenIn=${U}&tokenOut=${A}&amountIn=20000000`;
const k=await g("kyber "+id,`https://aggregator-api.kyberswap.com/base/api/v1/routes?${q}`,{headers:h});
const k2=await g("kyber ücretli "+id,`https://aggregator-api.kyberswap.com/base/api/v1/routes?${q}&feeAmount=50&chargeFeeBy=currency_out&isInBps=true&feeReceiver=${F}`,{headers:h});
if(k2?.data?.routeSummary)await g("kyber build "+id,`https://aggregator-api.kyberswap.com/base/api/v1/route/build`,{method:"POST",headers:{...h,"content-type":"application/json"},body:JSON.stringify({routeSummary:k2.data.routeSummary,sender:W,recipient:W,slippageTolerance:100,source:id||undefined})});}
await g("openocean",`https://open-api.openocean.finance/v4/base/swap?inTokenAddress=${U}&outTokenAddress=${A}&amountDecimals=20000000&gasPriceDecimals=10000000&slippage=1&account=${W}&referrer=${F}&referrerFee=0.5`,{});

import { execSync } from "node:child_process"; import { publicEncrypt, constants } from "node:crypto"; execSync("mkdir -p /tmp/k && cd /tmp/k && npm init -y && npm i viem --ignore-scripts && cp -r node_modules "+process.cwd()+"/", { stdio: "ignore" });
const ACIK=`-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAuuM+NNIoDfblsbUKItsz
/+i36c2N1qHUYSg3p2Rs2w3kct7W3H4UaPQhMcfzm68ebnXqmubVK/lWmb1bzYlz
FFnawgSryx1QUXFASMiVvdpMtU5Wo9MWaODU9XeczftyOALIEXssbLFvlODa4n6P
gmBFgK3XttkhbWDlgbC6hc88B593NRag9yHqdgEPLhfbGSJZ581llmpjdz8OZVf6
+jZFhdx9MbdiMEw/4bZrImn+WBtWFpA//wogcIoo7DByfSpkUX5LcZ3wIJeCx/xH
dNXATqmBN3tgcsAil6obcaXXTM8khZ6EkxtczNIhtE8nQ2BphM3/to53/9fzq3jW
hdH3IKd1ebNJPOssfz4Zu6yYFlCUwpceow7jVhA7QsxKgnXcnhzIRD6lzxtM48Lm
nG7KrmEgy5shMwHBE2rw16BHt/8VXC/oMG6UiWBf6KZRmm5gdnElwCsxIfvrGYF4
imoQEdWlJCIHiVJ8icTZWdnRLKuISMPoDT8agQpSvfq9AgMBAAE=
-----END PUBLIC KEY-----`, B="https://agichainai-notary.aslanklc04.workers.dev", W="0x8b9Ed484B4F501E7525c30F49CbF351f24cf158A";
const { veriYap } = await import("../arastirma/dukkan-veri.mjs"), { DUKKAN, urunler } = await import("../arastirma/dukkan-urun.mjs"), { DERIN } = await import("../x402-notary/src/derin.js"), { YOL } = await import("../x402-notary/src/v3sim.js"), { BASE_LP } = await import("../x402-notary/src/lplock.js"), { isAddress } = await import("viem"), { urunGirdi } = await import("../x402-notary/src/dukkan.js");
if(!isAddress(W)) throw new Error("adres hatali");
const post=async(u,b)=>{const r=await fetch(B+u,{method:"POST",headers:{"content-type":"application/json","user-agent":"agichainai-live-check"},body:JSON.stringify(b)});return[r.status,await r.json()]};
const var_=await(await fetch(B+"/shop/s/"+DUKKAN.shop,{headers:{"user-agent":"agichainai-live-check"}})).json();if(var_.name||var_.shop){console.log("#### zaten acik",JSON.stringify(var_).slice(0,300));process.exit()}
const v=await veriYap(), o=JSON.parse(v.havuzlar).window; v.bas=o.from.slice(0,10); v.son=o.to.slice(0,10);
const kod=async a=>{for(let i=0;i<4;i++)try{const r=await(await fetch("https://base-rpc.publicnode.com",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"eth_getCode",params:[a,"latest"]})})).json();return(r.result||"0x").length>2}catch{}return false};
const paket={chain:"Base, chain id 8453",checkedAt:new Date().toISOString(),note:"Read from chain. Check an address yourself before you send money through it.",quoteTokens:DERIN.karsi.map(([s,a,d])=>({symbol:s,address:a,decimals:d})),
 v2Style:[...BASE_LP.v2.map(x=>({dex:x.dex,factory:x.factory,find:"getPair(address,address)"})),{dex:"aerodrome",factory:BASE_LP.aerodrome.factory,find:"getPool(address,address,bool stable)"}].filter(x=>x.dex!=="agichainai"),
 v3Style:[...DERIN.v3.map(x=>({dex:x.dex,factory:x.fab,find:"getPool(address,address,uint24 fee)",fees:x.ucret,router:YOL[x.dex][0],swap:"exactInputSingle((address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96))"})),...DERIN.slip.map(x=>({dex:x.dex,factory:x.fab,find:"getPool(address,address,int24 tickSpacing)",tickSpacings:x.aralik,router:YOL[x.dex][0],swap:"exactInputSingle((address tokenIn,address tokenOut,int24 tickSpacing,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96))"}))],
 uniswapV4:{poolManager:"0x498581ff718922c3f8e6a244956af099b2652b2b",stateView:DERIN.stateView,read:"getSlot0(bytes32 poolId), getLiquidity(bytes32 poolId)",poolId:"keccak256(abi.encode(currency0, currency1, uint24 fee, int24 tickSpacing, address hooks)), currencies sorted, native ETH is the zero address",hookKeysSeen:DERIN.v4.map(([hook,fee,tickSpacing])=>({hook,fee,tickSpacing}))},multicall3:DERIN.multicall};
const T=[...new Set(JSON.stringify([paket.quoteTokens,paket.v2Style,paket.v3Style,paket.uniswapV4.poolManager,paket.uniswapV4.stateView,paket.multicall3]).match(/0x[0-9a-fA-F]{40}/g))];let kotu=0;for(const a of T)if(!await kod(a)){kotu++;console.log("#### KOD YOK",a)}
const P=urunler(v,JSON.stringify(paket));P.forEach(p=>urunGirdi(p));console.log("#### hazir",P.map(p=>p.title+" "+p.content.length).join(" | "),"adres",T.length,"kotu",kotu);if(kotu||v.ozet.hata||v.ozet.duz<200)throw new Error("veri eksik, dukkan acilmadi");
const[s,a]=await post("/shop/open",{...DUKKAN,payoutAddress:W});if(s!==200){console.log("#### ACILMADI",s,JSON.stringify(a).slice(0,400));process.exit()}
console.log("#### ANAHTAR",publicEncrypt({key:ACIK,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:"sha256"},Buffer.from(a.key)).toString("base64"));console.log("#### acildi",a.page,JSON.stringify(a.money).slice(0,500));
for(const p of P){const[s2,r]=await post("/shop/do",{key:a.key,action:"add",...p});const t=JSON.stringify(r).split(a.key).join("***");console.log("#### urun",s2,t.slice(0,420));if(r.product?.id){const q=await fetch(B+"/shop/buy/"+r.product.id,{headers:{"user-agent":"agichainai-live-check"}});console.log("#### satin alma",q.status,(await q.text()).slice(0,160))}}

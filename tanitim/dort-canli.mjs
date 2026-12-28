// Son ürünlerin canlı denemesi: para ve imza yok, cüzdan adresi yazdırılmaz.
const K="https://agichainai-notary.aslanklc04.workers.dev",UA={"user-agent":"agichainai-live-check","content-type":"application/json"},W="0x000000000000000000000000000000000a11ce01",SW="JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4";let kotu=0;
const al=async(y,b,h={})=>{const t=Date.now(),r=await fetch(K+y,{method:b?"POST":"GET",headers:{...UA,...h},...(b?{body:JSON.stringify(b)}:{})}),x=await r.text();let j={};try{j=JSON.parse(x)}catch{}return{s:r.status,j,ms:Date.now()-t}};
const bak=(ad,ok,not="")=>{if(!ok)kotu++;console.log("####",ok?"OK  ":"KÖTÜ",ad,not)};
const rpc=async(m,p)=>{for(const u of ["https://mainnet.base.org","https://base-rpc.publicnode.com","https://base.drpc.org"]){try{const j=await(await fetch(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:m,params:p})})).json();if(j.result!==undefined||/revert/i.test(j.error?.message))return j}catch{}}return{}};
let r=await al("/lost-sol?wallet="+SW);bak("Kayıp SOL tarama",r.s===200&&r.j.found,`${r.j.lockedSol} SOL, pay %${r.j.ourSharePercent}, ${r.ms}ms`);
r=await al("/lost-sol",{wallet:SW});bak("Kayıp SOL geri alma işlemi",r.s===200&&"transactions" in r.j,`${r.j.transactions?.length} hazır${r.j.notOffered?", verilmeyen "+r.j.notOffered.count+": "+r.j.notOffered.reason:""}`);
for(const [sell,buy,amount] of [["ETH","USDC","0.01"],["ETH","AERO","0.01"],["ETH","DEGEN","0.01"]])for(const provider of [undefined,"uniswap"]){r=await al("/swap",{sell,buy,amount,wallet:W,...(provider?{provider}:{})});const t=r.j.transaction;let g={};if(t)g=await rpc("eth_call",[{from:W,to:t.to,data:t.data,value:"0x"+BigInt(t.value).toString(16)},"latest",{[W]:{balance:"0xde0b6b3a7640000"}}]);bak(`Takas ${sell}→${buy} ${provider||"ana yol"}`,!!t&&g.result!==undefined,`${r.j.decision||r.j.error}, ağ denemesi ${g.result!==undefined?"geçti":JSON.stringify(g.error||"").slice(0,120)}, ${r.ms}ms`)}
r=await al("/swap",{sell:"USDC",buy:"ETH",amount:"50",wallet:W});bak("Takas USDC→ETH",!!r.j.transaction&&!!r.j.approval,r.j.youGetAbout+" ETH");
r=await al("/agi/trader");bak("AGI Trader rehberi",r.s===200&&!!r.j.costToday,`bugün ~${r.j.costToday?.aboutUsdc} USDC`);
r=await al("/agi/join",{from:W,payWith:"ETH",for:"trader"});bak("AGI alım işlemi",r.j.transactions?.length>0,`${r.j.youPayAbout}, fiyat etkisi %${r.j.priceImpactPct}`);
r=await al("/trader-pass/plans");bak("Paket listesi",r.j.plans?.length===5,r.j.plans?.map(p=>p.priceUsdc+":"+(p.placesLeft??"-")).join(" "));
for(const [y,u] of [["/bot-seatbelt",5],["/trader-pass",15],["/trader-pass/half-year",100],["/trader-pass/year",250],["/trader-pass/desk",500],["/trader-pass/builder",1000]]){r=await al(y,{wallets:[W],ownerApproved:true});bak("Ödeme ekranı "+y,r.s===402&&r.j.accepts?.length===2&&r.j.accepts.every(a=>Number(a.amount)===u*1e6),u+" USDC, Base ve Solana")}
r=await al("/sealed-key?t="+Date.now());bak("Bot Emniyet Kemeri dosyası açılıyor",r.j.botSeatbelt?.length===3&&r.j.botSeatbelt[1].sha256.startsWith("442fac3d"));
r=await al("/bot-seatbelt/mine");bak("Parasız dosya verilmiyor",r.s===402&&!r.j.files);
r=await al("/swap",{sell:"ETH",buy:"USDC",amount:"0.01",wallet:W,yourFeePct:1,yourFeeTo:W});bak("Lisanssız kendi payı reddediliyor",r.j.code==="builder_only");
r=await al("/social/skills");bak("Beceri rafı",r.j.total===9&&r.j.ours?.length===1,`${r.j.total} beceri, başka satıcı ${r.j.forSale?.length}`);
for(const y of ["skills","lost-sol","trading-bot-checks"]){const x=await fetch("https://www.agichainai.com/pages/"+y+".html");bak("Sayfa "+y,x.status===200)}
r=await al("/ask?need=swap%20tokens%20safely%20on%20base");bak("/ask",r.s===200,r.ms+"ms");console.log("#### toplam kötü",kotu);process.exit(0);

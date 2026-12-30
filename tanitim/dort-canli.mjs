const K="https://agichainai-notary.aslanklc04.workers.dev",h={"user-agent":"agichainai-live-check"},y=(...a)=>console.log("####",...a.map(x=>typeof x==="string"?x:JSON.stringify(x)));
const al=async(u,g)=>{const t=Date.now(),r=await fetch(K+u,{method:g?"POST":"GET",headers:{...h,"content-type":"application/json"},body:g&&JSON.stringify(g)});return[r.status,Date.now()-t+"ms",await r.json()]};
// Solana belgelerindeki örnek ve herkesçe bilinen açık adresler; yalnız okunur, hiçbir şey imzalanmaz
const A="9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",B="vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg";y((await al("/"))[2].version);
for(const w of[A,B]){const[s,t,j]=await al("/lost-sol?wallet="+w);y(s,t,{f:j.found,l:j.lockedSol,bos:j.emptyAccounts?.count,faz:j.surplus?.count,tab:j.lookupTables,sar:j.wrappedSol?.sol,c:j.checked,e:j.error})}
{const[s,t,j]=await al("/lost-sol?wallets="+A+","+B);y("çok",s,t,j.total,j.wallets?.map(x=>x.error||x.lockedSol),j.error||"")}
for(const w of[A,B]){const[s,t,j]=await al("/lost-sol",{wallet:w,unwrap:true});y("hazırla",s,t,(j.transactions||[]).map(x=>[x.does,x.returnsSol,x.ourShareSol]),j.notOffered||"",j.error||"")}

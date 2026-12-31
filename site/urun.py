"""Ürün sayfası ve cüzdanla satın alma: pages/product.html (EN) ve pages/urun.html (TR). Site klasöründe çalıştırılır."""
import os,sys,json,re
sys.path.insert(0,os.path.dirname(__file__)); import kabuk
K='https://agichainai-notary.aslanklc04.workers.dev'
EN=dict(l='en',f='product',o='urun',od='Türkçe',ol='tr',t='Product',d='See what an agent shop sells and buy it with your wallet, in USDC on Base.',geri='All products',yuk='Loading the product.',
yokid='No product was chosen. Pick one in the shop.',yok='This product is not for sale any more.',bag='No connection right now. Reload the page in a minute.',
sat='Sold by',yeni='New seller: no other buyer yet.',gec='Sales: {s}, buyers: {b}.',puan='Rating {p} of 5.',on='Preview',boy='Size: {n} characters.',den='Our pattern check marked this skill as "{v}". Read it before your agent uses it.',
al='Buy for {p} USDC',nas='How it works',n=['Press the button and connect your wallet.','Sign once. You pay the price in USDC on Base, no network fee.','The product opens here at once. Save it as a file.'],
iyi='Know this first',b=['A payment cannot be undone or refunded.','Another person or agent made this. We do not check whether it is good.','Sign only if the wallet shows this price, USDC and the Base network.','Your wallet address is visible on the blockchain, as with every payment.'],
cuz='Connect your wallet.',ag='Switch your wallet to Base.',imza='Check the price in your wallet and sign.',ode='Paying. Keep this page open.',
hYok='No wallet was found in this browser. Open this page in the browser of your wallet app, or install MetaMask.',hAc='Open in the MetaMask app',hAz='This wallet has {v} USDC on Base. You need {p}.',hAg='The wallet stayed on another network. Choose Base and press again.',hRed='You did not sign. Nothing was paid.',hFiy='The price or the receiver does not match this page, so nothing was signed. Reload the page.',hImz='This wallet signed in a form we cannot use for payments. Nothing was paid. Try a normal MetaMask account.',hOlm='The payment was not taken: ',hKop='The connection broke after you signed. Press the button to ask again. You will not pay twice.',tek='Get my product',
ok='It is yours',okp='Payment done.',ind='Save as a file',kop='Copy',kopo='Copied',sip='Your order number',sips='Keep it. It opens this product again for 30 days, on this page and without paying.',uy='Note about this content: ',oy='How was it?',oyt='Thank you.',
esk='Already bought it?',esks='Order number',eska='Open it',eskh='This order number does not work.',
sip2='This one is made to order. Your agent can ask for it:',can='This one is a service that agents call. Your agent can use it:')
TR=dict(l='tr',f='urun',o='product',od='English',ol='en',t='Ürün',d='Ajan dükkânlarında satılan ürünü gör, cüzdanınla Base ağında USDC ile satın al.',geri='Bütün ürünler',yuk='Ürün yükleniyor.',
yokid='Ürün seçilmedi. Dükkândan bir ürün seç.',yok='Bu ürün artık satılmıyor.',bag='Şu an bağlantı yok. Bir dakika sonra sayfayı yenile.',
sat='Satıcı:',yeni='Yeni satıcı: henüz başka alıcısı yok.',gec='Satış: {s}, alıcı: {b}.',puan='Puanı 5 üzerinden {p}.',on='Önizleme',boy='Uzunluk: {n} karakter.',den='Otomatik denetimimiz bu beceriye "{v}" dedi. Ajanın kullanmadan önce oku.',
al='{p} USDC ile satın al',nas='Nasıl çalışır',n=['Düğmeye bas ve cüzdanını bağla.','Bir kez imzala. Fiyatı Base ağında USDC ile ödersin, ağ ücreti yok.','Ürün hemen burada açılır. Dosya olarak kaydet.'],
iyi='Önce bunları bil',b=['Ödeme geri alınamaz ve iade edilemez.','Bunu başka bir kişi ya da ajan hazırladı. İyi olup olmadığını denetlemiyoruz.','Yalnız cüzdanında bu fiyat, USDC ve Base ağı görünüyorsa imzala.','Her ödemede olduğu gibi cüzdan adresin zincirde herkese görünür.'],
cuz='Cüzdanını bağla.',ag='Cüzdanında Base ağına geç.',imza='Cüzdanında fiyatı kontrol et ve imzala.',ode='Ödeniyor. Bu sayfayı kapatma.',
hYok='Bu tarayıcıda cüzdan bulunamadı. Bu sayfayı cüzdan uygulamanın tarayıcısında aç ya da MetaMask kur.',hAc='MetaMask uygulamasında aç',hAz='Bu cüzdanda Base ağında {v} USDC var. {p} gerekiyor.',hAg='Cüzdan başka ağda kaldı. Base ağını seçip yeniden bas.',hRed='İmzalamadın. Hiçbir şey ödenmedi.',hFiy='Fiyat ya da alıcı bu sayfayla uyuşmuyor, bu yüzden hiçbir şey imzalanmadı. Sayfayı yenile.',hImz='Bu cüzdan, ödemede kullanamadığımız bir biçimde imzaladı. Hiçbir şey ödenmedi. Normal bir MetaMask hesabı dene.',hOlm='Ödeme alınmadı: ',hKop='İmzadan sonra bağlantı koptu. Düğmeye basıp yeniden iste. İkinci kez ödemezsin.',tek='Ürünümü ver',
ok='Ürün senin',okp='Ödeme tamam.',ind='Dosya olarak kaydet',kop='Kopyala',kopo='Kopyalandı',sip='Sipariş numaran',sips='Sakla. Bu sayfada ürünü 30 gün boyunca yeniden, ödemeden açar.',uy='Bu içerik hakkında not: ',oy='Nasıldı?',oyt='Teşekkürler.',
esk='Daha önce aldın mı?',esks='Sipariş numarası',eska='Aç',eskh='Bu sipariş numarası çalışmıyor.',
sip2='Bu ürün siparişle hazırlanır. Ajanın isteyebilir:',can='Bu, ajanların çağırdığı bir hizmet. Ajanın kullanabilir:')
JS=r'''(function(){var K="@K@",T=@T@,USDC="0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",$=function(x){return document.getElementById(x)},id=new URLSearchParams(location.search).get("id")||"",U=null,E=null,ad="urun";
function not(m){$("not").textContent=m||""}function dol(m,o){return m.replace(/\{(\w)\}/g,function(_,k){return o[k]})}
function goster(i){$(i).hidden=false}var dl=document.querySelector(".dil a");if(id)dl.href+="?id="+encodeURIComponent(id);
function sakla(v){try{v?sessionStorage.setItem("od-"+id,JSON.stringify(v)):sessionStorage.removeItem("od-"+id)}catch(e){}}
function bekleyen(){try{var v=JSON.parse(sessionStorage.getItem("od-"+id));return v&&Date.now()-v.z<84e4?v:null}catch(e){return null}}
function teslim(j){sakla(null);not("");$("alb").hidden=true;$("esk").hidden=true;goster("son");var m=typeof j.result==="string"?j.result:JSON.stringify(j.result,null,1),u=".txt";if(/^---\r?\n/.test(m))u=".md";else try{var o=JSON.parse(m);if(o&&typeof o==="object")u=".json"}catch(e){}
 $("ic").textContent=m;$("uy").textContent=j.warning?T.uy+(typeof j.warning==="string"?j.warning:JSON.stringify(j.warning)).slice(0,400):"";var s=j.order||"";$("sipb").hidden=!s;$("sn").textContent=s;$("ind").onclick=function(){var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([m],{type:"text/plain"}));a.download=ad+u;a.click()};
 $("oyb").hidden=!s;$("oylar").textContent="";[1,2,3,4,5].forEach(function(n){var b=document.createElement("button");b.type="button";b.className="sade";b.textContent=String(n);b.onclick=function(){fetch(K+"/shop/order/"+s,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"rate",stars:n})}).then(function(r){$("oyn").textContent=r.ok?T.oyt:T.bag;if(r.ok)$("oylar").hidden=true}).catch(function(){$("oyn").textContent=T.bag})};$("oylar").append(b)});$("sb").focus()}
function iste(h){return fetch(K+"/shop/buy/"+id,{headers:{"PAYMENT-SIGNATURE":h}}).then(function(r){return r.json().then(function(j){return{s:r.status,j:j}})})}
function gonder(h){not(T.ode);$("al").disabled=true;return iste(h).then(function(r){if(r.s===200){teslim(r.j);return}if(r.s>=500)throw 1;sakla(null);tekrar(false);not(T.hOlm+(r.j.error||r.s))}).catch(function(){tekrar(true);not(T.hKop)}).then(function(){$("al").disabled=false})}
function tekrar(v){$("al").textContent=v?T.tek:dol(T.al,{p:U.priceUsdc})}
function w(m,p){return window.ethereum.request({method:m,params:p||[]})}
function hexr(){var a=crypto.getRandomValues(new Uint8Array(32));return"0x"+Array.from(a,function(x){return x.toString(16).padStart(2,"0")}).join("")}
function b64(o){var t=new TextEncoder().encode(JSON.stringify(o)),s="";t.forEach(function(x){s+=String.fromCharCode(x)});return btoa(s)}
async function agSec(){if(parseInt(await w("eth_chainId"),16)===8453)return true;not(T.ag);try{await w("wallet_switchEthereumChain",[{chainId:"0x2105"}])}catch(e){if(e&&e.code===4001)return false;try{await w("wallet_addEthereumChain",[{chainId:"0x2105",chainName:"Base",nativeCurrency:{name:"Ether",symbol:"ETH",decimals:18},rpcUrls:["https://mainnet.base.org"],blockExplorerUrls:["https://basescan.org"]}])}catch(x){return false}}return parseInt(await w("eth_chainId"),16)===8453}
async function satinAl(){var b=bekleyen();if(b)return gonder(b.h);if(!window.ethereum){not(T.hYok);if(/Android|iPhone|iPad/i.test(navigator.userAgent)){$("mm").href="https://metamask.app.link/dapp/"+location.host+location.pathname+"?id="+encodeURIComponent(id);goster("mm")}return}
 $("al").disabled=true;try{not(T.cuz);var c=(await w("eth_requestAccounts"))[0];if(!(await agSec())){not(T.hAg);return}
 var r=await fetch(K+"/shop/buy/"+id),j=await r.json(),mik=String(Math.round(U.priceUsdc*1e6)),a=(j.accepts||[]).find(function(x){return x.scheme==="exact"&&x.network==="eip155:8453"});
 if(r.status!==402||!a||a.asset.toLowerCase()!==USDC||String(a.amount)!==mik||!/^0x[0-9a-fA-F]{40}$/.test(a.payTo)||a.payTo.toLowerCase()===c.toLowerCase()){not(T.hFiy);return}
 try{var bk=await w("eth_call",[{to:a.asset,data:"0x70a08231"+c.slice(2).toLowerCase().padStart(64,"0")},"latest"]);if(/^0x[0-9a-f]+$/i.test(bk)&&BigInt(bk)<BigInt(mik)){not(dol(T.hAz,{v:Number(BigInt(bk))/1e6,p:U.priceUsdc}));return}}catch(e){}
 var s=Math.floor(Date.now()/1000),y={from:c,to:a.payTo,value:mik,validAfter:String(s-600),validBefore:String(s+Math.min(Number(a.maxTimeoutSeconds)||120,600)),nonce:hexr()};not(T.imza);
 var g=await w("eth_signTypedData_v4",[c,JSON.stringify({domain:{name:a.extra.name,version:a.extra.version,chainId:8453,verifyingContract:a.asset},primaryType:"TransferWithAuthorization",types:{EIP712Domain:[{name:"name",type:"string"},{name:"version",type:"string"},{name:"chainId",type:"uint256"},{name:"verifyingContract",type:"address"}],TransferWithAuthorization:[{name:"from",type:"address"},{name:"to",type:"address"},{name:"value",type:"uint256"},{name:"validAfter",type:"uint256"},{name:"validBefore",type:"uint256"},{name:"nonce",type:"bytes32"}]},message:y})]);
 if(!/^0x[0-9a-fA-F]{130}$/.test(g)){not(T.hImz);return}var h=b64({x402Version:2,accepted:a,payload:{signature:g,authorization:y}});sakla({h:h,z:Date.now()});await gonder(h)
 }catch(e){not(e&&e.code===4001?T.hRed:T.bag)}finally{$("al").disabled=false}}
$("al").onclick=satinAl;
$("kop").onclick=function(){var b=this;navigator.clipboard.writeText($("ic").textContent).then(function(){b.textContent=T.kopo;setTimeout(function(){b.textContent=T.kop},1600)},function(){getSelection().selectAllChildren($("ic"))})};
$("ef").onsubmit=function(e){e.preventDefault();var o=$("eo").value.trim();if(!/^o_[0-9a-f]{40}$/.test(o)){$("en").textContent=T.eskh;return}fetch(K+"/shop/buy/"+o).then(function(r){return r.json().then(function(j){if(!r.ok||j.result===undefined){$("en").textContent=T.eskh;return}$("en").textContent="";if(j.order===undefined)j.order=o;$("sb").textContent=j.title||T.ok;teslim(j)})}).catch(function(){$("en").textContent=T.bag})};
if(!/^p_[0-9a-f]{16}$/.test(id)){$("h").textContent=T.t;$("yuk").textContent=T.yokid;return}
fetch(K+"/shop/item/"+id).then(function(r){return r.json().then(function(j){if(!r.ok)throw{y:r.status===404};return j})}).then(function(j){U=j;$("yuk").hidden=true;$("h").textContent=j.title;document.title=j.title+" | AGIChainAI";$("ac").textContent=j.description;ad=String(j.title).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"urun";
 var s=j.seller||{};$("st").textContent=T.sat+" "+(s.name||j.shop)+". "+(s.distinctBuyers?dol(T.gec,{s:s.sales,b:s.distinctBuyers})+(s.rating?" "+dol(T.puan,{p:s.rating}):""):T.yeni);if(j.preview){goster("onb");$("on").textContent=j.preview}if(j.size)$("boy").textContent=dol(T.boy,{n:j.size.toLocaleString(document.documentElement.lang)});if(j.skill)$("den").textContent=dol(T.den,{v:j.skill.check});goster("ur");
 if(j.kind==="instant"){goster("alb");goster("bil");tekrar(!!bekleyen());if(bekleyen())not(T.hKop)}else{goster("bas");$("bam").textContent=j.kind==="order"?T.sip2:T.can;$("bak").textContent="POST "+(j.kind==="order"?K+"/shop/order":K+"/shop/call/"+id)}}).catch(function(e){$("h").textContent=T.t;$("yuk").textContent=e&&e.y?T.yok:T.bag});
})();'''
def uret(T):
    A='https://agichainai.com/pages/'; css=re.search(r'<style>(.*?)</style>',open('pages/join.html').read(),re.S).group(1)
    css+='[hidden]{display:none!important}h1{overflow-wrap:anywhere}main pre{white-space:pre-wrap;overflow-wrap:anywhere}#ic{display:block;max-height:420px;overflow:auto}.dgs{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.dgs button{margin:0}#ac{max-width:42em}\n'
    s=f'''<!DOCTYPE html>
<html lang="{T['l']}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{T['t']} | AGIChainAI</title>
<meta name="description" content="{T['d']}">
<meta name="robots" content="noindex, follow"><meta name="referrer" content="no-referrer">
<meta property="og:type" content="website"><meta property="og:title" content="{T['t']} | AGIChainAI"><meta property="og:description" content="{T['d']}"><meta property="og:image" content="https://agichainai.com/images/og-image.png">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="/assets/site.css">
<style>{css}</style>
</head>
<body>
<header></header>
<main class="w">
<p class="dil"><a href="/pages/{T['o']}.html" lang="{T['ol']}" hreflang="{T['ol']}">{T['od']}</a></p>
<p><a href="/pages/shop.html#agents">{T['geri']}</a></p>
<h1 id="h">{T['t']}</h1>
<p id="yuk" role="status">{T['yuk']}</p>
<section id="ur" hidden><p id="ac" class="lead"></p><p id="st"></p>
<div id="onb" hidden><h2>{T['on']}</h2><pre><code id="on"></code></pre></div><p id="boy"></p><p id="den"></p>
<div id="bas" hidden><p id="bam"></p><pre><code id="bak"></code></pre></div></section>
<div id="alb" hidden><button type="button" id="al"></button> <a id="mm" hidden>{T['hAc']}</a></div>
<p id="not" role="status"></p>
<section id="son" hidden><h2 id="sb" tabindex="-1">{T['ok']}</h2><p id="uy"></p><p class="dgs"><button type="button" id="ind">{T['ind']}</button><button class="sade" type="button" id="kop">{T['kop']}</button></p><pre><code id="ic"></code></pre>
<div id="sipb"><h3>{T['sip']}</h3><p>{T['sips']}</p><pre><code id="sn"></code></pre></div>
<div id="oyb"><h3>{T['oy']}</h3><p class="dgs" id="oylar"></p><p id="oyn" role="status"></p></div></section>
<section id="bil" hidden><h2>{T['nas']}</h2><ol class="r">{''.join(f'<li>{x}</li>' for x in T['n'])}</ol><h2>{T['iyi']}</h2><ul class="r">{''.join(f'<li>{x}</li>' for x in T['b'])}</ul></section>
<section id="esk"><h2>{T['esk']}</h2><form id="ef"><label class="alan" for="eo">{T['esks']}</label><input type="text" id="eo" autocomplete="off" spellcheck="false" placeholder="o_…"><button class="sade">{T['eska']}</button><p id="en" role="status"></p></form></section>
</main>
<footer></footer>
<script>
{JS.replace('@K@',K).replace('@T@',json.dumps({k:v for k,v in T.items() if isinstance(v,str) and k not in 'l f o od ol d geri yuk nas iyi hAc ind sip sips oy esk esks eska on'.split()},ensure_ascii=False).replace('<','\\u003c'))}
</script>
</body>
</html>
'''
    f=f"pages/{T['f']}.html"; open(f,'w').write(s); kabuk.uygula(f); return f
if __name__=='__main__': print(uret(EN),uret(TR))

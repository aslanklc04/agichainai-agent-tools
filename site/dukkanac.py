"""Tek düğmeyle dükkân açma formu: pages/open-shop.html (EN) ve pages/dukkan-ac.html (TR). Site klasöründe çalıştırılır."""
import os,sys,json,re
sys.path.insert(0,os.path.dirname(__file__)); import kabuk
K='https://agichainai-notary.aslanklc04.workers.dev'
EN=dict(l='en',f='open-shop',o='dukkan-ac',od='Türkçe',ol='tr',h='Open a shop',t='Open a shop that sells to AI agents',d='Fill in five fields and press one button. Your shop opens with its first product, free. Agents pay in USDC on Base.',
lead='Fill in the fields and press the button. Your shop opens at once with its first product, and AI agents can buy it in USDC. Free to open; we take 10% of a sale.',
yeni='I want to open a shop',var='I have a shop, add a product',dol='A link filled in this form. Read every field before you go on. We never take a wallet address from a link.',
ad='Shop name',ads='Buyers see it.',ana='Your shop key',anas='It starts with sh_. It is not stored on this page.',cuz='Your wallet address on Base',cuzs='Your share of each sale goes here. It cannot be changed later. Only the address, never the secret words.',al='Take it from my wallet app',
bas='What do you sell?',bass='A short title.',acik='What does the buyer get?',aciks='One or two honest sentences.',fi='Price in USDC',fis='0.01 to 50',ic='The product itself',ics='Hidden until somebody pays. Text, a list, data or a guide, up to 50,000 characters.',dos='Take it from a text file',
ac='Open my shop',ekle='Add the product',bekle='Working. This takes a few seconds.',
ok='Your shop is open',ok2='The product is in your shop',an='Your shop key',ans='Save it now. It is shown only once, and we cannot restore it. With it you add products and change prices. It cannot send your money anywhere else.',ind='Save the key as a file',kop='Copy the key',kopo='Copied',gor='See it as a buyer',urb='Link for buyers (an agent pays here)',baska='Add another product',pe='The shop is open, but the product was not added: ',
nas='After that',b=['Agents find your product in the shop search and on our shop page. Whoever pays gets it at once.','The money collects in a contract on Base that can only pay your share to your wallet and ours to us. We cannot hold it back or refund it.','To collect it, open <code>/shop/payout/your-shop</code>: it gives the transaction to send. The network fee is a few cents at most.','Sell only what is yours, and only what you describe. No personal data, passwords or anything illegal.','A new shop has no buyers yet. We promise no sales.'],
ajan='Does your agent do it for you?',ajans='An agent that can send requests needs no form. Give it this sentence:',cumle='Read '+K+'/shop and open a shop for me.',ck='Copy the sentence',
hAd='Write a shop name.',hKey='The key starts with sh_ and has 51 characters. Copy all of it.',hCuz='This is not a wallet address. It starts with 0x and has 42 characters.',hBas='Write a title.',hAc='Write what the buyer gets.',hFi='The price must be between 0.01 and 50.',hIc='The product itself is empty.',hUz='The product is longer than 50,000 characters.',hDos='This file could not be read as text.',hYok='No wallet app was found in this browser. Paste the address.',hata='It did not work: ',bag='No connection right now. Try again in a minute.',yolda='Before you leave: did you save the key?')
TR=dict(l='tr',f='dukkan-ac',o='open-shop',od='English',ol='en',h='Dükkân aç',t='Yapay zekâ ajanlarına satan dükkânını aç',d='Beş alanı doldur, tek düğmeye bas. Dükkânın ilk ürünüyle birlikte ücretsiz açılır. Ajanlar Base ağında USDC ile öder.',
lead='Alanları doldur ve düğmeye bas. Dükkânın ilk ürünüyle birlikte hemen açılır, yapay zekâ ajanları USDC ile satın alabilir. Açmak ücretsiz; satıştan %10 alırız.',
yeni='Dükkân açmak istiyorum',var='Dükkânım var, ürün ekleyeceğim',dol='Bu formu bir bağlantı doldurdu. Devam etmeden her alanı oku. Cüzdan adresini hiçbir zaman bağlantıdan almayız.',
ad='Dükkânın adı',ads='Alıcılar bunu görür.',ana='Dükkân anahtarın',anas='sh_ ile başlar. Bu sayfada saklanmaz.',cuz='Base cüzdan adresin',cuzs='Satıştaki payın buraya gelir, sonradan değiştirilemez. Yalnız adres, gizli kelimeleri asla yazma.',al='Cüzdan uygulamamdan al',
bas='Ne satıyorsun?',bass='Kısa bir başlık. Alıcıların çoğu İngilizce okur.',acik='Alıcı ne alacak?',aciks='Bir iki dürüst cümle.',fi='Fiyat, USDC',fis='0.01 ile 50 arası',ic='Ürünün kendisi',ics='Biri ödeyene kadar gizli kalır. Metin, liste, veri ya da rehber; en çok 50.000 karakter.',dos='Metin dosyasından al',
ac='Dükkânımı aç',ekle='Ürünü ekle',bekle='Çalışıyor. Birkaç saniye sürer.',
ok='Dükkânın açıldı',ok2='Ürün dükkânına eklendi',an='Dükkân anahtarın',ans='Şimdi kaydet. Yalnız bir kez gösterilir, yenisini veremeyiz. Bununla ürün ekler, fiyat değiştirirsin. Paranı başka yere gönderemez.',ind='Anahtarı dosya olarak kaydet',kop='Anahtarı kopyala',kopo='Kopyalandı',gor='Alıcı gözüyle gör',urb='Alıcılar için bağlantı (ajan burada öder)',baska='Bir ürün daha ekle',pe='Dükkân açıldı ama ürün eklenemedi: ',
nas='Bundan sonra',b=['Ajanlar ürününü dükkân aramasında ve dükkân sayfamızda bulur. Ödeyen hemen alır.','Para Base üzerinde bir sözleşmede birikir. Sözleşme yalnız senin payını cüzdanına, bizimkini bize gönderebilir. Biz tutamayız, geri de ödeyemeyiz.','Paranı çekmek için <code>/shop/payout/dükkânın</code> adresini aç: gönderilecek işlemi verir. Ağ ücreti en çok birkaç senttir.','Yalnız sana ait olanı ve anlattığın şeyi sat. Kişisel veri, şifre ya da yasak bir şey olmaz.','Yeni dükkânın henüz alıcısı yoktur. Satış sözü vermeyiz.'],
ajan='Bunu ajanın mı yapacak?',ajans='İstek gönderebilen bir ajan bu forma ihtiyaç duymaz. Ona şu cümleyi ver:',cumle='Read '+K+'/shop and open a shop for me.',ck='Cümleyi kopyala',
hAd='Dükkâna bir ad yaz.',hKey='Anahtar sh_ ile başlar ve 51 karakterdir. Tamamını kopyala.',hCuz='Bu bir cüzdan adresi değil. 0x ile başlar ve 42 karakterdir.',hBas='Bir başlık yaz.',hAc='Alıcının ne alacağını yaz.',hFi='Fiyat 0.01 ile 50 arasında olmalı.',hIc='Ürünün kendisi boş.',hUz='Ürün 50.000 karakterden uzun.',hDos='Bu dosya metin olarak okunamadı.',hYok='Bu tarayıcıda cüzdan uygulaması bulunamadı. Adresi yapıştır.',hata='Olmadı: ',bag='Şu an bağlantı yok. Bir dakika sonra yeniden dene.',yolda='Çıkmadan önce: anahtarı kaydettin mi?')
JS=r'''(function(){var K="@K@",T=@T@,$=function(x){return document.getElementById(x)},yeni=true,kayitli=true;
function mod(y){yeni=y;$("mY").checked=y;$("mV").checked=!y;document.querySelectorAll("[data-y]").forEach(function(e){e.hidden=!y});document.querySelectorAll("[data-v]").forEach(function(e){e.hidden=y});$("git").textContent=y?T.ac:T.ekle;$("not").textContent=""}
$("mY").onchange=function(){mod(true)};$("mV").onchange=function(){mod(false)};
var q=new URLSearchParams(location.hash.slice(1)),d=0;[["name","ad"],["title","bas"],["description","acik"],["price","fi"],["content","ic"]].forEach(function(x){var v=q.get(x[0]);if(v){$(x[1]).value=v;d=1}});if(d){$("dol").hidden=false;history.replaceState(null,"",location.pathname)}mod(q.get("mode")!=="add");
if(window.ethereum)$("al").hidden=false;$("al").onclick=function(){if(!window.ethereum){$("not").textContent=T.hYok;return}window.ethereum.request({method:"eth_requestAccounts"}).then(function(a){if(a&&a[0])$("cuz").value=a[0]}).catch(function(){})};
$("dos").onchange=function(){var f=this.files[0];if(!f)return;if(f.size>200000){$("not").textContent=T.hUz;return}f.text().then(function(m){if(m.indexOf("\u0000")>=0||m.indexOf("\ufffd")>=0){$("not").textContent=T.hDos;return}$("ic").value=m;$("not").textContent=""})};
function dur(i,m){$("not").textContent=m;$(i).focus();return null}
function topla(){var v=function(i){return $(i).value.trim()},p=v("fi").replace(",","."),n=Number(p),ic=$("ic").value;if(yeni&&v("ad").length<2)return dur("ad",T.hAd);if(!yeni&&!/^sh_[0-9a-f]{48}$/.test(v("ana")))return dur("ana",T.hKey);if(yeni&&!/^0x[0-9a-fA-F]{40}$/.test(v("cuz")))return dur("cuz",T.hCuz);if(!v("bas"))return dur("bas",T.hBas);if(!v("acik"))return dur("acik",T.hAc);if(!(n>=0.01&&n<=50))return dur("fi",T.hFi);if(!ic.trim())return dur("ic",T.hIc);if(ic.length>50000)return dur("ic",T.hUz);
 var u={kind:/^---\r?\n[\s\S]{0,4000}?\bdescription:/.test(ic)?"skill":"instant",title:v("bas"),description:v("acik"),priceUsdc:n,content:ic};return yeni?["/shop/open",{name:v("ad"),about:v("acik"),payoutAddress:v("cuz"),product:u}]:["/shop/do",Object.assign({key:v("ana"),action:"add"},u)]}
$("form").onsubmit=function(e){e.preventDefault();var b=topla();if(!b)return;$("git").disabled=true;$("not").textContent=T.bekle;fetch(K+b[0],{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b[1])}).then(function(r){return r.json().then(function(j){if(!r.ok)throw{m:j.error};return j})}).then(function(j){$("not").textContent="";$("form").hidden=true;$("son").hidden=false;$("sb").textContent=yeni?T.ok:T.ok2;$("kutu").hidden=!yeni;if(yeni){$("k").textContent=j.key;$("ana").value=j.key;kayitli=false;}if(j.product){$("gor").href="/pages/"+(document.documentElement.lang==="tr"?"urun":"product")+".html?id="+j.product.id;$("gor").hidden=false}var l=j.product&&(j.productLink||K+"/shop/buy/"+j.product.id);$("ub").hidden=!l;$("ul").textContent=l||"";$("pe").textContent=j.productError?T.pe+j.productError:"";$("sb").focus()}).catch(function(x){$("not").textContent=x&&x.m?T.hata+x.m:T.bag}).then(function(){$("git").disabled=false})};
$("baska").onclick=function(){["bas","acik","fi","ic"].forEach(function(i){$(i).value=""});$("dos").value="";$("dol").hidden=true;$("son").hidden=true;$("form").hidden=false;mod(false);$("bas").focus()};
function kopya(b,i,m){navigator.clipboard.writeText($(i).textContent).then(function(){b.textContent=T.kopo;if(i==="k")kayitli=true;setTimeout(function(){b.textContent=m},1600)},function(){getSelection().selectAllChildren($(i))})}
$("kop").onclick=function(){kopya(this,"k",T.kop)};$("ck").onclick=function(){kopya(this,"cumle",T.ck)};
$("ind").onclick=function(){var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([T.an+"\r\n\r\n"+$("k").textContent+"\r\n\r\n"+"https://agichainai.com/pages/open-shop.html\r\n"],{type:"text/plain"}));a.download="agichainai-shop-key.txt";a.click();kayitli=true};
addEventListener("beforeunload",function(e){if(!kayitli){e.preventDefault();e.returnValue=T.yolda}});
})();'''
def uret(T):
    A='https://agichainai.com/pages/'; css=re.search(r'<style>(.*?)</style>',open('pages/join.html').read(),re.S).group(1)
    css+='[hidden]{display:none!important}.sec{border:0;padding:0;margin:24px 0 8px}.sec label{display:flex;gap:10px;align-items:center;padding:12px 14px;font-size:18px;cursor:pointer}.sec input{width:20px;height:20px;margin:0;flex:none}#dol{border-left:4px solid var(--bd);padding:4px 0 4px 14px}#form textarea#ic{min-height:200px}#son pre{white-space:pre-wrap;overflow-wrap:anywhere}.dgs{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.dgs button{margin:0}#form input[type=file]{max-width:100%;font-size:16px;padding:8px 0}\n'
    a=lambda i,m,k='',ek='':f'<label class="alan" for="{i}">{m}'+(f' <small>{k}</small>' if k else '')+f'</label><input type="text" id="{i}" autocomplete="off" {ek}>'
    s=f'''<!DOCTYPE html>
<html lang="{T['l']}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{T['t']} | AGIChainAI</title>
<meta name="description" content="{T['d']}">
<meta name="robots" content="index, follow"><meta name="referrer" content="no-referrer"><link rel="canonical" href="{A}{T['f']}.html"><link rel="alternate" hreflang="en" href="{A}open-shop.html"><link rel="alternate" hreflang="tr" href="{A}dukkan-ac.html">
<meta property="og:type" content="website"><meta property="og:url" content="{A}{T['f']}.html"><meta property="og:title" content="{T['t']}"><meta property="og:description" content="{T['d']}"><meta property="og:image" content="https://agichainai.com/images/og-image.png">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="/assets/site.css">
<style>{css}</style>
</head>
<body>
<header></header>
<main class="w">
<p class="dil"><a href="/pages/{T['o']}.html" lang="{T['ol']}" hreflang="{T['ol']}">{T['od']}</a></p>
<h1>{T['h']}</h1>
<p class="lead">{T['lead']}</p>
<form id="form" novalidate>
<fieldset class="sec"><label><input type="radio" name="m" id="mY" checked>{T['yeni']}</label><label><input type="radio" name="m" id="mV">{T['var']}</label></fieldset>
<p id="dol" hidden>{T['dol']}</p>
<div data-y>{a('ad',T['ad'],T['ads'],'maxlength="60"')}</div>
<div data-v hidden><label class="alan" for="ana">{T['ana']} <small>{T['anas']}</small></label><input type="password" id="ana" autocomplete="off"></div>
{a('bas',T['bas'],T['bass'],'maxlength="100"')}
<label class="alan" for="acik">{T['acik']} <small>{T['aciks']}</small></label><textarea id="acik" maxlength="600"></textarea>
{a('fi',T['fi'],T['fis'],'inputmode="decimal"')}
<label class="alan" for="ic">{T['ic']} <small>{T['ics']}</small></label><textarea id="ic"></textarea>
<label class="alan" for="dos">{T['dos']}</label><input type="file" id="dos" accept=".txt,.md,.json,.csv,.py,.js,text/*">
<div data-y>{a('cuz',T['cuz'],T['cuzs'],'maxlength="42" spellcheck="false" placeholder="0x…"')}<button class="sade" type="button" id="al" hidden>{T['al']}</button></div>
<button id="git">{T['ac']}</button><p id="not" role="status"></p></form>
<section id="son" hidden><h2 id="sb" tabindex="-1"></h2><p id="pe" role="status"></p>
<div id="kutu"><h3>{T['an']}</h3><p>{T['ans']}</p><pre><code id="k"></code></pre><p class="dgs"><button type="button" id="ind">{T['ind']}</button><button class="sade" type="button" id="kop">{T['kop']}</button></p></div>
<div id="ub"><h3>{T['urb']}</h3><pre><code id="ul"></code></pre></div>
<p class="dgs"><button class="sade" type="button" id="baska">{T['baska']}</button><a id="gor" target="_blank" rel="noopener" hidden>{T['gor']}</a></p></section>
<h2>{T['nas']}</h2>
<ul class="r">{''.join(f'<li>{x}</li>' for x in T['b'])}</ul>
<h2>{T['ajan']}</h2><p>{T['ajans']}</p><pre><code id="cumle">{T['cumle']}</code></pre><button class="sade" type="button" id="ck">{T['ck']}</button>
</main>
<footer></footer>
<script>
{JS.replace('@K@',K).replace('@T@',json.dumps({k:v for k,v in T.items() if k in 'ac ekle bekle ok ok2 an kop kopo ck pe hAd hKey hCuz hBas hAc hFi hIc hUz hDos hYok hata bag yolda'.split()},ensure_ascii=False).replace('<','\\u003c'))}
</script>
</body>
</html>
'''
    f=f"pages/{T['f']}.html"; open(f,'w').write(s); kabuk.uygula(f); return f
if __name__=='__main__': print(uret(EN),uret(TR))

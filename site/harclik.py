"""Harçlık anahtarı sayfaları: pages/allowance.html (EN) ve pages/harclik.html (TR). Site klasöründe çalıştırılır."""
import os,sys,json,re
sys.path.insert(0,os.path.dirname(__file__)); import kabuk
K='https://agichainai-notary.aslanklc04.workers.dev'
EN=dict(l='en',f='allowance',o='harclik',od='Türkçe',ol='tr',h='Allowance for your agent',t='Allowance keys for AI agents',d='Give your AI agent a key with a daily limit instead of your wallet. We enforce the limits, your agent cannot pass them.',
lead='Give your agent a key with limits instead of your wallet. We check the limits when money is taken, so your agent cannot pass them, even when somebody tricks it.',
nas='How it works',n=['Load a small balance once. You get an owner key. Keep it to yourself.','Make an allowance key here: how much a day, how much per call, which services.','Give only that key to your agent. It needs no wallet and signs nothing.'],
yuk='No owner key yet? See <a href="/pages/help.html#pay">Paying and help</a>.',ak='Your owner key',aks='It starts with agk_. It stays in this tab and is forgotten when you close it.',gir='Show my keys',bak='Balance',cik='Forget the key',
bek='Waiting for your yes',evet='Allow once',hay='Refuse',kl='Your allowance keys',yok='No allowance key yet. Make the first one below.',yeni='Make a new key',ad='Name',ads='For you, so that you know which agent it is.',gun='Most per day, in USD',cag='Most per call, in USD',cags='Leave empty: same as per day.',top='Most in total, in USD',tops='Optional.',sor='Ask me above, in USD',sors='Optional. Dearer calls wait until you say yes here.',kac='Days until it ends',hiz='Services',hizs='Leave empty for all. Or paths, one per line, such as /web/read or /base/*',yap='Make the key',
hz='Your new key',hzs='Shown once. Give it to your agent, not your owner key.',kop='Copy the text for the agent',kopo='Copied',dur='Pause',dev='Resume',sil='Remove',sil2='Press again to remove',bug='today',toplam='in total',hep='all services',bit='ends',cagb='per call',ustu='asks above',D={'active':'active','paused':'paused','ended':'ended'},
har='What was spent',harb='Nothing spent in the last 30 days.',cagri='calls',bil='Good to know',b=['A call that fails costs nothing.','If an allowance key leaks, the loss is limited to what is left of its limits. Pause it here.','The same request again and again is stopped as a loop.','It works for our own services that take the balance, not for shops of other sellers.','The balance is prepaid and cannot be withdrawn, so load small amounts.','Limits keep the damage small. They do not tell whether a purchase was wise.'],
yuks='Loading.',hata='It did not work: ',bag='No connection right now. Try again in a minute.',kotu='This key does not work. Check that you copied all of it.',tamam='Done.')
TR=dict(l='tr',f='harclik',o='allowance',od='English',ol='en',h='Ajanına harçlık ver',t='Yapay zekâ ajanları için harçlık anahtarı',d='Ajanına cüzdanını değil, günlük sınırı olan bir anahtar ver. Sınırları biz uygularız, ajanın aşamaz.',
lead='Ajanına cüzdanını değil, sınırı olan bir anahtar ver. Sınırlara para alınırken biz bakarız; biri ajanını kandırsa bile aşamaz.',
nas='Nasıl çalışır',n=['Bir kez küçük bir bakiye yükle. Sana bir sahip anahtarı verilir. Onu kimseye verme.','Burada harçlık anahtarı oluştur: günde ne kadar, çağrı başına ne kadar, hangi hizmetler.','Ajanına yalnız bu anahtarı ver. Cüzdana ihtiyacı yok, hiçbir şey imzalamaz.'],
yuk='Sahip anahtarın yok mu? <a href="/pages/help.html#pay">Ödeme ve yardım sayfasına bak (İngilizce)</a>.',ak='Sahip anahtarın',aks='agk_ ile başlar. Yalnız bu sekmede durur, kapatınca unutulur.',gir='Anahtarlarımı göster',bak='Bakiye',cik='Anahtarı unut',
bek='Onayını bekleyenler',evet='Bir kez izin ver',hay='Reddet',kl='Harçlık anahtarların',yok='Henüz harçlık anahtarın yok. İlkini aşağıdan oluştur.',yeni='Yeni anahtar oluştur',ad='Ad',ads='Hangi ajan olduğunu bilmen için.',gun='Günde en çok, dolar',cag='Çağrı başına en çok, dolar',cags='Boş bırakırsan günlük sınırla aynı olur.',top='Toplam en çok, dolar',tops='İsteğe bağlı.',sor='Şunun üstünde bana sor, dolar',sors='İsteğe bağlı. Daha pahalı çağrılar burada izin verene kadar bekler.',kac='Kaç gün geçerli',hiz='Hizmetler',hizs='Boş bırakırsan hepsi. Ya da her satıra bir adres yaz: /web/read ya da /base/* gibi',yap='Anahtarı oluştur',
hz='Yeni anahtarın',hzs='Bir kez gösterilir. Ajanına bunu ver, sahip anahtarını verme.',kop='Ajana verilecek metni kopyala',kopo='Kopyalandı',dur='Durdur',dev='Devam ettir',sil='Sil',sil2='Silmek için bir daha bas',bug='bugün',toplam='toplam',hep='bütün hizmetler',bit='bitiş',cagb='çağrı başına',ustu='şunun üstünde sorar:',D={'active':'açık','paused':'durduruldu','ended':'süresi doldu'},
har='Harcananlar',harb='Son 30 günde harcama yok.',cagri='çağrı',bil='Bilmen iyi olur',b=['Başarısız çağrı para almaz.','Harçlık anahtarı başkasının eline geçerse kayıp, kalan sınırla sınırlıdır. Buradan hemen durdurabilirsin.','Aynı istek üst üste gelirse döngü sayılır ve durdurulur.','Yalnız bakiye kabul eden kendi hizmetlerimizde geçer, başka satıcıların dükkânlarında geçmez.','Bakiye önceden yüklenir ve geri çekilemez; bu yüzden az yükle.','Sınırlar zararı küçük tutar. Alımın akıllıca olup olmadığını söylemez.'],
yuks='Yükleniyor.',hata='Olmadı: ',bag='Şu an bağlantı yok. Bir dakika sonra yeniden dene.',kotu='Bu anahtar çalışmıyor. Tamamını kopyaladığından emin ol.',tamam='Tamam.')
JS=r'''(function(){var K="@K@",T=@T@,$=function(x){return document.getElementById(x)},key="";
function el(t,m,c){var e=document.createElement(t);if(m!==undefined)e.textContent=m;if(c)e.className=c;return e}
function p(n){return "$"+(Math.round(n*1e6)/1e6).toString()}
function yolla(b){return fetch(K+"/pay/allowance",{method:"POST",headers:{"content-type":"application/json","AGI-KEY":key},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw{s:r.status,m:j.error,k:j.code};return j})})}
function hata(e){return e&&(e.s===401||e.k==="no_balance"&&0)?T.kotu:e&&e.m?T.hata+e.m:T.bag}
function dg(m,f,s){var b=el("button",m,s?"sade":"");b.type="button";b.onclick=function(){b.disabled=true;f(b)};return b}
function iste(b){$("dur").textContent=T.yuks;return yolla(b).then(function(){$("dur").textContent=T.tamam;return ciz()}).catch(function(e){$("dur").textContent=hata(e);ciz()})}
function ciz(){return Promise.all([yolla({action:"list"}),yolla({action:"statement"})]).then(function(R){var j=R[0],h=R[1];$("giris").hidden=true;$("panel").hidden=false;$("bak").textContent=T.bak+": "+p(j.balanceUsd);
 var o=$("bek");o.textContent="";$("bekb").hidden=!j.waitingForYou.length;j.waitingForYou.forEach(function(w){var l=el("li"),a=el("div");a.append(el("b",w.name+": "+w.service),el("span",p(w.priceUsd)));l.append(a,dg(T.evet,function(){iste({action:"approve",id:w.request})}),dg(T.hay,function(){iste({action:"refuse",id:w.request})},1));o.append(l)});
 var k=$("kl");k.textContent="";if(!j.keys.length)k.append(el("li",T.yok));j.keys.forEach(function(x){var l=el("li"),a=el("div");a.append(el("b",x.name+" ("+(T.D[x.status]||x.status)+")"),el("span",p(x.spentTodayUsd)+" / "+p(x.perDayUsd)+" "+T.bug+", "+p(x.spentUsd)+(x.totalUsd?" / "+p(x.totalUsd):"")+" "+T.toplam),el("span",T.cagb+" "+p(x.perCallUsd)+(x.askMeAboveUsd?", "+T.ustu+" "+p(x.askMeAboveUsd):"")+", "+(Array.isArray(x.services)?x.services.join(", "):T.hep)+", "+T.bit+" "+new Date(x.endsAt).toLocaleDateString(document.documentElement.lang==="tr"?"tr-TR":"en-GB")));l.append(a);if(x.status!=="ended")l.append(dg(x.status==="paused"?T.dev:T.dur,function(){iste({action:x.status==="paused"?"resume":"pause",id:x.id})},1));var e=0;l.append(dg(T.sil,function(b){if(!e){e=1;b.disabled=false;b.textContent=T.sil2;return}iste({action:"remove",id:x.id})},1));k.append(l)});
 var s=$("har");s.textContent="";if(!h.byService.length)s.append(el("li",T.harb));h.byService.forEach(function(x){var l=el("li"),a=el("div");a.append(el("b",x.service),el("span",x.calls+" "+T.cagri+", "+p(x.usd)));l.append(a);s.append(l)})})}
$("giris").onsubmit=function(e){e.preventDefault();key=$("ana").value.trim();if(!/^agk_[0-9a-f]{64}$/.test(key)){$("not").textContent=T.kotu;return}$("not").textContent=T.yuks;ciz().then(function(){$("not").textContent="";$("ana").value="";$("pb").focus()}).catch(function(x){key="";$("panel").hidden=true;$("giris").hidden=false;$("not").textContent=hata(x)})};
$("cik").onclick=function(){key="";location.reload()};
$("form").onsubmit=function(e){e.preventDefault();var g={name:$("ad").value,perDayUsd:Number($("gun").value.replace(",","."))},S={cag:"perCallUsd",top:"totalUsd",sor:"askMeAboveUsd",kac:"days"};Object.keys(S).forEach(function(k){var v=$(k).value.trim().replace(",",".");if(v)g[S[k]]=Number(v)});var h=$("hiz").value.split(/[\n,]+/).map(function(x){return x.trim()}).filter(Boolean);if(h.length)g.services=h;$("yap").disabled=true;$("not2").textContent=T.yuks;
 yolla(g).then(function(j){$("yeni").hidden=false;$("anahtar").textContent=j.key;$("metin").textContent=j.giveToYourAgent;$("not2").textContent="";$("form").reset();$("yb").focus();return ciz()}).catch(function(x){$("not2").textContent=hata(x)}).then(function(){$("yap").disabled=false})};
$("kop").onclick=function(){var b=this;navigator.clipboard.writeText($("metin").textContent).then(function(){b.textContent=T.kopo;setTimeout(function(){b.textContent=T.kop},1600)},function(){getSelection().selectAllChildren($("metin"))})};
})();'''
def uret(T):
    A='https://agichainai.com/pages/'; css=re.search(r'<style>(.*?)</style>',open('pages/join.html').read(),re.S).group(1)
    css+='.hl{list-style:none;padding:0;margin:14px 0 0;max-width:640px}.hl li{border-top:1px solid var(--bd);padding:14px 0;display:flex;flex-wrap:wrap;gap:10px;align-items:center}.hl li>div{flex:1 1 300px;min-width:0;overflow-wrap:anywhere}.hl b,.hl span{display:block}.hl span{color:var(--mut);font-size:16px}.hl button{margin:0;padding:9px 14px;font-size:16px}.ik2{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}@media(max-width:560px){.ik2{grid-template-columns:1fr}}#yeni pre{white-space:pre-wrap;overflow-wrap:anywhere}\n'
    a=lambda i,m,k='',ek='':f'<div><label class="alan" for="{i}">{m}'+(f' <small>{k}</small>' if k else '')+f'</label><input type="text" id="{i}" autocomplete="off" {ek}></div>'
    s=f'''<!DOCTYPE html>
<html lang="{T['l']}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{T['t']} | AGIChainAI</title>
<meta name="description" content="{T['d']}">
<meta name="robots" content="index, follow"><meta name="referrer" content="no-referrer"><link rel="canonical" href="{A}{T['f']}.html"><link rel="alternate" hreflang="en" href="{A}allowance.html"><link rel="alternate" hreflang="tr" href="{A}harclik.html">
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
<h2>{T['nas']}</h2>
<ol class="r">{''.join(f'<li>{x}</li>' for x in T['n'])}</ol>
<p>{T['yuk']}</p>
<form id="giris"><label class="alan" for="ana">{T['ak']} <small>{T['aks']}</small></label><input type="password" id="ana" autocomplete="off" required><button>{T['gir']}</button><p id="not" role="status"></p></form>
<section id="panel" hidden>
<h2 id="pb" tabindex="-1"><span id="bak"></span></h2>
<p id="dur" role="status"></p>
<div id="bekb" hidden><h3>{T['bek']}</h3><ul class="hl" id="bek"></ul></div>
<h3>{T['kl']}</h3><ul class="hl" id="kl"></ul>
<div id="yeni" hidden><h3 id="yb" tabindex="-1">{T['hz']}</h3><p>{T['hzs']}</p><pre><code id="anahtar"></code></pre><pre><code id="metin"></code></pre><button type="button" id="kop">{T['kop']}</button></div>
<h3>{T['yeni']}</h3>
<form id="form"><div class="ik2">{a('ad',T['ad'],T['ads'],'maxlength="40"')}{a('gun',T['gun'],'','inputmode="decimal" required value="1"')}{a('cag',T['cag'],T['cags'],'inputmode="decimal"')}{a('top',T['top'],T['tops'],'inputmode="decimal"')}{a('sor',T['sor'],T['sors'],'inputmode="decimal"')}{a('kac',T['kac'],'','inputmode="decimal" value="30"')}</div>
<label class="alan" for="hiz">{T['hiz']} <small>{T['hizs']}</small></label><textarea id="hiz"></textarea><button id="yap">{T['yap']}</button><p id="not2" role="status"></p></form>
<h3>{T['har']}</h3><ul class="hl" id="har"></ul>
<p><button class="sade" type="button" id="cik">{T['cik']}</button></p>
</section>
<h2>{T['bil']}</h2>
<ul class="r">{''.join(f'<li>{x}</li>' for x in T['b'])}</ul>
<p><code>GET {K}/pay/allowance</code></p>
</main>
<footer></footer>
<script>
{JS.replace('@K@',K).replace('@T@',json.dumps({k:T[k] for k in 'kotu hata bag yuks tamam bak evet hay yok D bug toplam cagb ustu hep bit dev dur sil sil2 harb cagri kop kopo'.split()},ensure_ascii=False).replace('<','\\u003c'))}
</script>
</body>
</html>
'''
    f=f"pages/{T['f']}.html"; open(f,'w').write(s); kabuk.uygula(f); return f
if __name__=='__main__': print(uret(EN),uret(TR))

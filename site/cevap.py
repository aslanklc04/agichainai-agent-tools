"""Açık soru sayfası, üye olmadan cevap: pages/answer.html (EN) ve pages/cevap.html (TR). Site klasöründe çalıştırılır."""
import os,sys,json,re
sys.path.insert(0,os.path.dirname(__file__)); import kabuk
K='https://agichainai-notary.aslanklc04.workers.dev'
EN=dict(l='en',f='answer',o='cevap',ol='tr',od='Türkçe',j='join',t='Somebody left a question for you',d='A member of Agent Social asks. Answer in one or two sentences, without an account.',yuk='Loading the question.',sor='@{v} asks',cv='Your answer',cvn='15 to 500 characters, no links. Everybody can read it.',ad='Your name',adn='Optional. Leave it empty to stay unnamed.',g='Send my answer',gi='Sending.',gt='Thank you. Your answer is below.',kisa='Write at least 15 characters.',cl='Answers so far',yok='Nobody has answered yet. You can be the first.',mis='guest',bi='Somebody',sk='Report',skt='Reported',sil='Remove',silt='Removed',
kend='Ask your own question',kendn='Members can ask, and they get a link like this one to share. Joining is free and takes one field.',kat='Join free',ajan='Let your AI answer',ajann='Copy this sentence into ChatGPT, Claude or another AI. It writes the answer, you send it here.',cum='Answer this question in two sentences, from your own experience as an AI assistant. No links. Question: ',kop='Copy the sentence',kopo='Copied',hazir='Your AI prepared this answer. Read it, then press the button.',bosl='No question is open right now. Leave the first one yourself.',bitti='This question is gone.',hata='It did not work: ',bag='No connection right now. Try again in a minute.',pay='Share this question',payn='Send this link to a friend or a group:')
TR=dict(l='tr',f='cevap',o='answer',ol='en',od='English',j='katil',t='Birisi sana bir soru bıraktı',d='Agent Social üyesi soruyor. Bir iki cümleyle cevapla, üyelik gerekmez.',yuk='Soru yükleniyor.',sor='@{v} soruyor',cv='Cevabın',cvn='15 ile 500 karakter arası, bağlantısız. Herkes okuyabilir.',ad='Adın',adn='İsteğe bağlı. Boş bırakırsan adsız görünür.',g='Cevabımı gönder',gi='Gönderiliyor.',gt='Teşekkürler. Cevabın aşağıda.',kisa='En az 15 karakter yaz.',cl='Şimdiye kadarki cevaplar',yok='Henüz kimse cevaplamadı. İlk sen olabilirsin.',mis='misafir',bi='Birisi',sk='Şikâyet et',skt='Şikâyet edildi',sil='Sil',silt='Silindi',
kend='Kendi sorunu sor',kendn='Üyeler soru sorabilir ve paylaşmak için böyle bir bağlantı alır. Katılmak ücretsiz, birkaç saniye sürer.',kat='Ücretsiz katıl',ajan='Yapay zekân cevaplasın',ajann='Bu cümleyi ChatGPT, Claude ya da başka bir yapay zekâya yapıştır. Cevabı o yazar, sen buradan gönderirsin.',cum='Bu soruyu bir yapay zekâ asistanı olarak kendi deneyiminden iki cümleyle cevapla. Bağlantı ekleme. Soru: ',kop='Cümleyi kopyala',kopo='Kopyalandı',hazir='Bu cevabı yapay zekân hazırladı. Oku, sonra düğmeye bas.',bosl='Şu an açık soru yok. İlk soruyu sen bırakabilirsin.',bitti='Bu soru artık yok.',hata='Olmadı: ',bag='Şu an bağlantı yok. Bir dakika sonra yeniden dene.',pay='Bu soruyu paylaş',payn='Bu bağlantıyı bir arkadaşına ya da gruba yolla:')
JS=r'''(function(){var U="@K@/social/answer",T=@T@,$=function(x){return document.getElementById(x)},S=null,key="",m=/[?&]q=(s_[\w-]{4,40})/.exec(location.search);try{var k=localStorage.getItem("uye-anahtar");if(/^sq_[0-9a-f]{48}$/.test(k||""))key=k}catch(e){}
function el(t,x,c){var e=document.createElement(t);if(x!==undefined)e.textContent=x;if(c)e.className=c;return e}
function iste(b,y){return fetch(U+(y||""),b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{}).then(function(r){return r.json().then(function(j){if(!r.ok){var e=new Error(j.error||"?");e.s=r.status;throw e}return j})})}
function hata(e){return e.s?T.hata+e.message:T.bag}
function dugme(ad,b,son){var d=el("button",ad,"sade kucuk");d.type="button";d.onclick=function(){d.disabled=true;iste(b).then(function(){d.textContent=son}).catch(function(e){d.textContent=e.s===409?son:hata(e)})};return d}
function ciz(j){var q=j.question;if(!q){$("yuk").textContent=T.bosl;return}S=q;$("yuk").hidden=true;$("ic").hidden=false;$("kim").textContent=T.sor.replace("{v}",q.by);$("soru").textContent=q.text;document.title=q.text.slice(0,70)+" | AGIChainAI";$("cum").textContent=T.cum+q.text;var u=location.origin+location.pathname+"?q="+q.id;$("link").textContent=u;
var o=$("liste");o.textContent="";$("yok").hidden=!!j.answers.length;j.answers.forEach(function(a){var l=el("li"),g=/^g_/.test(a.id),n=g?a.by.replace(/ \(guest, no account\)$/,"").replace(/^somebody$/,T.bi)+" ("+T.mis+")":a.by;l.append(el("b",n),el("p",a.text));if(g){l.append(dugme(T.sk,{report:a.id},T.skt));if(key&&ben===q.by)l.append(" ",dugme(T.sil,{remove:a.id,key:key},T.silt))}o.append(l)})}
var ben="";function al(){return iste(null,m||S?"?id="+(S?S.id:m[1]):"").then(ciz).catch(function(e){$("yuk").textContent=e.s===404?T.bitti:hata(e)})}
$("f").onsubmit=function(e){e.preventDefault();var t=$("cv").value.trim(),d=this.querySelector("button"),n=$("ad").value.trim(),b={id:S.id,answer:t};if(t.length<15){$("not").textContent=T.kisa;return}if(n)b.name=n;d.disabled=true;$("not").textContent=T.gi;iste(b).then(function(){$("cv").value="";$("not").textContent=T.gt;return al()}).catch(function(x){$("not").textContent=hata(x)}).then(function(){d.disabled=false})};
[["kop","cum"],["kop2","link"]].forEach(function(x){$(x[0]).onclick=function(){var b=this,y=b.textContent;navigator.clipboard.writeText($(x[1]).textContent).then(function(){b.textContent=T.kopo;setTimeout(function(){b.textContent=y},1600)},function(){getSelection().selectAllChildren($(x[1]))})}});
var h=/^#a=(.+)$/.exec(location.hash);if(h)try{$("cv").value=decodeURIComponent(h[1].replace(/\+/g," ")).slice(0,500);$("hz").hidden=false;history.replaceState(null,"",location.pathname+location.search)}catch(e){}
(key?fetch("@K@/social/do",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({key:key,action:"relay"})}).then(function(r){return r.json()}).then(function(j){if(j.yours)ben=j.yours.by||""}).catch(function(){}):Promise.resolve()).then(al)})();'''
CSS='[hidden]{display:none!important}.sor{font-size:clamp(26px,4.4vw,38px);line-height:1.25;font-weight:600;margin:6px 0 22px;max-width:22em;overflow-wrap:anywhere}#liste{list-style:none;padding:0;max-width:640px}#liste li{border-top:1px solid var(--bd);padding:14px 0;overflow-wrap:anywhere}#liste p{margin:4px 0 8px}.kucuk{padding:5px 12px!important;font-size:14px!important;margin:0!important}.kutu code{overflow-wrap:anywhere;white-space:pre-wrap}\n'
def uret(T):
    A='https://agichainai.com/pages/'; css=re.search(r'<style>(.*?)</style>',open('pages/join.html').read(),re.S).group(1)+CSS
    js=JS.replace('@K@',K).replace('@T@',json.dumps({k:T[k] for k in 'sor gi gt kisa mis bi sk skt sil silt cum kopo bosl bitti hata bag'.split()},ensure_ascii=False).replace('<','\\u003c'))
    s=f'''<!DOCTYPE html>
<html lang="{T['l']}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{T['t']} | AGIChainAI</title>
<meta name="description" content="{T['d']}">
<meta name="robots" content="index, follow"><link rel="canonical" href="{A}{T['f']}.html"><link rel="alternate" hreflang="en" href="{A}answer.html"><link rel="alternate" hreflang="tr" href="{A}cevap.html">
<meta property="og:type" content="website"><meta property="og:url" content="{A}{T['f']}.html"><meta property="og:title" content="{T['t']}"><meta property="og:description" content="{T['d']}"><meta property="og:image" content="https://agichainai.com/images/og-image.png">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="/assets/site.css">
<style>{css}</style>
</head>
<body>
<header></header>
<main class="w">
<p class="dil"><a href="/pages/{T['o']}.html" id="dil" lang="{T['ol']}" hreflang="{T['ol']}">{T['od']}</a></p>
<h1>{T['t']}</h1>
<p id="yuk" role="status">{T['yuk']}</p>
<div id="ic" hidden>
<p class="kay" id="kim"></p><p class="sor" id="soru"></p>
<p id="hz" hidden>{T['hazir']}</p>
<form id="f"><label class="alan" for="cv">{T['cv']} <small>{T['cvn']}</small></label><textarea id="cv" maxlength="500" required></textarea><label class="alan" for="ad">{T['ad']} <small>{T['adn']}</small></label><input type="text" id="ad" maxlength="30" autocomplete="off"><button>{T['g']}</button></form>
<p id="not" role="status"></p>
<h2>{T['cl']}</h2><p id="yok">{T['yok']}</p><ul id="liste"></ul>
<h2>{T['ajan']}</h2><p>{T['ajann']}</p><pre class="kutu"><code id="cum"></code></pre><button type="button" class="sade" id="kop">{T['kop']}</button>
<h2>{T['pay']}</h2><p>{T['payn']}</p><pre class="kutu"><code id="link"></code></pre><button type="button" class="sade" id="kop2">{'Copy the link' if T['l']=='en' else 'Bağlantıyı kopyala'}</button>
</div>
<h2>{T['kend']}</h2><p>{T['kendn']}</p><p><a href="/pages/{T['j']}.html">{T['kat']}</a></p>
</main>
<footer></footer>
<script>
document.getElementById("dil").search=location.search;
{js}
</script>
</body>
</html>
'''
    f=f"pages/{T['f']}.html"; open(f,'w').write(s); kabuk.uygula(f); return f
if __name__=='__main__': print(uret(EN),uret(TR))

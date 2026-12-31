"""Herkes için ücretsiz token kontrolü: pages/check.html (EN) ve pages/token-kontrol.html (TR). Site klasöründe çalıştırılır."""
import os,sys,json,re
sys.path.insert(0,os.path.dirname(__file__)); import kabuk,sozluk
K='https://agichainai-notary.aslanklc04.workers.dev'
EN=dict(l='en',i=0,f='check',o='token-kontrol',od='Türkçe',ol='tr',t='Base token checker: can it be sold, can the liquidity be pulled',h='Check a Base token before you buy',d='Paste a token address on Base. We test a buy and a sale, look for taxes and owner powers and say how much money is really in the pool. Free, no wallet needed.',
lead='Paste the address. We test a buy and a sale on the blockchain and tell you in plain words what we found. Free, without a wallet or an account.',
al='Token address on Base',als='It starts with 0x and has 42 characters. A link that contains it works too.',git='Check the token',orn='Try an example:',bek='Testing a buy and a sale. This takes a few seconds.',
v={'SAFE':['No warning sign found','The test buy and sale worked, and we found no large risk. That is not a promise: things can change after this check.'],'CAUTION':['Be careful','The points below can cost you money. Read them before you buy.'],'DANGER':['Dangerous','We found something that usually ends in a loss.'],'UNVERIFIED':['We cannot tell','We could not test this token, so we do not call it safe.']},
sat='Can it be sold?',ev='Yes, our test sale worked',ha='No',bl='We could not test it',kes='Taken when you sell',yok='Nothing',hav='Money in the pool',ham='A trade of about ${v} already moves the price by 2%.',yas='Age',y30='Older than 30 days',gun='{v} days',bul='What we found',temiz='No warning sign.',pay='Copy a link to this result',payo='Copied',
sim='Next steps',s1='See exactly how much of the liquidity is locked',s2='Need a deeper look at one token? We make a file with its holders, the lock and real sell amounts.',s3='Token file',yan='Not advice to buy or sell. We can be wrong, and a token can change after the check.',
hAd='This is not a token address. Copy the address that starts with 0x.',hSol='This looks like a Solana token. This page checks Base only.',hLim='You have used today\'s 20 free checks. They start again at midnight UTC.',hBag='No connection right now. Try again in a minute.',hOku='The blockchain could not be read right now. Try again in a minute.',
nas='What we look at',n=['We simulate a buy, a transfer and a sale. Nothing is sent and no money moves.','We read the contract: can the owner create tokens, block wallets, stop trading or change the code?','We find the main pool on Uniswap V2, V3 and V4, Aerodrome or PancakeSwap and measure how much money it takes to move the price.','We look who can take the liquidity out.'],
sss=[('Is a token with "No warning sign found" safe?','No check can promise that. It means that buying and selling worked at that moment and that we saw no large risk.'),('Why is a well-known token marked "Be careful"?','Often because its owner can still create tokens or change the code. That can be normal for a company token, but you should know it.'),('What does a low amount of money in the pool mean?','You may see a price, but you cannot sell a normal amount at that price. It falls with every sale.'),('What happens to the address I enter?','It goes to our server and from there to public Base servers, only to answer you. We do not store it.')],ssb='Questions',tok='Tokens we measured')
TR=dict(l='tr',i=1,f='token-kontrol',o='check',od='English',ol='en',t='Base token kontrolü: satılabiliyor mu, likidite çekilebilir mi',h='Base tokenını almadan önce kontrol et',d='Base ağındaki token adresini yapıştır. Alış ve satışı deneriz, kesintilere ve sahibinin yetkilerine bakarız, havuzda gerçekte ne kadar para olduğunu söyleriz. Ücretsiz, cüzdan gerekmez.',
lead='Adresi yapıştır. Alış ve satışı zincir üzerinde deneyip ne bulduğumuzu sade bir dille yazarız. Ücretsiz; cüzdan ya da hesap gerekmez.',
al='Base ağındaki token adresi',als='0x ile başlar ve 42 karakterdir. İçinde adres geçen bir bağlantı da olur.',git='Tokenı kontrol et',orn='Örnek dene:',bek='Alış ve satış deneniyor. Birkaç saniye sürer.',
v={'SAFE':['Uyarı bulmadık','Deneme alışı ve satışı oldu, büyük bir risk görmedik. Bu bir söz değildir: kontrolden sonra durum değişebilir.'],'CAUTION':['Dikkatli ol','Aşağıdakiler sana para kaybettirebilir. Almadan önce oku.'],'DANGER':['Tehlikeli','Genellikle kayıpla biten bir şey bulduk.'],'UNVERIFIED':['Söyleyemiyoruz','Bu tokenı deneyemedik, bu yüzden güvenli demiyoruz.']},
sat='Satılabiliyor mu?',ev='Evet, deneme satışımız oldu',ha='Hayır',bl='Deneyemedik',kes='Satarken kesilen',yok='Yok',hav='Havuzdaki para',ham='Yaklaşık {v} $ değerinde işlem fiyatı şimdiden %2 oynatıyor.',yas='Yaşı',y30='30 günden eski',gun='{v} gün',bul='Bulduklarımız',temiz='Uyarı yok.',pay='Bu sonucun bağlantısını kopyala',payo='Kopyalandı',
sim='Sonraki adım',s1='Likiditenin tam olarak ne kadarının kilitli olduğunu gör',s2='Bir tokena daha derin bakmak mı istiyorsun? Sahiplerini, kilidini ve gerçekte ne kadar satılabileceğini anlatan bir dosya hazırlarız.',s3='Token dosyası',yan='Al ya da sat tavsiyesi değildir. Yanılabiliriz; token kontrolden sonra değişebilir.',
hAd='Bu bir token adresi değil. 0x ile başlayan adresi kopyala.',hSol='Bu bir Solana tokenına benziyor. Bu sayfa yalnız Base ağına bakar.',hLim='Bugünkü 20 ücretsiz kontrolünü kullandın. Türkiye saatiyle 03.00\'te yenilenir.',hBag='Şu an bağlantı yok. Bir dakika sonra yeniden dene.',hOku='Zincir şu an okunamadı. Bir dakika sonra yeniden dene.',
nas='Nelere bakıyoruz',n=['Alış, transfer ve satışı taklit ederiz. Hiçbir şey gönderilmez, para hareket etmez.','Sözleşmeyi okuruz: sahibi token üretebilir, cüzdan engelleyebilir, alım satımı durdurabilir ya da kodu değiştirebilir mi?','Uniswap V2, V3 ve V4, Aerodrome ya da PancakeSwap üzerindeki ana havuzu bulur, fiyatı oynatmak için ne kadar para gerektiğini ölçeriz.','Likiditeyi kimin çekebileceğine bakarız.'],
sss=[('"Uyarı bulmadık" yazan token güvenli midir?','Hiçbir kontrol bunun sözünü veremez. O anda alış ve satışın olduğu ve büyük bir risk görmediğimiz anlamına gelir.'),('Tanınmış bir tokena neden "Dikkatli ol" diyorsunuz?','Çoğu zaman sahibi hâlâ token üretebildiği ya da kodu değiştirebildiği için. Bir şirket tokenında bu olağan olabilir ama bilmen gerekir.'),('Havuzda az para olması ne demek?','Bir fiyat görürsün ama normal bir miktarı o fiyata satamazsın. Her satışta fiyat düşer.'),('Yazdığım adrese ne oluyor?','Yalnız sana cevap vermek için sunucumuza, oradan da herkese açık Base sunucularına gider. Saklamayız.')],ssb='Sorular',tok='Ölçtüğümüz tokenlar')
JS=r'''(function(){var T=@T@,R=@R@,B=@B@,$=function(x){return document.getElementById(x)},son="";
function el(t,m,c){var e=document.createElement(t);if(m!==undefined)e.textContent=m;if(c)e.className=c;return e}
function sat(a,b){var r=el("tr");r.append(el("th",a),el("td",b));return r}
function kontrol(ham){var m=String(ham).match(/0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/),n=$("not");if(!m){n.textContent=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(ham).trim())?T.hSol:T.hAd;$("t").focus();return}
var a=m[0];n.textContent=T.bek;$("git").disabled=true;$("son").hidden=true;fetch("@K@/token-check/lite?token="+a).then(function(r){return r.json().then(function(j){return{s:r.status,j:j}})}).then(function(x){var j=x.j;if(x.s!==200){n.textContent=x.s===429?T.hLim:x.s>=500?T.hOku:/Solana/.test(j.error||"")?T.hSol:T.hAd;return}
n.textContent="";son=location.origin+location.pathname+"?token="+a;try{history.replaceState(null,"","?token="+a)}catch(e){}var v=T.v[j.verdict]||T.v.UNVERIFIED;$("ad").textContent=(j.token.symbol||"")+(j.token.name&&j.token.name!==j.token.symbol?" ("+j.token.name+")":"");$("hk").textContent=v[0];$("hk").className="hk "+j.verdict;$("ha").textContent=v[1];
var t=$("tb");t.textContent="";t.append(sat(T.sat,j.honeypot===null?T.bl:j.honeypot?T.ha:T.ev));if(j.sellTaxPct!==null)t.append(sat(T.kes,j.sellTaxPct?j.sellTaxPct+"%":T.yok));if(j.mainPool&&typeof j.mainPool.usdToMovePrice2Pct==="number")t.append(sat(T.hav,T.ham.replace("{v}",Math.max(0.01,j.mainPool.usdToMovePrice2Pct)>=100?Math.round(j.mainPool.usdToMovePrice2Pct).toLocaleString(document.documentElement.lang):Math.max(0.01,j.mainPool.usdToMovePrice2Pct))));if(j.age)t.append(sat(T.yas,j.age.olderThan30Days?T.y30:j.age.days!==null&&j.age.days!==undefined?T.gun.replace("{v}",j.age.days):T.bl));
var u=$("rl");u.textContent="";var L=(j.risks||[]).slice().sort(function(p,q){return(B.indexOf(q)>=0)-(B.indexOf(p)>=0)});if(!L.length)u.append(el("li",T.temiz));L.forEach(function(k){u.append(el("li",R[k]||k))});$("kl").href="/exchange/lp-lock.html?token="+a;$("son").hidden=false;$("sb").focus()}).catch(function(){n.textContent=T.hBag}).then(function(){$("git").disabled=false})}
$("form").onsubmit=function(e){e.preventDefault();kontrol($("t").value)};document.querySelectorAll("[data-t]").forEach(function(b){b.onclick=function(){$("t").value=b.dataset.t;kontrol(b.dataset.t)}});
$("pay").onclick=function(){var b=this;navigator.clipboard.writeText(son).then(function(){b.textContent=T.payo;setTimeout(function(){b.textContent=T.pay},1600)},function(){})};
var q=new URLSearchParams(location.search).get("token");if(q){$("t").value=q;kontrol(q)}
})();'''
CSS='[hidden]{display:none!important}.hk{font-size:30px;font-weight:700;margin:6px 0}.hk.SAFE{color:#0b6b3a}.hk.CAUTION{color:#8a4b00}.hk.DANGER{color:#b3141c}.hk.UNVERIFIED{color:#3d4c66}.tk{border-collapse:collapse;width:100%;max-width:640px;margin:18px 0}.tk th,.tk td{text-align:left;padding:11px 16px 11px 0;border-top:1px solid var(--bd);vertical-align:top;font-weight:400}.tk th{color:var(--mut);width:38%}.ornek{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.ornek button{margin:0;padding:7px 13px;font-size:16px}#son{border-top:3px solid currentColor;margin-top:26px;padding-top:14px}\n'
def uret(T):
    A='https://agichainai.com/pages/'; css=re.search(r'<style>(.*?)</style>',open('pages/join.html').read(),re.S).group(1)+CSS
    R={k:v[T['i']] for k,v in sozluk.K.items()}
    ld=json.dumps({"@context":"https://schema.org","@graph":[{"@type":"WebApplication","name":T['h'],"url":A+T['f']+'.html',"applicationCategory":"FinanceApplication","operatingSystem":"Any","inLanguage":T['l'],"description":T['d'],"offers":{"@type":"Offer","price":"0","priceCurrency":"USD"},"publisher":{"@type":"Organization","name":"AGIChainAI","url":"https://agichainai.com/"}},{"@type":"FAQPage","mainEntity":[{"@type":"Question","name":a,"acceptedAnswer":{"@type":"Answer","text":b}} for a,b in T['sss']]}]},ensure_ascii=False)
    s=f'''<!DOCTYPE html>
<html lang="{T['l']}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{T['t']}</title>
<meta name="description" content="{T['d']}">
<meta name="robots" content="index, follow"><link rel="canonical" href="{A}{T['f']}.html"><link rel="alternate" hreflang="en" href="{A}check.html"><link rel="alternate" hreflang="tr" href="{A}token-kontrol.html">
<meta property="og:type" content="website"><meta property="og:url" content="{A}{T['f']}.html"><meta property="og:title" content="{T['h']}"><meta property="og:description" content="{T['d']}"><meta property="og:image" content="https://agichainai.com/images/og-image.png">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="/assets/site.css">
<script type="application/ld+json">{ld}</script>
<style>{css}</style>
</head>
<body>
<header></header>
<main class="w">
<p class="dil"><a href="/pages/{T['o']}.html" lang="{T['ol']}" hreflang="{T['ol']}">{T['od']}</a></p>
<h1>{T['h']}</h1>
<p class="lead">{T['lead']}</p>
<form id="form"><label class="alan" for="t">{T['al']} <small>{T['als']}</small></label><input type="text" id="t" autocomplete="off" spellcheck="false" placeholder="0x…"><button id="git">{T['git']}</button><p class="ornek"><span>{T['orn']}</span> <button type="button" class="sade" data-t="0x532f27101965dd16442E59d40670FaF5eBB142E4">BRETT</button><button type="button" class="sade" data-t="0x940181a94A35A4569E4529A3CDfB74e38FD98631">AERO</button><button type="button" class="sade" data-t="0x77c444d787400be0DCE69626ef1234ce7E0CEE80">AGI</button></p><p id="not" role="status"></p></form>
<section id="son" hidden><h2 id="sb" tabindex="-1"><span id="ad"></span></h2><p id="hk" class="hk"></p><p id="ha"></p><table class="tk"><tbody id="tb"></tbody></table><h3>{T['bul']}</h3><ul class="r" id="rl"></ul><p><button type="button" class="sade" id="pay">{T['pay']}</button></p>
<h3>{T['sim']}</h3><p><a id="kl" href="/exchange/lp-lock.html">{T['s1']}</a></p><p>{T['s2']} <a href="/pages/{'token-dosyasi' if T['i'] else 'token-file'}.html#order">{T['s3']}</a></p><p>{T['yan']}</p></section>
<h2>{T['nas']}</h2><ul class="r">{''.join(f'<li>{x}</li>' for x in T['n'])}</ul>
<!--tokenlar-->
<h2>{T['ssb']}</h2>{''.join(f'<h3>{a}</h3><p>{b}</p>' for a,b in T['sss'])}
</main>
<footer></footer>
<script>
{JS.replace('@K@',K).replace('@R@',json.dumps(R,ensure_ascii=False)).replace('@B@',json.dumps(sorted(sozluk.KOTU))).replace('@T@',json.dumps({k:T[k] for k in 'v sat ev ha bl kes yok hav ham yas y30 gun temiz pay payo bek hAd hSol hLim hBag hOku'.split()},ensure_ascii=False).replace('<','\\u003c'))}
</script>
</body>
</html>
'''
    import tokenlar; s=s.replace('<!--tokenlar-->',tokenlar.liste(T['i']))
    f=f"pages/{T['f']}.html"; open(f,'w').write(s); kabuk.uygula(f); return f
if __name__=='__main__': print(uret(EN),uret(TR))

import re
a=open('pages/arena.html').read();hd=a[a.index('<header>'):a.index('</header>')+9].replace(' aria-current="page"','');ft=a[a.index('<footer>'):a.index('</footer>')+9]
T={'en':dict(f='versus',l='en',title='Versus Video: make a 3D fight video from two names',desc='Type two names, pick the tactics your followers asked for and get a vertical fight video for TikTok, Reels and Shorts. The fight is really computed. Free.',
h1='Versus Video',lead='Type two names. Two robots fight it out in 3D, and you get a video for TikTok, Reels and Shorts. Free.',ad='First side',ad2='Second side',o1='TEA',o2='COFFEE',renk='Color',bas='Headline',basv='Tea or coffee?',tk='Tactics',tka='Optional, up to 3. Best taken from the comments of your followers.',yap='Make the video',yeni='New fight',ind='Download the video',pay='Share',met='Text for your post',kop='Copy',soru='Question at the end',soruv='What should they do in the rematch? Comment a tactic.',imza='Your line at the bottom (empty for none)',
h2='How the series works',ol=['Post the first fight and ask: what should the loser do in the rematch?','Pick the tactics from the comments and press Make the video again.','Post the rematch the next day. Your followers come back to see if their tactic worked.'],gercek='Nobody picks the winner. The tactics become a fight plan, and the fight is computed from it. The better tactic wins more often, not always.',
fh='Without our address',c='Creator',cl=['Our name is gone from the video and the ring','Your own line at the bottom'],b='Business',bl=['Everything in Creator','The fight on your own website: visitors pick a side and watch','Your message, link and a discount code that every visitor gets','A small link to Versus Video stays below the website fight'],gun='30 days, does not renew by itself',al='Get it',
o='Pay',oc='Pay with',ode='Show the address',mik='Amount',adr='Address',not_='The last digits identify your payment, so send exactly this amount from your own wallet, not from an exchange.',tx='Transaction link or number after sending',on='I have paid',kart='Card payment is not available yet. Want it? Write to <a href="mailto:hello@agichainai.com?subject=Versus%20Video%20by%20card">hello@agichainai.com</a>.',once='Make a free video first. The paid one is the same video without our address.',
an='Your key',ana='It holds your plan. Keep it: we do not know your name or e-mail and cannot restore it.',ang='Use this key',st='Fight for your website',sta='Uses the names, colors, headline and tactics from above.',sm='Message after the fight',sk='Discount code (same for everybody)',sl='Link',sd='Button text',sg='Get the code for my site',sh='Paste this into your page',sac='Look at it',
iy='Good to know',il=['The video is made in your browser. Names and videos are not sent to us; only a website fight is stored, because your visitors have to load it.','It works in current versions of Chrome, Edge and Safari. A computer is fastest; a phone may need a minute or two.','Use only names you may use. No insults, no hate, and do not present it as a real event.','The robots and the ring are ours; the video is yours, also for advertising.'],dil='Türkçe',og='Two robots fight in 3D under the names you type'),
'tr':dict(f='versus-tr',l='tr',title='Versus Video: iki isimden 3B dövüş videosu yap',desc='İki isim yaz, takipçilerinin istediği taktiği seç, TikTok, Reels ve Shorts için dikey dövüş videonu al. Dövüş gerçekten hesaplanır. Ücretsiz.',
h1='Versus Video',lead='İki isim yaz. İki robot 3B ringde dövüşsün, TikTok, Reels ve Shorts için videon hazır olsun. Ücretsiz.',ad='Birinci taraf',ad2='İkinci taraf',o1='ÇAY',o2='KAHVE',renk='Renk',bas='Başlık',basv='Çay mı, kahve mi?',tk='Taktik',tka='İsteğe bağlı, en çok 3. En iyisi takipçilerinin yorumlarından seçmek.',yap='Videoyu yap',yeni='Yeni dövüş',ind='Videoyu indir',pay='Paylaş',met='Paylaşım yazısı',kop='Kopyala',soru='Sondaki soru',soruv='Rövanşta ne yapsın? Yoruma taktik yaz.',imza='Alttaki yazın (boş bırakabilirsin)',
h2='Dizi nasıl yürür?',ol=['İlk dövüşü paylaş ve sor: Kaybeden rövanşta ne yapsın?','Yorumlardan taktikleri seç, Videoyu yap düğmesine yeniden bas.','Rövanşı ertesi gün paylaş. Takipçin, verdiği taktik tuttu mu diye geri gelir.'],gercek='Kazananı kimse seçmez. Taktikler dövüş planına dönüşür, dövüş o plandan hesaplanır. İyi taktik daha sık kazanır ama her zaman değil.',
fh='Adresimiz görünmesin',c='İçerik üretici',cl=['Videoda ve ringde adımız yazmaz','Altta kendi yazın'],b='İşletme',bl=['İçerik üretici paketindeki her şey','Dövüş kendi web sitende: ziyaretçi tarafını seçer ve izler','Mesajın, bağlantın ve her ziyaretçiye verilen indirim kodun','Web sitesi dövüşünün altında küçük bir Versus Video bağlantısı kalır'],gun='30 gün, kendiliğinden yenilenmez',al='Satın al',
o='Ödeme',oc='Neyle ödeyeceksin?',ode='Adresi göster',mik='Tutar',adr='Adres',not_='Son haneler ödemeni tanıtır. Tam bu tutarı borsadan değil, kendi cüzdanından gönder.',tx='Gönderdikten sonra işlem bağlantısı ya da numarası',on='Ödedim',kart='Kartla ödeme henüz yok. İstiyorsan yaz: <a href="mailto:hello@agichainai.com?subject=Versus%20Video%20kartla">hello@agichainai.com</a>.',once='Önce ücretsiz bir video yap. Ücretlisi aynı videonun adresimiz yazmayan hali.',
an='Anahtarın',ana='Paketin bu anahtara bağlı. Sakla: adını ve e-postanı bilmiyoruz, kaybolursa geri getiremeyiz.',ang='Bu anahtarı kullan',st='Web siten için dövüş',sta='Yukarıdaki isim, renk, başlık ve taktikleri kullanır.',sm='Dövüşten sonraki mesaj',sk='İndirim kodu (herkese aynı)',sl='Bağlantı',sd='Düğme yazısı',sg='Sitem için kodu al',sh='Bunu sayfana yapıştır',sac='Nasıl göründüğüne bak',
iy='Bilmen gerekenler',il=['Video senin tarayıcında yapılır. İsimler ve videolar bize gelmez; yalnız web sitesi dövüşü saklanır, çünkü ziyaretçilerin onu yüklemesi gerekir.','Chrome, Edge ve Safari\'nin güncel sürümlerinde çalışır. Bilgisayarda en hızlıdır; telefonda bir iki dakika sürebilir.','Yalnız kullanma hakkın olan isimleri yaz. Hakaret ve nefret olmaz, gerçek bir olaymış gibi sunulmaz.','Robotlar ve ring bizim, video senin. Reklamda da kullanabilirsin.'],dil='English',og='Yazdığın isimlerle iki robot 3B ringde dövüşür')}
for k,t in T.items():
    diger='versus-tr' if k=='en' else 'versus'; li=lambda L:''.join('<li>%s</li>'%x for x in L)
    def yan(i): return f'''<fieldset><legend>{t['ad'] if i==0 else t['ad2']}</legend><div class="ar"><input type="text" id="ad{i}" maxlength="14" value="{t['o1'] if i==0 else t['o2']}" aria-label="{t['ad'] if i==0 else t['ad2']}" autocomplete="off"><input type="color" id="renk{i}" value="{'#e8452c' if i==0 else '#b9793f'}" aria-label="{t['renk']}"></div><div class="tks" id="tk{i}" role="group" aria-label="{t['tk']}"></div></fieldset>'''
    h=f'''<!DOCTYPE html>
<html lang="{t['l']}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{t['title']} | AGIChainAI</title>
<meta name="description" content="{t['desc']}">
<meta name="robots" content="index, follow"><link rel="canonical" href="https://agichainai.com/pages/{t['f']}.html">
<link rel="alternate" hreflang="en" href="https://agichainai.com/pages/versus.html"><link rel="alternate" hreflang="tr" href="https://agichainai.com/pages/versus-tr.html">
<meta property="og:type" content="website"><meta property="og:url" content="https://agichainai.com/pages/{t['f']}.html"><meta property="og:title" content="{t['title']}"><meta property="og:description" content="{t['og']}"><meta property="og:image" content="https://agichainai.com/images/robot-arena.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#05070d">
<link rel="stylesheet" href="/assets/site.css">
<style>
.at{{display:grid;grid-template-columns:minmax(0,1fr);gap:26px;margin-top:26px}}@media(min-width:760px){{.at{{grid-template-columns:minmax(0,1fr) 300px}}#onizle{{position:sticky;top:20px;align-self:start}}}}
#tuval{{width:100%;max-width:300px;display:block;margin:auto;aspect-ratio:9/16;background:#05060c;border:1px solid var(--bd);border-radius:10px}}#sahne3{{position:fixed;left:-9999px;top:0;width:720px;height:1280px;border:0;opacity:0;pointer-events:none}}
button,.dg{{font:inherit;font-weight:600;border:0;border-radius:8px;padding:12px 20px;min-height:48px;background:var(--ac);color:#05070d;cursor:pointer;text-decoration:none;display:inline-block}}button.i{{background:none;color:var(--fg);border:1px solid var(--bd)}}button:disabled{{opacity:.45;cursor:default}}button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{{outline:2px solid var(--fg);outline-offset:2px}}
input[type=text],select,textarea{{font:inherit;color:var(--fg);background:var(--card);border:1px solid var(--bd);border-radius:8px;padding:10px 12px;width:100%;min-width:0;min-height:48px}}input[type=color]{{flex:none;width:56px;height:48px;padding:4px;background:var(--card);border:1px solid var(--bd);border-radius:8px}}
fieldset{{border:0;padding:0;margin:0 0 20px;min-width:0}}legend,label{{font-weight:600;padding:0;margin-bottom:4px;display:block}}.ar{{display:flex;gap:8px}}.tks{{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}}button.tk{{background:none;color:var(--fg);border:1px solid var(--bd);padding:8px 13px;min-height:44px;font-weight:500}}button.tk[aria-pressed=true]{{background:var(--fg);color:#05070d}}
.sira{{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}}.alan{{margin-top:16px}}.mut{{color:var(--mut)}}#durum{{min-height:1.6em;margin-top:12px}}[hidden]{{display:none!important}}.kutu{{border:1px solid var(--bd);border-radius:10px;padding:18px;margin-top:20px}}
.fy{{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin-top:16px}}.fy>div{{border:1px solid var(--bd);border-radius:10px;padding:18px;display:flex;flex-direction:column}}.fy h3{{margin:0}}.fy ul{{flex:1;padding-left:20px}}.fy b.f{{font-size:30px}}textarea{{min-height:96px}}
</style>
</head>
<body>
{hd}
<main class="w">
<p style="float:right;margin:0"><a href="/pages/{diger}.html" hreflang="{'tr' if k=='en' else 'en'}">{t['dil']}</a></p>
<h1>{t['h1']}</h1>
<p class="lead">{t['lead']}</p>
<div class="at"><form id="f">
{yan(0)}
{yan(1)}
<p class="mut" style="margin-top:-8px">{t['tka']}</p>
<div class="alan"><label for="baslik">{t['bas']}</label><input type="text" id="baslik" maxlength="40" value="{t['basv']}" autocomplete="off"></div>
<div class="alan"><label for="soru">{t['soru']}</label><input type="text" id="soru" maxlength="90" value="{t['soruv']}" autocomplete="off"></div>
<div class="alan" id="imzaalan" hidden><label for="imza">{t['imza']}</label><input type="text" id="imza" maxlength="40" autocomplete="off"></div>
<div class="sira"><button id="yap">{t['yap']}</button></div><p id="durum" role="status"></p>
<div id="cikti" class="kutu" hidden><div class="sira" style="margin-top:0"><a id="indir" class="dg">{t['ind']}</a><button type="button" id="paylasv" class="i" hidden>{t['pay']}</button><button type="button" id="yeni" class="i">{t['yeni']}</button></div><div class="alan"><label for="yaziv">{t['met']}</label><textarea id="yaziv"></textarea><button type="button" id="kopyav" class="i" style="margin-top:8px">{t['kop']}</button></div></div>
</form><div id="onizle"><canvas id="tuval" width="720" height="1280" role="img" aria-label="{t['h1']}"></canvas></div></div>
<iframe id="sahne3" src="/pages/robot-arena.html#klip" title="" aria-hidden="true" tabindex="-1"></iframe>

<h2>{t['h2']}</h2><ol class="r">{li(t['ol'])}</ol><p>{t['gercek']}</p>

<h2 id="fiyat">{t['fh']}</h2><p>{t['once']}</p><p id="paketim" style="color:var(--ac);font-weight:600" hidden></p>
<div class="fy"><div><h3>{t['c']}</h3><p><b class="f">$4.99</b></p><p class="mut">{t['gun']}</p><ul>{li(t['cl'])}</ul><p><button type="button" data-plan="creator" data-usd="4.99">{t['al']}</button></p></div><div><h3>{t['b']}</h3><p><b class="f">$29</b></p><p class="mut">{t['gun']}</p><ul>{li(t['bl'])}</ul><p><button type="button" data-plan="business" data-usd="29">{t['al']}</button></p></div></div>
<div id="odeme" class="kutu" hidden><h3 style="margin-top:0">{t['o']}: <span id="o-plan"></span></h3><div class="alan"><label for="coin">{t['oc']}</label><select id="coin"><option value="base/USDC">USDC, Base</option><option value="base/ETH">ETH, Base</option><option value="solana/USDC">USDC, Solana</option><option value="solana/SOL">SOL, Solana</option></select></div><div class="sira"><button type="button" id="ode">{t['ode']}</button></div>
<div id="fatura" hidden><p id="f-tutar" style="font-weight:600;overflow-wrap:anywhere"></p><div class="alan"><label for="f-miktar">{t['mik']}</label><div class="ar"><input type="text" id="f-miktar" readonly><button type="button" class="i" data-kopya="f-miktar">{t['kop']}</button></div></div><div class="alan"><label for="f-adres">{t['adr']}</label><div class="ar"><input type="text" id="f-adres" readonly><button type="button" class="i" data-kopya="f-adres">{t['kop']}</button></div></div><p>{t['not_']} <span id="f-not"></span></p><div class="alan"><label for="tx">{t['tx']}</label><input type="text" id="tx" autocomplete="off"></div><div class="sira"><button type="button" id="onayla">{t['on']}</button></div></div>
<p id="o-durum" role="status" style="min-height:1.6em"></p><p class="mut">{t['kart']}</p></div>
<div class="alan"><label for="anahtar">{t['an']}</label><p class="mut" style="margin-top:0">{t['ana']}</p><div class="ar"><input type="text" id="anahtar" autocomplete="off" spellcheck="false" placeholder="agk_"><button type="button" class="i" data-kopya="anahtar">{t['kop']}</button></div><button type="button" id="anahtargir" class="i" style="margin-top:8px">{t['ang']}</button></div>

<section id="site" hidden><h2>{t['st']}</h2><p>{t['sta']}</p><form id="sitef"><div class="alan"><label for="s-mesaj">{t['sm']}</label><input type="text" id="s-mesaj" maxlength="80"></div><div class="alan"><label for="s-kod">{t['sk']}</label><input type="text" id="s-kod" maxlength="24"></div><div class="alan"><label for="s-link">{t['sl']}</label><input type="text" id="s-link" placeholder="https://"></div><div class="alan"><label for="s-dugme">{t['sd']}</label><input type="text" id="s-dugme" maxlength="24"></div><div class="sira"><button>{t['sg']}</button></div><p id="s-durum" role="status"></p></form><div id="s-cikti" hidden><label for="s-html">{t['sh']}</label><textarea id="s-html" readonly></textarea><div class="sira"><button type="button" class="i" data-kopya="s-html">{t['kop']}</button><a id="s-ac" target="_blank" rel="noopener">{t['sac']}</a></div></div></section>

<h2>{t['iy']}</h2><ul class="r">{li(t['il'])}</ul>
</main>
{ft}
<script>(function(){{var q=new URLSearchParams(location.hash.slice(1)),a=(q.get("a")||"").trim().slice(0,14),b=(q.get("b")||"").trim().slice(0,14),e=function(i){{return document.getElementById(i)}};if(!a||!b)return;e("ad0").value=a;e("ad1").value=b;e("baslik").value=(document.documentElement.lang==="tr"?a+" vs "+b:a+" or "+b+"?").slice(0,40)}})();</script>
<script type="module" src="/assets/versus.js"></script>
</body>
</html>
'''
    open(f'pages/{t["f"]}.html','w').write(h)

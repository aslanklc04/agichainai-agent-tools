# Versus Video işletme sayfası (canlı örnekli), İngilizce ve Türkçe. Site klasöründen çalıştırılır.
import re
a=open('pages/arena.html').read();tra=open('pages/tr.html').read()
cek=lambda t:(re.sub(r' aria-current="page"','',t[t.index('<header>'):t.index('</header>')+9]),t[t.index('<footer>'):t.index('</footer>')+9])
T={'en':dict(f='versus-business',d='versus-isletme',dil='Türkçe',v='versus',t='A 3D fight between your products, with your discount code | Versus Video',ds='Customers pick a side, watch a 3D robot fight and get your discount code. For your website, or as a QR code on tables. $29 for 30 days.',
h='Let your products fight for the customer',l='Customers pick a side, watch a short 3D fight and get your discount code. Everybody gets the code, whoever wins.',
b='Try it with your own products',n1='First product',n2='Second product',x1='Latte',x2='Americano',s='Question',sv='Latte or Americano?',m='Message after the fight',mv='Show this at the till.',k='Discount code',kv='COFFEE10',g='Show my fight',fr='Example fight',
w='Where to use it',wl=['<b>In your shop.</b> Print the QR code and put it on tables, at the till or in the window.','<b>On your website.</b> Paste one line of code into any page.','<b>In your posts.</b> Make the video of the same fight and ask your followers which side they are on.'],
p='What it costs',pf='$29 for 30 days',pl=['Up to 10 fights with your names, colors, message and link','QR code for every fight','Videos without our name','It does not renew by itself. When it ends, the fights pause.'],buy='Get the business plan',
o='Good to know',ol=['We do not ask your customers for a name or an e-mail.','The code is the same for everybody, so set its limits in your till or shop system.','No chance is involved: there is no prize draw, and nobody pays to play.','You pay in USDC, ETH or SOL. Card payment is not available yet; write to us if you need it: <a href="mailto:hello@agichainai.com?subject=Versus%20Video%20business">hello@agichainai.com</a>.','A small link to Versus Video stays below the fight.']),
'tr':dict(f='versus-isletme',d='versus-business',dil='English',v='versus-tr',t='Ürünlerin 3B ringde dövüşsün, müşteri indirim kodunu alsın | Versus Video',ds='Müşteri tarafını seçer, 3B robot dövüşünü izler, indirim kodunu alır. Web siten için ya da masada QR kod olarak. 30 günü 29 dolar.',
h='Ürünlerin müşteri için dövüşsün',l='Müşteri tarafını seçer, kısa bir 3B dövüş izler ve indirim kodunu alır. Kim kazanırsa kazansın kodu herkes alır.',
b='Kendi ürünlerinle dene',n1='Birinci ürün',n2='İkinci ürün',x1='Latte',x2='Türk kahvesi',s='Soru',sv='Latte mi, Türk kahvesi mi?',m='Dövüşten sonraki mesaj',mv='Kasada bu ekranı göster.',k='İndirim kodu',kv='KAHVE10',g='Dövüşümü göster',fr='Örnek dövüş',
w='Nerede kullanırsın?',wl=['<b>Dükkânında.</b> QR kodu bastır, masaya, kasaya ya da vitrine koy.','<b>Web sitende.</b> Tek satır kodu istediğin sayfaya yapıştır.','<b>Paylaşımlarında.</b> Aynı dövüşün videosunu yap, takipçine hangi tarafta olduğunu sor.'],
p='Fiyatı',pf='30 gün 29 dolar',pl=['Kendi isim, renk, mesaj ve bağlantınla 10 dövüşe kadar','Her dövüş için QR kod','Adımız yazmayan videolar','Kendiliğinden yenilenmez. Süre bitince dövüşler durur.'],buy='İşletme paketini al',
o='Bilmen gerekenler',ol=['Müşterinden isim ya da e-posta istemeyiz.','Kod herkes için aynıdır. Kullanım sınırını kendi kasanda ya da mağaza sisteminde belirle.','Şansa bağlı ödül ve çekiliş yoktur. Kimse oynamak için para ödemez.','Ödeme USDC, ETH ya da SOL iledir. Kartla ödeme henüz yok, gerekiyorsa bize yaz: <a href="mailto:hello@agichainai.com?subject=Versus%20Video%20isletme">hello@agichainai.com</a>.','Dövüşün altında küçük bir Versus Video bağlantısı kalır.'])}
for L,t in T.items():
    hd,ft=cek(tra if L=='tr' else a); li=lambda x:''.join(f'<li>{i}</li>' for i in x)
    alan=lambda i,e,v,n:f'<label>{e}<input id="{i}" maxlength="{n}" value="{v}" autocomplete="off"></label>'
    open(f'pages/{t["f"]}.html','w').write(f'''<!DOCTYPE html>
<html lang="{L}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{t["t"]}</title>
<meta name="description" content="{t["ds"]}">
<meta name="robots" content="index, follow"><link rel="canonical" href="https://agichainai.com/pages/{t["f"]}.html">
<link rel="alternate" hreflang="en" href="https://agichainai.com/pages/versus-business.html"><link rel="alternate" hreflang="tr" href="https://agichainai.com/pages/versus-isletme.html">
<meta property="og:type" content="website"><meta property="og:url" content="https://agichainai.com/pages/{t["f"]}.html"><meta property="og:title" content="{t["h"]}"><meta property="og:description" content="{t["ds"]}"><meta property="og:image" content="https://agichainai.com/images/robot-arena.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#05070d">
<link rel="stylesheet" href="/assets/site.css">
<style>
.dn{{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:32px;margin-top:32px;align-items:start}}.dn iframe{{width:100%;aspect-ratio:9/16;border:1px solid var(--bd);border-radius:10px;background:#05060c;display:block}}
.dn h2{{margin-top:0}}.dn label{{display:block;margin-top:14px;font-size:15px;color:var(--mut)}}.dn input{{display:block;width:100%;margin-top:4px;padding:12px 14px;font:inherit;color:var(--fg);background:var(--soft);border:1px solid #3a4560;border-radius:8px}}
.bt{{font:inherit;font-weight:600;background:var(--ac);color:#05070d;border:0;border-radius:8px;padding:13px 22px;cursor:pointer;display:inline-block;text-decoration:none;margin-top:20px}}.fy{{font-size:30px;font-weight:700;margin:0}}
@media(max-width:760px){{.dn{{grid-template-columns:minmax(0,1fr)}}.dn iframe{{max-width:340px;margin:auto}}}}
</style>
</head>
<body>
{hd}
<main class="w">
<p style="float:right;margin:0"><a href="/pages/{t["d"]}.html">{t["dil"]}</a></p>
<h1>{t["h"]}</h1>
<p class="lead">{t["l"]}</p>
<div class="dn"><form id="f"><h2>{t["b"]}</h2>
{alan("a",t["n1"],t["x1"],14)}{alan("b",t["n2"],t["x2"],14)}{alan("t",t["s"],t["sv"],40)}{alan("m",t["m"],t["mv"],80)}{alan("c",t["k"],t["kv"],24)}
<button class="bt">{t["g"]}</button></form>
<iframe id="d" title="{t["fr"]}"></iframe></div>

<h2>{t["w"]}</h2><ul class="r">{li(t["wl"])}</ul>
<h2>{t["p"]}</h2><p class="fy">{t["pf"]}</p><ul class="r">{li(t["pl"])}</ul>
<a class="bt" id="al" style="margin-top:6px" href="/pages/{t["v"]}.html#fiyat">{t["buy"]}</a>
<h2>{t["o"]}</h2><ul class="r">{li(t["ol"])}</ul>
</main>
{ft}
<script>
/* What you type stays in your browser: it travels after the # and is not sent to us. */
(function(){{var $=function(i){{return document.getElementById(i)}},n=0;function g(){{var q=new URLSearchParams({{l:"{L}"}});["a","b","t","m","c"].forEach(function(k){{q.set(k,$(k).value.trim())}});var y=$("d").cloneNode();y.src="/pages/robot-arena.html?vs=example#"+q;$("d").replaceWith(y);$("al").href="/pages/{t["v"]}.html#a="+encodeURIComponent($("a").value.trim())+"&b="+encodeURIComponent($("b").value.trim())+"&plan=1"}}
$("f").addEventListener("submit",function(e){{e.preventDefault();g();$("d").scrollIntoView({{block:"center",behavior:"smooth"}})}});g()}})();
</script>
</body>
</html>
''')

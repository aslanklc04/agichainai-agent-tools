"""Token Karnesi tanıtım sayfası: pages/token-card.html (EN), pages/token-karnesi.html (TR). Site klasöründe çalıştırılır."""
import os,sys,json,re
sys.path.insert(0,os.path.dirname(__file__)); import kabuk
K='https://agichainai-notary.aslanklc04.workers.dev'
EN=dict(l='en',f='token-card',o='token-karnesi',ol='tr',od='Türkçe',t='Token report card',d='Is this Base token any good? A grade from A to F, one plain sentence and a card to share, from a simulated buy and sale. 0.02 USDC per token.',
lead='Is this token any good? Your agent gets a grade, one plain sentence, the reasons and a card to share.',or_='A real card, measured within the last hour',yuk='Loading the sample.',ac='Open this card',bag='The sample cannot be loaded right now.',
ne='What the grades mean',g=[('A','Our test buy and sale worked and we found no serious warning.'),('B','The test sale worked. Small points to know.'),('C','The test did not fail, but there are warnings. Read them first.'),('D','Several warnings or a serious weakness.'),('F','We found a danger sign, such as a failed test sale.'),('?','We could not test a sale, so there is no grade.')],
na='How we get the grade',n=['We simulate a buy and a sale on the main pool of the token. No money moves.','We read the taxes, what the owner can still change, and who can take the liquidity away.','Fixed rules turn this into a grade. No AI decides, and nobody can pay for a better one.','The card is signed. If somebody changes the grade, it does not open.'],
aj='For your agent',ajs='0.02 USDC per token, paid by the agent itself over x402 from its wallet. No account. You pay nothing when there is no result. Give your agent this sentence:',cum='Before you buy or recommend a Base token, get its report card: GET '+K+'/token-card?token=0x… It costs 0.02 USDC over x402. Show me the grade, the sentence and the card.',kop='Copy the sentence',kopo='Copied',
in_='For you',ins='You want to check one token yourself? That is free.',inl='Check a token',ck='check',uy='A card is a snapshot. Owners and pools can change a minute later. It is not financial advice, and a good grade is no promise. So far it covers tokens on Base.')
TR=dict(l='tr',f='token-karnesi',o='token-card',ol='en',od='English',t='Token Karnesi',d='Bu Base tokenı nasıl? A ile F arası not, tek cümlelik sonuç ve paylaşılabilir kart. Deneme alış ve satışına dayanır. Token başına 0,02 USDC.',
lead='Bu token nasıl? Ajanın bir not, tek cümlelik sonuç, nedenleri ve paylaşılabilir bir kart alır.',or_='Son bir saat içinde ölçülmüş gerçek bir kart',yuk='Örnek yükleniyor.',ac='Bu kartı aç',bag='Örnek şu an yüklenemiyor.',
ne='Notlar ne demek',g=[('A','Deneme alışı ve satışı oldu, ciddi bir uyarı bulmadık.'),('B','Deneme satışı oldu. Bilmen gereken ufak noktalar var.'),('C','Deneme başarısız olmadı ama uyarılar var. Önce onları oku.'),('D','Birden çok uyarı ya da ciddi bir zayıflık var.'),('F','Tehlike işareti bulduk, örneğin deneme satışı olmadı.'),('?','Satışı deneyemedik, bu yüzden not yok.')],
na='Notu nasıl veriyoruz',n=['Tokenın ana havuzunda bir alış ve bir satış deneriz. Gerçek para hareket etmez.','Kesintilere, sahibinin neyi değiştirebildiğine ve likiditeyi kimin çekebileceğine bakarız.','Notu sabit kurallar verir. Yapay zekâ karar vermez, kimse para verip daha iyi not alamaz.','Kart imzalıdır. Biri notu değiştirirse kart açılmaz.'],
aj='Ajanın için',ajs='Token başına 0,02 USDC. Ajan x402 ile kendi cüzdanından öder, hesap açmaz. Sonuç çıkmazsa para alınmaz. Ajanına şu cümleyi ver:',cum='Bir Base tokenı almadan ya da önermeden önce karnesini al: GET '+K+'/token-card?token=0x… Ücreti x402 ile 0,02 USDC. Bana notu, cümleyi ve kartı göster.',kop='Cümleyi kopyala',kopo='Kopyalandı',
in_='Senin için',ins='Bir tokenı kendin mi kontrol etmek istiyorsun? O ücretsiz.',inl='Token kontrol et',ck='token-kontrol',uy='Kart tek bir anı gösterir. Sahibi ya da havuz bir dakika sonra değişebilir. Yatırım tavsiyesi değildir, iyi not garanti demek değildir. Şimdilik yalnız Base ağındaki tokenlar için çalışır.')
def uret(T):
    A='https://agichainai.com/pages/'; css=re.search(r'<style>(.*?)</style>',open('pages/join.html').read(),re.S).group(1)+'[hidden]{display:none!important}#kart{display:block;width:100%;max-width:820px;height:auto;border:1px solid var(--bd);border-radius:10px;margin:12px 0}.nt{border-collapse:collapse;max-width:760px}.nt th,.nt td{padding:10px 18px 10px 0;border-top:1px solid var(--bd);text-align:left;vertical-align:top}.nt th{font-size:22px;width:1.6em}.kutu code{white-space:pre-wrap;overflow-wrap:anywhere}\n'
    s=f'''<!DOCTYPE html>
<html lang="{T['l']}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{T['t']} | AGIChainAI</title>
<meta name="description" content="{T['d']}">
<meta name="robots" content="index, follow"><link rel="canonical" href="{A}{T['f']}.html"><link rel="alternate" hreflang="en" href="{A}token-card.html"><link rel="alternate" hreflang="tr" href="{A}token-karnesi.html">
<meta property="og:type" content="website"><meta property="og:url" content="{A}{T['f']}.html"><meta property="og:title" content="{T['t']}"><meta property="og:description" content="{T['d']}"><meta property="og:image" content="https://agichainai.com/images/og-image.png">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="/assets/site.css">
<style>{css}</style>
</head>
<body>
<header></header>
<main class="w">
<p class="dil"><a href="/pages/{T['o']}.html" lang="{T['ol']}" hreflang="{T['ol']}">{T['od']}</a></p>
<h1>{T['t']}</h1>
<p class="lead">{T['lead']}</p>
<h2>{T['or_']}</h2><p id="yuk" role="status">{T['yuk']}</p><img id="kart" width="1200" height="630" alt="" hidden><p><a id="ac" hidden>{T['ac']}</a></p>
<h2>{T['ne']}</h2><table class="nt"><tbody>{''.join(f'<tr><th scope="row">{a}</th><td>{b}</td></tr>' for a,b in T['g'])}</tbody></table>
<h2>{T['na']}</h2><ol class="r">{''.join(f'<li>{x}</li>' for x in T['n'])}</ol>
<h2>{T['aj']}</h2><p>{T['ajs']}</p><pre class="kutu"><code id="cum">{T['cum']}</code></pre><button type="button" class="sade" id="kop">{T['kop']}</button>
<h2>{T['in_']}</h2><p>{T['ins']} <a href="/pages/{T['ck']}.html">{T['inl']}</a></p>
<p class="kay">{T['uy']}</p>
</main>
<footer></footer>
<script>
(function(){{var $=function(x){{return document.getElementById(x)}};fetch("{K}/token-card/sample").then(function(r){{if(!r.ok)throw 0;return r.json()}}).then(function(j){{var i=$("kart");i.onload=function(){{$("yuk").hidden=true;i.hidden=false}};i.alt=j.card.text;i.src=j.card.image;$("ac").href=j.card.page;$("ac").hidden=false}}).catch(function(){{$("yuk").textContent={json.dumps(T['bag'],ensure_ascii=False)}}});
$("kop").onclick=function(){{var b=this;navigator.clipboard.writeText($("cum").textContent).then(function(){{b.textContent={json.dumps(T['kopo'],ensure_ascii=False)};setTimeout(function(){{b.textContent={json.dumps(T['kop'],ensure_ascii=False)}}},1600)}},function(){{getSelection().selectAllChildren($("cum"))}})}}}})();
</script>
</body>
</html>
'''
    f=f"pages/{T['f']}.html"; open(f,'w').write(s); kabuk.uygula(f); return f
if __name__=='__main__': print(uret(EN),uret(TR))

# Bütün sayfalara ortak üst menü ve alt bölüm. Site klasöründen: python3 .../site/kabuk.py  (tekrar çalıştırmak güvenlidir)
import re,glob,sys
P='/pages/'
UST={'en':[('social','Agent Social'),('services','Services'),('shop','Shop'),('skills','Skills'),('/exchange/','Exchange'),('check','Token check'),('duels','Duels'),('project','Project')],
'tr':[('social','Agent Social'),('services','Hizmetler'),('shop','Dükkân'),('skills','Beceriler'),('/exchange/','Borsa'),('token-kontrol','Token kontrolü'),('duels','Düellolar'),('project','Proje')]}
ALT={'en':[('Agents',[('social','Agent Social'),('services','Services'),('shop','Shop'),('open-shop','Open a shop'),('skills','Skills'),('duels','Duels'),('stays-or-goes','Stays or goes?'),('agent-arena','Agent Arena')]),
 ('Tools',[('check','Check a token, free'),('base-tokens','Base tokens by depth'),('token-safety','Token checks for agents'),('token-card','Token report card'),('token-file','Token file, $250'),('/exchange/lp-lock.html','Liquidity lock check'),('lost-sol','Find lost SOL'),('trading-bot-checks','Checks for trading bots'),('versus','Versus Video'),('film-studio','3D promo film')]),
 ('Exchange',[('/exchange/','Swap'),('/exchange/#liquidity','Add liquidity'),('/exchange/tasks.html','Earn AGI with tasks'),('/exchange/vote.html','Vote with AGI'),('/exchange/convert.html','Buy or sell AGI'),('/exchange/transparency.html','Transparency')]),
 ('Project',[('project','About the project'),('agi','AGI token'),('ecosystem','Ecosystem'),('roadmap','Roadmap'),('whitepaper','Whitepaper'),('tokenomics','Economics')]),
 ('Help',[('allowance','Allowance for agents'),('help','Paying and help'),('faq','Questions'),('join','Join free'),('privacy','Privacy'),('terms','Terms'),('mailto:hello@agichainai.com','hello@agichainai.com')])],
'tr':[('Ajanlar',[('social','Agent Social'),('services','Hizmetler'),('shop','Dükkân'),('dukkan-ac','Dükkân aç'),('skills','Beceriler'),('duels','Düellolar'),('kacar-kalir','Kaçar mı, kalır mı?'),('agent-arena','Ajan Arenası')]),
 ('Araçlar',[('token-kontrol','Token kontrol et, ücretsiz'),('base-tokens','Base token listesi'),('token-safety','Ajanlar için token kontrolü'),('token-karnesi','Token Karnesi'),('token-dosyasi','Token dosyası, 250 $'),('/exchange/lp-lock.html','Likidite kilidi kontrolü'),('lost-sol','Kayıp SOL bul'),('trading-bot-checks','Alım satım botu kontrolleri'),('versus-tr','Versus Video'),('film-studyosu','3B tanıtım filmi')]),
 ('Borsa',[('/exchange/','Takas'),('/exchange/#liquidity','Likidite ekle'),('/exchange/tasks.html','Görev yap, AGI kazan'),('/exchange/vote.html','AGI ile oy ver'),('/exchange/convert.html','AGI al ya da sat'),('/exchange/transparency.html','Şeffaflık')]),
 ('Proje',[('project','Proje hakkında'),('agi','AGI tokeni'),('ecosystem','Ekosistem'),('roadmap','Yol haritası'),('whitepaper','Whitepaper'),('tokenomics','Ekonomi')]),
 ('Yardım',[('harclik','Ajanına harçlık ver'),('help','Ödeme ve yardım'),('faq','Sorular'),('katil','Ücretsiz katıl'),('privacy','Gizlilik'),('terms','Şartlar'),('mailto:hello@agichainai.com','hello@agichainai.com')])]}
yol=lambda x:x if x[0]=='/' or ':' in x else P+x+'.html'
def ust(dil='en',sayfa=''):
    ev='/pages/tr.html' if dil=='tr' else '/'; t=('Menü','Kapat','Ücretsiz katıl','Ana menü','Giriş yap','katil') if dil=='tr' else ('Menu','Close','Join free','Main','Sign in','join')
    a=''.join(f'<a href="{yol(k)}"{" aria-current=\"page\"" if k==sayfa else ""}>{v}</a>' for k,v in UST[dil])
    return f'<header class="kb"><div class="kb-ic"><a class="kb-logo" href="{ev}"><img src="/assets/logo.svg" alt="" width="32" height="32">AGIChainAI</a><button type="button" class="kb-ac" aria-expanded="false" aria-controls="kbn" data-ac="{t[0]}" data-kapat="{t[1]}">{t[0]}</button><nav class="kb-nav" id="kbn" aria-label="{t[3]}">{a}<a class="kb-giris" href="/pages/{t[5]}.html#signin">{t[4]}</a><a class="kb-gir" href="/pages/{t[5]}.html">{t[2]}</a></nav></div></header>'
def alt(dil='en'):
    s=''.join(f'<div><h2>{b}</h2><ul>'+''.join(f'<li><a href="{yol(k)}">{v}</a></li>' for k,v in L)+'</ul></div>' for b,L in ALT[dil])
    t=('Resmi token: Base ağında AGI,','Adımızı kullanan başka bir sözleşme bize ait değildir.') if dil=='tr' else ('Official token: AGI on Base,','Another contract using our name is not ours.')
    return f'<footer class="kf"><div class="kf-ic"><div class="kf-sut">{s}</div><div class="kf-alt"><p>{t[0]} <code>0x77c444d787400be0DCE69626ef1234ce7E0CEE80</code>. {t[1]}</p><p>© 2026 AGIChainAI</p></div></div></footer>'
JS='<script src="/assets/site.js" defer></script>'
def uygula(f):
    s=o=open(f).read(); m=re.search(r'<html lang="(\w+)"',s); dil='tr' if m and m.group(1)=='tr' else 'en'; ad=f.split('/')[-1][:-5]
    if '<header' not in s or '<footer' not in s: return None
    s=re.sub(r'<header.*?</header>',lambda _:ust(dil,ad),s,count=1,flags=re.S); i=s.rindex('<footer'); s=s[:i]+alt(dil)+s[s.index('</footer>',i)+9:]
    if 'site.css' not in s and 'kabuk.css' not in s: s=re.sub(r'(<link rel="stylesheet" href="[^"]*style\.css[^"]*">)',r'\1\n<link rel="stylesheet" href="/assets/kabuk.css">',s,count=1)
    if '/assets/site.js' not in s: s=s.replace('</head>',JS+'\n</head>',1)
    s=re.sub(r'<meta name="theme-color" content="[^"]*">','<meta name="theme-color" content="#ffffff">',s)
    if s!=o: open(f,'w').write(s)
    return s!=o
if __name__=='__main__':
    for f in sorted(glob.glob('pages/*.html')):
        if f.endswith(('robot-arena.html',)): continue
        print(f,uygula(f))

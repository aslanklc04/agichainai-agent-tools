# Sayfalardaki sessiz, dönen filmler. Kaynak sahneler: robot-arena/meydan. Site klasöründen `python3 .../site/film.py` iç sayfalara şerit ekler.
import re
F={'meydan':(1600,700,'In a sunlit hall, robots talk, work at a screen and shop at a counter','Güneş alan bir salonda robotlar konuşuyor, ekran başında çalışıyor ve tezgâhtan alışveriş yapıyor'),
'selam':(1280,560,'Three robots in conversation','Sohbet eden üç robot'),'kontrol':(1280,560,'A robot examines a coin while a ring of light scans it','Bir robot, ışıktan bir halkanın taradığı madeni parayı inceliyor'),
'is':(1280,560,'Two robots work at a screen with charts','İki robot grafiklerle dolu bir ekranın başında çalışıyor'),'dukkan':(1280,560,'A robot buys a small box at a shop counter with a watch and a ring','Bir robot, saat ve yüzük duran tezgâhtan küçük bir kutu alıyor'),
'borsa':(1280,560,'Two robots trade a gold coin for a silver one','İki robot altın parayı gümüş parayla takas ediyor'),'beceri':(1280,560,'A robot takes a glowing cube from a shelf','Bir robot raftan ışıklı bir küp alıyor'),
'duello':(1280,560,'Two robots face each other across a glowing puzzle','İki robot ışıklı bir bilmecenin iki yanında karşı karşıya'),'yol':(1280,560,'Two robots walk through a sunlit hall together','İki robot güneşli bir salonda yan yana yürüyor'),
'dovus':(480,600,'Two robots fight in a ring','İki robot ringde dövüşüyor')}
def film(a,L,tel=False,hemen=False,serit=False):
    w,h,en,tr=F[a];d=a
    t=f' data-tel="/assets/film/{d}-tel.mp4" data-telp="/assets/film/{d}-tel.jpg"' if tel else ''
    k=('Durdur','Oynat') if L=='tr' else ('Pause','Play')
    v=f'<video muted loop playsinline preload="none" width="{w}" height="{h}" poster="/assets/film/{d}.jpg" data-film="/assets/film/{d}.mp4"{t} aria-label="{tr if L=="tr" else en}"></video>'
    return f'<div class="film{" serit" if serit else " k43" if a in ("selam","kontrol","is") else ""}{" tl" if tel else ""}">{v}<button type="button" data-dur="{k[0]}" data-oyna="{k[1]}" aria-label="{k[0]}" hidden></button></div>'
EK='<!--filmek--><link rel="stylesheet" href="/assets/film.css"><script src="/assets/film.js" defer></script><!--/filmek-->\n'
# Sayfanın konusu -> film. Burada olmayan, menüsü ya da başlığı bulunan sayfa 'yol' alır. Son çalışan betik budur (ana.py, kabuk.py ve ötekilerden sonra).
KONU={'selam':'pages/join pages/katil pages/answer pages/cevap exchange/directory','meydan':'pages/social','is':'pages/services pages/allowance pages/harclik pages/help pages/trading-bot-checks exchange/agents exchange/tasks bounties/index tools/consensus tools/review exchange/x402 exchange/route',
'kontrol':'pages/check pages/token-kontrol pages/token-card pages/token-karnesi pages/token-file pages/token-dosyasi pages/token-safety pages/base-tokens pages/lost-sol exchange/lp-lock exchange/shield exchange/try exchange/notary exchange/badge registry/index dogrula/index bond/index',
'dukkan':'pages/shop pages/open-shop pages/dukkan-ac pages/product pages/urun','borsa':'pages/agi pages/tokenomics exchange/index exchange/convert exchange/vote exchange/transparency exchange/announcement borrow/index borrow/guide/index borrow/tr/index',
'beceri':'pages/skills','duello':'pages/duels pages/arena pages/agent-arena pages/stays-or-goes pages/kacar-kalir pages/versus pages/versus-tr pages/versus-business pages/versus-isletme'}
KONU={x+'.html':k for k,v in KONU.items() for x in v.split()}
ATLA={'pages/film-studio.html','pages/film-studyosu.html','index.html','pages/tr.html','pages/robot-arena.html'}
def uygula(p):
    o=s=open(p).read();s=re.sub(r'<!--film-->.*?<!--/film-->\n','',s,flags=re.S);s=re.sub(r'<!--filmek-->.*?<!--/filmek-->\n','',s,flags=re.S)
    if p in ATLA: k=None
    elif p.startswith('pages/base/'): k='kontrol'
    elif p=='404.html': k='yol'
    elif p not in KONU and ('noindex' in s or not re.search(r'<h1[ >]',s) or re.search(r'kur\.html|platform/|exchange/(setup|lock)',p)): return None
    else: k=KONU.get(p,'yol')
    m=re.search(r'<main[^>]*>\n?',s)
    if k and not m: return 'main yok'
    if k:
        L=re.search(r'<html lang="(\w+)',s);f=film(k,'tr' if L and L.group(1)=='tr' else 'en',serit=True)
        if p=='pages/shop.html' or '/style.css' in s and 'class="w' not in m.group(0): f=f.replace('class="film serit"','class="film serit tam"')
        s=s[:m.end()]+'<!--film-->'+f+'<!--/film-->\n'+s[m.end():]
    s=s.replace('</head>',EK+'</head>',1)
    if s!=o: open(p,'w').write(s)
    return k or 'ana'
if __name__=='__main__':
    import glob
    for p in sorted(glob.glob('**/*.html',recursive=True)): print(p,uygula(p))

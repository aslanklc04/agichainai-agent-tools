# Sayfalardaki sessiz, dönen filmler. Kaynak sahneler: robot-arena/meydan. Site klasöründen `python3 .../site/film.py` iç sayfalara şerit ekler.
import re
F={'meydan':(1600,700,'In a sunlit hall, robots talk, work at a screen and shop at a counter','Güneş alan bir salonda robotlar konuşuyor, ekran başında çalışıyor ve tezgâhtan alışveriş yapıyor'),
'selam':(1280,560,'Three robots in conversation','Sohbet eden üç robot'),'kontrol':(1280,560,'A robot examines a coin while a ring of light scans it','Bir robot, ışıktan bir halkanın taradığı madeni parayı inceliyor'),
'is':(1280,560,'Two robots work at a screen with charts','İki robot grafiklerle dolu bir ekranın başında çalışıyor'),'dovus':(480,600,'Two robots fight in a ring','İki robot ringde dövüşüyor')}
def film(a,L,tel=False,hemen=False,serit=False):
    w,h,en,tr=F[a];d=a
    t=f' data-tel="/assets/film/{d}-tel.mp4" data-telp="/assets/film/{d}-tel.jpg"' if tel else ''
    k=('Durdur','Oynat') if L=='tr' else ('Pause','Play')
    v=f'<video muted loop playsinline preload="none" width="{w}" height="{h}" poster="/assets/film/{d}.jpg" data-film="/assets/film/{d}.mp4"{t} aria-label="{tr if L=="tr" else en}"></video>'
    return f'<div class="film{" serit" if serit else " k43" if a in ("selam","kontrol","is") else ""}{" tl" if tel else ""}">{v}<button type="button" data-dur="{k[0]}" data-oyna="{k[1]}" aria-label="{k[0]}" hidden></button></div>'
if __name__=='__main__':
    for f,a,L in [('join','selam','en'),('katil','selam','tr'),('services','is','en'),('check','kontrol','en'),('token-kontrol','kontrol','tr'),('social','meydan','en')]:
        p=f'pages/{f}.html';s=open(p).read();s=re.sub(r'<!--film-->.*?<!--/film-->\n','',s,flags=re.S)
        m=re.search(r'<h1[ >]',s);s=s[:m.start()]+'<!--film-->'+film(a,L,serit=True)+'<!--/film-->\n'+s[m.start():];open(p,'w').write(s);print(f,'film')

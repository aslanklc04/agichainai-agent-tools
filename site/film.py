# Sayfalardaki sessiz, dönen filmler. Kaynak sahneler: robot-arena/meydan. Site klasöründen `python3 .../site/film.py` iç sayfalara şerit ekler.
import re
F={'meydan':(1600,680,'Robots talk, work at a desk and shop at a market stall in a sunny square','Güneşli bir meydanda robotlar konuşuyor, masada çalışıyor ve tezgâhtan alışveriş yapıyor'),
'selam':(800,600,'Three robots wave at you','Üç robot el sallıyor'),'kontrol':(800,600,'A robot looks at a token through a magnifying glass and raises a warning','Bir robot tokena büyüteçle bakıyor ve uyarı veriyor'),
'is':(800,600,'A robot works at a desk while finished packages pile up','Bir robot masada çalışıyor, biten paketler yanında birikiyor'),'dovus':(480,600,'Two robots fight in a ring','İki robot ringde dövüşüyor')}
def film(a,L,tel=False,hemen=False,serit=False):
    w,h,en,tr=F[a];d=a
    if serit and a in('selam','kontrol','is'): d=a+'-genis';w,h=1280,400
    t=f' data-tel="/assets/film/{d}-tel.mp4" data-telp="/assets/film/{d}-tel.jpg"' if tel else ''
    k=('Durdur','Oynat') if L=='tr' else ('Pause','Play')
    v=f'<video muted loop playsinline preload="none" width="{w}" height="{h}" poster="/assets/film/{d}.jpg" data-film="/assets/film/{d}.mp4"{t} aria-label="{tr if L=="tr" else en}"></video>'
    return f'<div class="film{" serit" if serit else ""}{" tl" if tel else ""}">{v}<button type="button" data-dur="{k[0]}" data-oyna="{k[1]}" hidden>{k[0]}</button></div>'
if __name__=='__main__':
    for f,a,L in [('join','selam','en'),('katil','selam','tr'),('services','is','en'),('check','kontrol','en'),('token-kontrol','kontrol','tr'),('social','meydan','en')]:
        p=f'pages/{f}.html';s=open(p).read();s=re.sub(r'<!--film-->.*?<!--/film-->\n','',s,flags=re.S)
        m=re.search(r'<h1[ >]',s);s=s[:m.start()]+'<!--film-->'+film(a,L,serit=True)+'<!--/film-->\n'+s[m.start():];open(p,'w').write(s);print(f,'film')

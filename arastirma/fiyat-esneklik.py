"""30 Ara 2026 fikri: ödeyen ajanların zaten aldığı bir kategoride en ucuz olmak ödeyen getirir mi?
Veri: katalog/indeks.json (Bazaar, Base-USDC, 30 günlük çağrı c30 ve tekil alıcı u30). Çıktı yalnız toplamlar; adres yazılmaz."""
import json,re,statistics as st,sys
from urllib.parse import urlparse
sys.path.insert(0,'arastirma')
L=json.load(open('katalog/indeks.json'))['kaynaklar']
KAT={'web arama':r'web search|\bsearch the web|exa\b|tavily|serp|google search',
     'sayfa okuma':r'scrap|crawl|extract.*(url|page)|markdown|readab|fetch.*page',
     'token fiyatı':r'token price|price of (a )?token|spot price|\bprice feed|coin price',
     'gas/bakiye':r'\bgas (price|fee|estimate)|wallet balance|token balance|\bbalance of'}
def rank(x):
    s=sorted(range(len(x)),key=lambda i:x[i]); r=[0]*len(x)
    for k,i in enumerate(s): r[i]=k
    return r
def spearman(a,b):
    ra,rb=rank(a),rank(b); n=len(a)
    if n<3: return float('nan')
    ma,mb=st.mean(ra),st.mean(rb)
    num=sum((x-ma)*(y-mb) for x,y in zip(ra,rb)); den=(sum((x-ma)**2 for x in ra)*sum((y-mb)**2 for y in rb))**.5
    return num/den if den else float('nan')
ESIK=86  # $/ay ≈ haftada 20 $
for k,r in KAT.items():
    H={}
    for o in L:
        if not o.get('p'): continue
        if not re.search(r,(o['d']+' '+o['u']).lower()): continue
        h=urlparse(o['u']).netloc; d=H.setdefault(h,{'p':[],'u':0,'c':0,'g':0.0})
        d['p'].append(o['p']/1e6); d['u']+=o.get('u30') or 0; d['c']+=o.get('c30') or 0; d['g']+=(o.get('c30') or 0)*o['p']/1e6
    S=[(h,min(d['p']),d['u'],d['c'],d['g']) for h,d in H.items()]
    al=[s for s in S if s[2]>0]
    if not S: print(k,'satıcı yok'); continue
    fiy=sorted(s[1] for s in S); q1=fiy[len(fiy)//4]
    ucuz=[s for s in S if s[1]<=q1]; diger=[s for s in S if s[1]>q1]
    top=sum(s[4] for s in S); topu=sum(s[2] for s in S)
    biz=[s for s in S if 'agichainai' in s[0]]
    print(f"\n== {k}: {len(S)} satıcı, alıcılı {len(al)}, 30g ciro {top:.2f} $, tekil alıcı toplamı {topu}")
    print(f"  fiyat ortanca {st.median(fiy):.4f} $, en ucuz çeyrek ≤{q1:.4f} $")
    print(f"  Spearman(fiyat, alıcı) alıcılılar arasında: {spearman([s[1] for s in al],[s[2] for s in al]):+.2f} (n={len(al)})")
    print(f"  en ucuz çeyrek: {len(ucuz)} satıcı, alıcı payı {sum(s[2] for s in ucuz)/max(topu,1):.0%}, ciro {sum(s[4] for s in ucuz):.2f} $, alıcılı olan {sum(s[2]>0 for s in ucuz)/len(ucuz):.0%}, ≥{ESIK} $/ay olan {sum(s[4]>=ESIK for s in ucuz)}")
    print(f"  diğerleri: {len(diger)} satıcı, alıcılı olan {sum(s[2]>0 for s in diger)/max(len(diger),1):.0%}, ≥{ESIK} $/ay olan {sum(s[4]>=ESIK for s in diger)}")
    for s in sorted(S,key=lambda s:-s[4])[:3]: print(f"  ilk: {s[0][:40]:40} fiyat {s[1]:.4f} $ alıcı {s[2]} ciro {s[4]:.2f} $")
    for s in biz: print(f"  BİZ: {s[0][:40]} fiyat {s[1]:.4f} $ alıcı {s[2]} çağrı {s[3]} ciro {s[4]:.2f} $")

# Yeni giren testi: sayfa okumada fiyatı 0,001 $'a indirirsek benzerlerimiz ne kazanıyor?
print("\n== sayfa okuma, satıcı fiyatı ≤0,001 $ olanlar (host bazında)")
H={}
for o in L:
    if not o.get('p') or not re.search(KAT['sayfa okuma'],(o['d']+' '+o['u']).lower()): continue
    h=urlparse(o['u']).netloc; d=H.setdefault(h,{'p':9,'u':0,'g':0.0}); d['p']=min(d['p'],o['p']/1e6); d['u']+=o.get('u30') or 0; d['g']+=(o.get('c30') or 0)*o['p']/1e6
A=[d for d in H.values() if d['p']<=0.001]
g=sorted(d['g'] for d in A); u=sorted(d['u'] for d in A)
print(f"  {len(A)} satıcı; ortanca alıcı {st.median(u)}, ortanca ciro {st.median(g):.2f} $/30g, en iyi {g[-1]:.2f} $, ≥86 $ olan {sum(x>=ESIK for x in g)} (%{100*sum(x>=ESIK for x in g)/len(g):.1f})")
print(f"  86 $/ay için 0,001 $ fiyatta gereken çağrı: {ESIK/0.001:,.0f}/ay")

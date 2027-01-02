"""2 Ocak 2027: Token karnesi/kararı nişi ikinci bir satıcıyı taşır mı? Kaynak: sicil/ozet.json (zincir üstü 14 günlük
Base USDC ödemeleri, tarayıcılar hariç) + katalog/indeks.json (ilan metni). Çıktıya adres yazılmaz.
python3 arastirma/token-karne-sim.py"""
import json,re,collections
S=json.load(open('sicil/ozet.json')); K=json.load(open('katalog/indeks.json'))['kaynaklar']
metin=collections.defaultdict(str); bazaar=collections.defaultdict(lambda:[0,0.0])
for r in K:
    a=(r.get('t') or '').lower(); metin[a]+=' '+(r.get('d') or '')+' '+r['u']
    bazaar[a][0]=max(bazaar[a][0],r.get('u30') or 0); bazaar[a][1]+=(r.get('c30') or 0)*(r.get('p') or 0)/1e6
ESIK14=40.0  # 14 günde 40 $ ≈ ayda 86 $ ≈ haftada 20 $
def ozet(ad,f):
    v=[]
    for a,k in S['kayitlar'].items():
        o=k.get('odeme') or {}
        if f(metin.get(a.lower(),'')+' '+' '.join(k.get('hostlar') or [])): v.append((o.get('usd') or 0,o.get('musteri') or 0,o.get('geriGelen') or 0,k['karar'],(k.get('hostlar') or ['?'])[0],bazaar[a.lower()][1]))
    v.sort(key=lambda x:-x[0]); n=len(v); g=sorted(x[0] for x in v)
    print(f"\n## {ad}: {n} satıcı; 14 günde ≥40 $: {sum(x[0]>=ESIK14 for x in v)}; ≥1 müşterisi olan: {sum(x[1]>=1 for x in v)}; ≥10 müşteri: {sum(x[1]>=10 for x in v)}; ortanca 14g gelir: {g[n//2] if n else None} $; toplam 14g: {round(sum(g),2)} $")
    for x in v[:8]: print(f"  {x[0]:8.2f} $  müşteri {x[1]:4d}  geri gelen {x[2]:4d}  {x[3]:9s} {x[4]}  (Bazaar c30×fiyat: {x[5]:.0f} $)")
    return v
TUM=ozet('TÜM satıcılar (zincir üstü)',lambda m:True)
TOK=ozet('Token karnesi / risk / scam',lambda m:re.search(r'token (verdict|grade|risk|score|report|audit|safety|check)|rug|honeypot|scam|security scan|contract risk|\broast\b',m,re.I))
# Bazaar'ın c30×fiyat tahmini ile zincir üstü gerçek gelir karşılaştırması (yöntem uyarısı)
fark=[(b[1],k['odeme']['usd']) for a,k in S['kayitlar'].items() if (b:=bazaar.get(a.lower())) and k.get('odeme')]
print(f"\nYöntem: Bazaar c30×fiyat toplamı {sum(x[0] for x in fark):.0f} $/30g; aynı satıcıların zincir üstü 14g toplamı {sum(x[1] for x in fark):.0f} $ (×30/14 ≈ {sum(x[1] for x in fark)*30/14:.0f} $/30g).")
# Yeni giren payı: nişin ilk satıcısı dışındaki gelir payı ve müşteri dağılımı
if TOK:
    top=TOK[0][0]; tot=sum(x[0] for x in TOK)
    print(f"Nişte ilk satıcının gelir payı: %{100*top/tot:.0f}; ilk satıcı dışındaki {len(TOK)-1} satıcının toplamı {tot-top:.2f} $/14g")
    for p in (0.05,0.10,0.20):
        print(f"  Senaryo: ikinci satıcı lider müşterilerinin %{int(p*100)}'ini alır → {TOK[0][1]*p:.0f} müşteri, ≈{top*p*30/14:.1f} $/ay")

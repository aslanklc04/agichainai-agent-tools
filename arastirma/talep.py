"""Talep analizi: x402 dizininde (katalog/indeks.json) tekrar eden gerçek alım hangi konuda? Çıktı yalnız toplamlar."""
import json,re,statistics as st
from urllib.parse import urlparse
L=[o for o in json.load(open('katalog/indeks.json'))['kaynaklar'] if o.get('u30') and o.get('c30') and o.get('p')]; print('kayıt',len(L),'alıcısı>=10',sum(o['u30']>=10 for o in L))
KON=[('token kararı/risk',r'token (safety|risk|check|verdict|audit)|honeypot|rug|verdict'),('model çağrısı',r'\b(llm|chat completion|inference|gpt|claude|gemini|completions?)\b'),('web arama',r'web search|\bsearch the web|exa|tavily|serp|google search'),('sayfa okuma',r'scrap|crawl|extract.*(url|page)|markdown|readab|fetch.*page'),('pdf/belge',r'\bpdf|docx|ocr|document'),('konum/geocode',r'geocod|reverse geo|address.*lat|places?\b|maps?\b'),('hava',r'weather|forecast'),('kişi/şirket',r'enrich|people|company|linkedin|lead|contact|email'),('sosyal',r'twitter|tweet|reddit|instagram|tiktok|farcaster|x\.com|social'),('zincir okuma',r'balance|block|rpc|transaction|erc-?20|gas|wallet|contract|logs|ens\b'),('fiyat/piyasa',r'price|ohlc|candle|funding|market data|orderbook|ticker|defi|yield|tvl'),('tahmin piyasası',r'polymarket|kalshi|prediction'),('hisse/finans',r'stock|equity|sec filing|earnings|edgar|forex|treasury|macro'),('haber',r'news|headline'),('görsel/ses/video',r'image|video|speech|audio|transcri|tts|music'),('sağlık yoklama',r'health|ping|echo|uptime'),('spor',r'sport|nba|nfl|soccer|odds'),('kod/güvenlik',r'code|npm|package|cve|vulnerab|github'),('hafıza/depolama',r'memory|storage|store|kv\b'),('rastgele/yardımcı',r'random|uuid|hash|qr|timestamp|convert')]
def konu(o):
    t=(o['d']+' '+o['u']).lower()
    for k,r in KON:
        if re.search(r,t): return k
    return 'diğer'
G={}
for o in L:
    if o['u30']<5: continue
    G.setdefault(konu(o),[]).append(o)
print(f"{'konu':20}{'uç':>5}{'satıcı':>7}{'alıcı*':>8}{'çağrı':>9}{'çağrı/alıcı(ort)':>10}{'ciro$':>9}{'ort.fiyat':>8}  tekrar edilen uç payı")
R=[]
for k,v in G.items():
    u=sum(o['u30'] for o in v); c=sum(o['c30'] for o in v); R.append((sum(o['c30']*o['p']/1e6 for o in v),k,len(v),len({urlparse(o['u']).netloc for o in v}),u,c,st.median(o['p']/1e6 for o in v),sum(o['c30']>=3*o['u30'] for o in v)/len(v)))
for r in sorted(R,reverse=True): print(f"{r[1]:20}{r[2]:>5}{r[3]:>7}{r[4]:>8}{r[5]:>9}{r[5]/r[4]:>10.1f}{r[0]:>9.0f}{r[6]:>8.4f}  {r[7]:.0%}")
print('\nTEKRAR ALINANLAR (alıcı>=8, çağrı/alıcı>=4), ciroya göre')
S=[o for o in L if o['u30']>=8 and o['c30']>=4*o['u30']]
gor={}
for o in sorted(S,key=lambda o:-o['c30']*o['p']):
    h=urlparse(o['u']).netloc
    if gor.get(h,0)>=3: continue
    gor[h]=gor.get(h,0)+1
    print(f"${o['c30']*o['p']/1e6:>7.0f} {o['u30']:>5} alıcı {o['c30']/o['u30']:>6.0f}x ${o['p']/1e6:<7} {o['u'][8:70]:62} {o['d'][:110]}")
    if sum(gor.values())>=75: break

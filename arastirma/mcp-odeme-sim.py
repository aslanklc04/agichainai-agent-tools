# 1 Ocak 2027: MCP üzerinden x402 ödemeli araç satışı ve kategori gelirleri (katalog/indeks.json, 30 gün). python3 arastirma/mcp-odeme-sim.py
import json,re,collections
from urllib.parse import urlparse
K=json.load(open('katalog/indeks.json'))['kaynaklar']
def grup(f):
  H=collections.defaultdict(lambda:[0,0.0])
  for r in K:
    if f(r):
      h=urlparse(r['u']).netloc;H[h][0]=max(H[h][0],r.get('u30') or 0);H[h][1]+=(r.get('c30') or 0)*(r.get('p') or 0)/1e6
  v=sorted(H.values(),key=lambda x:-x[1]);n=len(v)
  return dict(satici=n,ciro_ge86=sum(x[1]>=86 for x in v),ciro_ge2000=sum(x[1]>=2000 for x in v),ilk5_ciro=[round(x[1],1) for x in v[:5]],ilk5_odeyen=[x[0] for x in v[:5]],ortanca=round(sorted(x[1] for x in v)[n//2],3) if n else None)
print('MCP', grup(lambda r:'mcp' in (r['u']+' '+(r.get('d') or '')).lower()))
for ad,rx in {'guvenlik/scam':r'scam|rug|honeypot|risk|security|audit','x402 araclari':r'x402 (test|check|audit|debug|validat)|endpoint (check|test|monitor)|uptime|monitor','gorsel/video':r'image|video|audio|tts|speech','kazima/okuma':r'scrap|extract|crawl|markdown'}.items():
  print(ad, grup(lambda r,rx=rx: re.search(rx,(r.get('d') or '')+' '+r['u'],re.I)))

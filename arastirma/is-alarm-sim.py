# 29 Ara 2026: iş ilanı izleme/alarm aboneliği fikri için katalog/indeks.json simülasyonu (salt okuma).
import json,collections,re,statistics as st
K=json.load(open('katalog/indeks.json'))['kaynaklar']
def cat(ad,rx):
  by=collections.defaultdict(lambda:[0,0,0])
  for k in K:
    if re.search(rx,(k['d'] or '')+' '+k['u'],re.I):
      c=k['c30'] or 0;b=by[k['t']];b[0]+=c*k['p']/1e6;b[1]+=c;b[2]=max(b[2],k.get('u30') or 0)
  v=sorted(by.values(),key=lambda x:-x[0])
  print(f"{ad}: satıcı {len(v)}, 30 günde ${sum(x[0] for x in v):.2f}, ortanca ${st.median(x[0] for x in v):.3f}, ≥86$/ay {sum(x[0]>=86 for x in v)}, ≥10$ {sum(x[0]>=10 for x in v)}, ortanca ödeyen {st.median(x[2] for x in v)}")
cat("izleme/alarm (genel)",r'\b(monitor|watch|alert|subscri|webhook|notify|track)\w*')
cat("iş ilanı izleme",r'\bjob(s)?\b.*\b(monitor|alert|watch|new|change|track)|hiring signal|\b(monitor|alert|track)\w*.*\bjob')
cat("iş ilanı (genel)",r'\b(hiring|job post|job listing|career|vacanc)')

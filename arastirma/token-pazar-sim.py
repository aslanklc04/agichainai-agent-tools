# Token güvenlik denetimi pazarı: katalog/indeks.json'dan satıcı başına 30 günlük ödeyen ve liste fiyatı × çağrı (tahmini gelir).
import json,re,collections,sys
L=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'katalog/indeks.json'))['kaynaklar']
host=lambda u: re.sub(r'^https?://([^/]+).*',r'\1',u)
pat=re.compile(r'honeypot|rug|token (safety|security|risk|audit|scan|check|verdict)|scam token|contract (risk|security|scan)|goplus',re.I)
S=collections.defaultdict(lambda:[0,0,0.0])
for r in L:
  if 'agichainai' in r['u'] or not pat.search(r['d']+' '+r['u']): continue
  s=S[host(r['u'])]; c=r['c30'] or 0; s[0]+=c; s[1]=max(s[1],r['u30'] or 0); s[2]+=c*(r['p'] or 0)/1e6
T=sorted(S.items(),key=lambda x:-x[1][2]); gel=sorted(v[2] for _,v in T)
print('satıcı',len(T),'toplam $%.0f'%sum(gel),'ortanca $%.3f'%gel[len(gel)//2])
print('ax1 hariç toplam $%.1f'%sum(v[2] for h,v in T if 'ax1.vc' not in h))
print('>=10 ödeyen',sum(1 for _,v in T if v[1]>=10),'>=86$/ay (20$/hafta)',sum(1 for _,v in T if v[2]>=86))
for h,v in T[:6]: print(' ',h[:40],'ödeyen',v[1],'çağrı',v[0],'$%.2f'%v[2])

import json,collections,re
d=json.load(open('katalog/indeks.json'))['kaynaklar']
O=[o for o in d if 'x402.orthogonal.com' in o['u']]
P=collections.defaultdict(lambda:[0,0,0.0,0])
for o in O:
  pr=o['u'].split('/')[3]; p=P[pr]; p[0]+=o.get('u30') or 0; p[1]+=o.get('c30') or 0; p[2]+=(o.get('c30') or 0)*o['p']/1e6; p[3]+=1
L=sorted(P.items(),key=lambda x:-x[1][2]); tot=sum(v[2] for _,v in L)
rev=sorted(v[2] for _,v in L)
print('orthogonal saglayici',len(L),'uc',len(O),'toplam30g $%.2f'%tot,'ortanca $%.3f'%rev[len(rev)//2],'sifir gelirli',sum(1 for r in rev if r==0),'>=86$',sum(1 for r in rev if r>=86),'>=10$',sum(1 for r in rev if r>=10))
for h,v in L[:10]: print(' ',h,'payers~',v[0],'calls',v[1],'$%.2f'%v[2],'uc',v[3])
# our own share: jobs/company-like
for pr in ['predictleads','apollo','signalbase','aviato']:
  print(pr,P.get(pr))
# agichainai in index?
A=[o for o in d if 'agichainai' in o['u']]
print('bizim indeksteki uc',len(A),'u30 toplam',sum(o.get('u30') or 0 for o in A),'c30',sum(o.get('c30') or 0 for o in A))

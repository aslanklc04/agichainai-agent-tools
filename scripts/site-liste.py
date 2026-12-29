"""Web sitesi ana sayfası ve llms.txt'deki hizmet listesini katalogdan yeniler: python3 scripts/site-liste.py kat.json <site klasörü>"""
import json,html,re,sys
K=json.load(open(sys.argv[1])); D=sys.argv[2]; e=html.escape; W="https://agichainai-notary.aslanklc04.workers.dev"; n=len(K['services']); r=t=''
for g in K['groups']:
    L=[x for x in K['services'] if x['group']==g['id']]
    if not L: continue
    r+=f'<h3>{e(g["name"])}</h3>\n<ul class="s">\n'+''.join(f'<li><div><code>{x["method"]} {e(x["url"].replace(W,""))}</code> <b translate="no" data-id="{x["id"]}">{e(x["fy"])}</b></div><p>{e(x["does"])}</p></li>\n' for x in L)+'</ul>\n'
    t+=''.join(f"- {x['method']} {x['url'].replace(W,'')} ({x['fy']}): {x['does']}\n" for x in L)
S=D+'/pages/services.html'; s=open(S).read(); i=s.index('<h3>'+K['groups'][0]['name']+'</h3>'); j=s.index('</main>'); s=s[:i]+r+'\n'+s[j:]
s=re.sub(r'All \d+ services',f'All {n} services',s); s=re.sub(r'\b\d+ pay-per-call services',f'{n} pay-per-call services',s); open(S,'w').write(s)
h=open(D+'/index.html').read(); h=re.sub(r'\bAll \d+ services',f'All {n} services',h); h=re.sub(r'\b\d+ pay-per-call services',f'{n} pay-per-call services',h); open(D+'/index.html','w').write(h)
l=open(D+'/llms.txt').read(); i=l.index('## Services\n'); j=l.index('## Token\n'); l=l[:i]+'## Services\nPaths are on '+W+'\n'+t+'\n'+l[j:]; l=re.sub(r'\b\d+ pay-per-call services',f'{n} pay-per-call services',l); open(D+'/llms.txt','w').write(l); print(n)

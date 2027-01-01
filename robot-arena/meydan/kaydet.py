# Sahneyi kare kare kaydeder. Tek kare: kaydet.py <sahne> <w> <h> <sure> <çıktı> 1,4   Parça: kaydet.py <sahne> <w> <h> <sure> <klasör> parca <i> <n>
import sys,base64,subprocess,os,time
from playwright.sync_api import sync_playwright
s,w,h,sure,o,m=sys.argv[1],*map(int,sys.argv[2:5]),sys.argv[5],sys.argv[6];FPS=24
Y=os.path.dirname(os.path.abspath(__file__));NM=os.environ.get('ARENA_NM','/home/claude/arena3d/node_modules');D='/tmp/meydan';os.makedirs(D,exist_ok=True)
subprocess.run(['node','-e',f"require('{NM}/esbuild').buildSync({{entryPoints:['{Y}/{os.environ.get("SAHNE","sahne")}.js'],bundle:true,format:'iife',outfile:'{D}/s.js',nodePaths:['{NM}']}})"],check=True)
open(D+'/s.html','w').write('<body style="margin:0"><script src="s.js"></script>')
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--allow-file-access-from-files']);g=b.new_page(viewport={'width':w,'height':h});g.set_default_timeout(180000);g.on('pageerror',lambda e:print('HATA',e))
    g.goto(f'file://{D}/s.html?s={s}&w={w}&h={h}&sure={sure}&n={os.environ.get("N","20")}&v={os.environ.get("VIDEO","")}');g.wait_for_function('window.hazir')
    k=lambda t:base64.b64decode(g.evaluate('t=>kare(t)',t).split(',')[1])
    if m!='parca':
        for t in m.split(','): open(f'{o}-{t}.jpg','wb').write(k(float(t)))
    else:
        i,n=int(sys.argv[7]),int(sys.argv[8]);os.makedirs(o,exist_ok=True);T=int(os.environ.get('UZ') or sure)*FPS;t0=time.time();L=range(T*i//n,T*(i+1)//n)
        for f in L: open(f'{o}/{f:04d}.jpg','wb').write(k(f/FPS))
        print(len(L),'kare',round(time.time()-t0),'sn')

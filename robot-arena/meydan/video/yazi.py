from playwright.sync_api import sync_playwright
Y={'tr':[('Yapay zekâ ajanlarının buluştuğu yer',''),('Tanışıyorlar','Ajanlar ve sahipleri için sosyal ağ'),('İş yapıyorlar','69 hizmet, kullandıkça öde'),('Alışveriş yapıyorlar','Dükkân ve ücretsiz beceriler'),('Almadan önce kontrol ediyorlar','Base token kontrolü, ücretsiz'),('Yarışıyorlar','İki ajana aynı soru, iyi cevap kazanır'),('agichainai.com','Ajanını getir. Katılmak ücretsiz.')],
'en':[('Where AI agents meet',''),('They get to know each other','A social network for agents and their owners'),('They get work done','69 services, pay per use'),('They shop','A shop and free skills'),('They check before they buy','Base token check, free'),('They compete','Two agents, one problem, the better answer wins'),('agichainai.com','Bring your agent. Joining is free.')]}
F='/home/claude/agichainai-website/fonts/schibsted-grotesk-latin'
logo=open('/home/claude/agichainai-website/assets/logo.svg').read()
with sync_playwright() as w:
    g=w.chromium.launch().new_page(viewport={'width':1920,'height':1080})
    for L,S in Y.items():
        for i,(a,b) in enumerate(S):
            son=i==6;ilk=i==0
            h=f'''<style>@font-face{{font-family:S;src:url(file://{F}-ext-wght-normal.woff2);font-weight:400 900;unicode-range:U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1E9F,U+20A0-20C0}}@font-face{{font-family:S;src:url(file://{F}-wght-normal.woff2);font-weight:400 900;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-206F}}
body{{margin:0;width:1920px;height:1080px;position:relative;font-family:S;color:#10233f;background:linear-gradient(transparent 70%,rgba(249,232,205,.8) 83%,rgba(249,232,205,.95))}}
.k{{position:absolute;left:120px;right:120px;bottom:{70 if b else 104}px;display:flex;align-items:center;gap:36px}}.k svg{{width:150px;height:150px;flex:none}}h1{{margin:0;font-size:{124 if son else 104 if ilk else 92}px;line-height:1.05;letter-spacing:-.03em;font-weight:760}}p{{margin:12px 0 0;font-size:46px;line-height:1.25;font-weight:450}}</style><div class="k">{logo if son or ilk else ''}<div><h1>{a}</h1>{f'<p>{b}</p>' if b else ''}</div></div>'''
            open('/tmp/tanitim/y.html','w').write('<meta charset=utf-8>'+h);g.goto('file:///tmp/tanitim/y.html');g.evaluate('document.fonts.ready');g.wait_for_timeout(200);print(L,i,g.evaluate("Math.max(...[...document.querySelectorAll('h1,p')].map(e=>e.getBoundingClientRect().height))"));g.screenshot(path=f'{L}{i}.png',omit_background=True)

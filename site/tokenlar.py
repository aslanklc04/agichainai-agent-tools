"""Token sayfaları: pages/base-tokens.html (liste) ve pages/base/<token>.html. Veri: assets/data/tokens.json (scripts/token-olcum.mjs). Site klasöründe çalıştırılır; her gün .github/workflows/tokens.yml çalıştırır."""
import os,sys,json,re,html,glob
sys.path.insert(0,os.path.dirname(__file__)); import kabuk,sozluk
A='https://agichainai.com/pages/';V='assets/data/tokens.json';h=lambda x:html.escape(str(x),quote=True)
DEX={'uniswap-v2':'Uniswap V2','uniswap-v3':'Uniswap V3','uniswap-v4':'Uniswap V4','pancakeswap-v3':'PancakeSwap V3','aerodrome-volatile':'Aerodrome','aerodrome-stable':'Aerodrome'}
dex=lambda d:DEX.get(d) or ('Aerodrome Slipstream' if 'slipstream' in d else d)
def oku():
    try: j=json.load(open(V))
    except Exception: return None
    for t in j['tokens']: t['slug']=re.sub(r'[^a-z0-9]+','-',t['symbol'].lower()).strip('-')+'-'+t['address'][2:8].lower()
    for t in j['tokens']: t['etiket']=t['symbol'] if sum(q['symbol'].lower()==t['symbol'].lower() for q in j['tokens'])==1 else f"{t['symbol']} {t['address'][:6]}"
    return j
def para(n): return f'${n:,.0f}' if n>=100 else f'${n:.2f}'
def gun(z): import datetime; d=datetime.date.fromisoformat(z[:10]); return f'{d.day} {d:%B} {d.year}'
KISA={'SAFE':'No warning sign found','CAUTION':'Be careful'}
KIL={'YES':'Locked or burned','MOSTLY':'Mostly locked','PARTLY':'Partly locked','NO':'Not locked','HELD_BY_CONTRACT':'Held by a contract','UNKNOWN':'Not known'}
def liste(tr=0):
    j=oku()
    if not j: return ''
    a=', '.join(f'<a href="/pages/base/{t["slug"]}.html">{h(t["etiket"])}</a>' for t in j['tokens'][:14])
    return f'<h2>{"Ölçtüğümüz tokenlar" if tr else "Tokens we measured"}</h2><p>{a}. <a href="/pages/base-tokens.html">{"Tam liste (İngilizce)" if tr else "See the full list"}</a>.</p>'
CSS='.tk{overflow-x:auto;margin:18px 0}.tk table{border-collapse:collapse;width:100%;font-size:17px}.tk th,.tk td{text-align:left;padding:11px 16px 11px 0;border-top:1px solid var(--bd);vertical-align:top;font-weight:400}.tk thead th{border-top:0;font-weight:600}.tk tbody th{color:var(--mut);width:38%}.nw{white-space:nowrap}.hk{font-size:28px;font-weight:700;margin:6px 0}.dg2{display:inline-block;background:#1650cb;color:#fff;text-decoration:none;font-weight:600;padding:13px 22px;border-radius:8px}main.w code{overflow-wrap:anywhere}\n'
def kap(f,t,d,g,ld):
    css=re.search(r'<style>(.*?)</style>',open('pages/join.html').read(),re.S).group(1)+CSS; u='https://agichainai.com/'+f
    s=f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{h(t)}</title>
<meta name="description" content="{h(d)}">
<meta name="robots" content="index, follow"><link rel="canonical" href="{u}">
<meta property="og:type" content="article"><meta property="og:url" content="{u}"><meta property="og:title" content="{h(t)}"><meta property="og:description" content="{h(d)}"><meta property="og:image" content="https://agichainai.com/images/og-image.png">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="/assets/site.css">
<script type="application/ld+json">{json.dumps(ld,ensure_ascii=False).replace('<','\\u003c')}</script>
<style>{css}</style>
</head>
<body>
<header></header>
<main class="w">
{g}
</main>
<footer></footer>
</body>
</html>
'''
    open(f,'w').write(s); kabuk.uygula(f)
def uret():
    j=oku()
    if not j: return 'veri yok'
    os.makedirs('pages/base',exist_ok=True); G=gun(j['measuredAt']);TT=j['tokens'];eski=set(glob.glob('pages/base/*.html'));yeni=set()
    for i,t in enumerate(TT):
        m=t['market'];S=h(t['etiket']);n=t['name'] if t['name'] and t['name'].lower()!=t['symbol'].lower() else '';ad=S+(f' ({h(n)})' if n else '');x=m['usdToMovePrice2Pct'];f=f'pages/base/{t["slug"]}.html';yeni.add(f)
        alt=[q for q in TT if q is not t]; yakin=sorted(alt,key=lambda q:abs((q['market']['usdToMovePrice2Pct'] or 0)-x))[:4]
        sira=f'{i+1} of {len(TT)}'
        sat=[('Can it be sold?','Yes. Our test buy, transfer and sale all worked.'),('Taken when you sell',f'{t["sellTaxPct"]}%' if t['sellTaxPct'] else 'Nothing'),('Taken when you buy',f'{t["buyTaxPct"]}%' if t['buyTaxPct'] else 'Nothing'),('Main pool',dex(m['dex'])),('Trade that moves the price by 2%',f'about {para(x)}'),('Liquidity',KIL.get(t['locked'],'Not known')),('Age','Older than 30 days')]
        b=''.join(f'<li>{h(sozluk.K[k][0]) if k in sozluk.K else h(k)}</li>' for k in t['risks']) or '<li>No warning sign.</li>'
        an=(f'A trade of about {para(x)} moves the price by 2%. ' + ('That is a deep market: ordinary amounts go through near the shown price.' if x>=20000 else 'Amounts of a few hundred dollars go through near the shown price; larger ones should be split.' if x>=1500 else 'That is a small market. Selling more than this at once costs you noticeably.' if x>=200 else 'That is a very small market in the pool we found. Selling even a modest amount costs you a lot.')+f' By this measure it is number {sira} among the tokens on our list.')
        d=f'{t["symbol"]} on Base, measured on {G}: can it be sold, taxes, owner powers, liquidity lock, and how much money it takes to move the price.'
        g=f'''<p><a href="/pages/base-tokens.html">All measured tokens</a></p>
<h1>{ad} on Base: what our check found</h1>
<p class="lead">Measured on {G} by simulating trades and reading the contract. Token address <code>{h(t["address"])}</code>.</p>
<p class="hk">{KISA[t["verdict"]]}</p>
<div class="tk"><table><tbody>{''.join(f'<tr><th>{a}</th><td>{b_}</td></tr>' for a,b_ in sat)}</tbody></table></div>
<h2>What we found</h2><ul class="r">{b}</ul>
<h2>How much can you sell?</h2><p>{an}</p>
<h2>Check it again now</h2><p>These numbers change all the time. This runs the same check live, free and without a wallet:</p><p><a class="dg2" href="/pages/check.html?token={h(t["address"])}">Check {S} now</a></p>
<p>For the exact share of locked liquidity use the <a href="/exchange/lp-lock.html?token={h(t["address"])}">liquidity lock check</a>. For the holders and a full history we make a <a href="/pages/token-file.html#order">token file</a>.</p>
<h2>Tokens with a market of similar size</h2><ul class="r">{''.join(f'<li><a href="/pages/base/{q["slug"]}.html">{h(q["etiket"])}</a>, about {para(q["market"]["usdToMovePrice2Pct"])} for 2%</li>' for q in yakin)}</ul>
<p>We are not connected to {S}. This is a measurement, not advice to buy or sell, and it can be wrong. Something incorrect? Write to hello@agichainai.com.</p>'''
        kap(f,f'{t["etiket"]} on Base: can you sell it, is the liquidity locked? Checked {G}',d,g,{"@context":"https://schema.org","@type":"Article","headline":f'{t["symbol"]} on Base: what our check found',"dateModified":j['measuredAt'],"author":{"@type":"Organization","name":"AGIChainAI","url":"https://agichainai.com/"},"mainEntityOfPage":'https://agichainai.com/'+f})
    for f in eski-yeni: os.remove(f)
    r=''.join(f'<tr><td><a href="/pages/base/{t["slug"]}.html">{h(t["etiket"])}</a></td><td class="nw">{para(t["market"]["usdToMovePrice2Pct"])}</td><td>{KIL.get(t["locked"],"Not known")}</td><td>{KISA[t["verdict"]]}</td></tr>' for t in TT)
    ys=[t for t in TT if t['market']['usdToMovePrice2Pct']<3000]; g=f'''<h1>Base tokens by real market depth</h1>
<p class="lead">A price says little if you cannot sell at it. For {len(TT)} busy tokens on Base we measured how much money it takes to move the price by 2%, and ran our safety check. Measured on {G}.</p>
<p>In {len(ys)} of the {len(TT)} a trade of less than $3,000 is enough.</p>
<div class="tk"><table><thead><tr><th>Token</th><th>Moves the price by 2%</th><th>Liquidity</th><th>Our check</th></tr></thead><tbody>{r}</tbody></table></div>
<p><a class="dg2" href="/pages/check.html">Check any other Base token, free</a></p>
<h2>How we measure</h2><ul class="r"><li>We look through Uniswap V2, V3 and V4, Aerodrome and PancakeSwap and take the pool that needs the most money to move.</li><li>We simulate a buy, a transfer and a sale. Nothing is sent.</li><li>We read what the owner of the contract can do.</li><li>The list holds well-known tokens and the ones with the most trading. Tokens younger than 30 days, wrapped coins, stablecoins and tokenized shares are left out, and so are tokens that failed our test sale.</li></ul>
<h2>Good to know</h2><p>"Not locked" is normal for a large token with many separate liquidity providers. "Not known" means that we could not find out who holds the liquidity. "No warning sign found" is not a promise. This page is updated automatically about once a day; it is not advice to buy or sell.</p>
<p>You may use these numbers with a link to this page. The data as a file: <a href="/{V}">tokens.json</a>.</p>'''
    kap('pages/base-tokens.html',f'Base tokens by real market depth, {G}',f'How much money moves the price of {len(TT)} Base tokens by 2%, and what a safety check found. Updated about once a day.',g,{"@context":"https://schema.org","@type":"Dataset","name":"Base tokens by real market depth","description":"Amount in USD that moves the price of a token on Base by 2%, with the result of a sell simulation and contract check.","dateModified":j['measuredAt'],"url":A+'base-tokens.html',"license":"https://creativecommons.org/licenses/by/4.0/","creator":{"@type":"Organization","name":"AGIChainAI","url":"https://agichainai.com/"},"distribution":{"@type":"DataDownload","encodingFormat":"application/json","contentUrl":"https://agichainai.com/"+V}})
    s=open('sitemap.xml').read(); s=re.sub(r'  <url>\n    <loc>https://agichainai\.com/pages/(?:base/[^<]*|base-tokens\.html|check\.html|token-kontrol\.html)</loc>\n(?:    <lastmod>[^<]*</lastmod>\n)?  </url>\n','',s); ek=''.join(f'  <url>\n    <loc>https://agichainai.com/{f}</loc>\n    <lastmod>{j["measuredAt"][:10]}</lastmod>\n  </url>\n' for f in ['pages/check.html','pages/token-kontrol.html','pages/base-tokens.html']+sorted(yeni)); s=s.replace('</urlset>',ek+'</urlset>'); open('sitemap.xml','w').write(s)
    return f'{len(yeni)} token sayfasi'
if __name__=='__main__': print(uret())

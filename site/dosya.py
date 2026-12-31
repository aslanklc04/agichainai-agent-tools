"""Örnek token dosyası (AGI): pages/token-file.html (EN) ve pages/token-dosyasi.html (TR). Site klasöründe çalıştırılır. Veriler: 31 Aralık 2026 ölçümü (arastirma)."""
import os,sys,re
sys.path.insert(0,os.path.dirname(__file__)); import kabuk
T='0x77c444d787400be0DCE69626ef1234ce7E0CEE80';H='0x8c9d076B9c682B98De8a46ba8fcDAFFd91615CA1';KL='0x3F6b4d102aFb926cb19Db347D8fE6E6a79eC0E7D'
bs=lambda a,m=None:f'<a href="https://basescan.org/address/{a}" rel="noopener"><code>{m or a[:6]+"…"+a[-4:]}</code></a>'
W=[('0x0F3A5d0f1977c2b3863a6903eD18568C55700426','363,012,900','36.30%'),('0xd92c9311941e486a1cE7Ef7f33e5Eb6ae67159d7','250,000,000','25.00%'),('0x3FdF54A1D7379Ab484AFdc1Fb3574F67BcC7CaAD','197,500,000','19.75%'),('0xB4D2dBa940336B131a067c4093B1e7Bc845106CD','125,000,000','12.50%')]
def tablo(bas,sat): return '<div class="tk"><table><thead><tr>'+''.join(f'<th>{x}</th>' for x in bas)+'</tr></thead><tbody>'+''.join('<tr>'+''.join(f'<td class="nw">{y}</td>' if re.fullmatch(r'[%$]?[\d.,]+( AGI| \$|%)?',y) else f'<td>{y}</td>' for y in x)+'</tr>' for x in sat)+'</tbody></table></div>'
EN=dict(l='en',f='token-file',o='token-dosyasi',od='Türkçe',ol='tr',t='Token file: AGI',d='A sample token file: who holds the token, can the liquidity be pulled, can you sell. Every number read from the Base blockchain.')
EN['g']=f'''<h1>Token file: AGI</h1>
<p class="lead">A sample of the file we make for one token on Base. We chose our own token, so nobody else is judged here, and we wrote down what speaks against it too.</p>
<p>Token {bs(T)} on Base. Measured on 31 December 2026. AGIChainAI issued this token and wrote this file, so it is not an independent review.</p>
<h2>In short</h2>
<p><b>The contract is clean, but there is almost no market.</b> Nobody can create more AGI, block a wallet or pull the liquidity before November 2028. At the same time four wallets of the founder hold 93.55% of the supply, the main pool holds about $32, and there has been no transfer since 16 December.</p>
{tablo(['Question','Answer','Finding'],[['Can more be created?','No','Good'],['Can a wallet be blocked or taxed?','No','Good'],['Can the liquidity be pulled?','No, locked until 21 November 2028','Good'],['Does a sale work?','Yes, no tax','Good'],['How much can be sold?','Very little','Weak'],['Is the supply spread out?','No, 93.55% in four founder wallets','Weak'],['Is it traded?','No transfer in the last 15 days','Weak']])}
<h2>Who holds it</h2>
<p>The supply is 1,000,000,000. We rebuilt every balance from all 38 transfers since the token was created on 22 November 2026.</p>
{tablo(['Wallet','AGI','Share'],[[f'{n}<br>{bs(a)}',m,p] for n,(a,m,p) in zip(['Founder','Treasury','Rewards','Liquidity reserve'],W)]+[['Seven contracts funded by the founder','43,512,000','4.35%'],['Two Uniswap V3 pools','19,983,791','2.00%'],['Main pool','986,626','0.10%'],['Burned','4,682','under 0.01%']])}
<p>All four wallets belong to the founder; the project says so itself on its <a href="/exchange/transparency.html">transparency page</a>. They are not locked. We found no wallet of an independent holder.</p>
<h2>Can the liquidity be pulled</h2>
<p>The main pool {bs(H)} pairs AGI with ETH. 99.9999% of its LP tokens are in a lock contract {bs(KL)} until 21 November 2028, 14:34 UTC. The project wrote that lock contract itself. No outside company has audited it.</p>
<p>The two Uniswap V3 pools hold almost only AGI. The other side is less than $1, so they do not help a seller. We did not check who may withdraw what is in them.</p>
<h2>Can you sell</h2>
<p>We simulated a buy, a transfer and a sale. All three worked, with 0% tax. But the pool is so small that the price falls with every sale:</p>
{tablo(['You sell','Worth at the shown price','You would get','Lost to the small pool'],[['10,000 AGI','$0.16','$0.16','1.3%'],['100,000 AGI','$1.62','$1.47','9.5%'],['1,000,000 AGI','$16.24','$8.05','50.4%'],['10,000,000 AGI','$162.37','$14.58','91.0%']])}
<p>All ETH in the pool is worth about $16. Nobody can take out more than that, however much AGI they hold. A market value worked out from the shown price, about $16,000 for the whole supply, would therefore be misleading.</p>
<h2>What the contract can do</h2>
<p>The code has nine functions, all of the ERC-20 standard: name, symbol, decimals, supply, balance, transfer, approve, allowance and transferFrom. There is no owner, no way to create, freeze or tax, and no way to replace the code. New AGI was created once, on the first day.</p>
<h2>What we could not check</h2>
<ul class="r"><li>What the founder plans to do with the 93.55%.</li><li>If people outside the founder have shown interest anywhere but on the blockchain.</li><li>Legal questions, and the code of the seven contracts line by line.</li></ul>
<h2>How we measured</h2>
<p>Balances: all transfer events from block 60,828,290 to the end of 31 December 2026. Liquidity and price: read from the pools, with ETH at $1,580. Sales: worked out from the pool reserves with its 0.3% fee. Lock: read from the lock contract. You can repeat every step with a public Base node.</p>
<section class="bol2" id="order"><h2>A file like this for another token</h2>
<p>We make it for any token on Base: the holders, the lock, the powers in the contract, real sell amounts, the history, and what we could not find out.</p>
<ul class="r"><li><b>250 USDC</b> for each of the first three customers.</li><li>You see the summary first and pay after that.</li><li>If we cannot measure an important point, we tell you before you pay.</li><li>We write what we measure, also when it is not what the customer hoped for. Money does not change a finding.</li></ul>
<p>It is not a security audit, not legal advice and not advice to buy or sell.</p>
<p><a class="dg2" href="mailto:hello@agichainai.com?subject=Token%20file&body=Token%20address%20on%20Base%3A%20%0AWhat%20I%20want%20to%20know%3A%20">Ask for a token file</a></p><p>Write the token address to hello@agichainai.com.</p></section>'''
TR=dict(l='tr',f='token-dosyasi',o='token-file',od='English',ol='en',t='Token dosyası: AGI',d='Örnek token dosyası: tokenı kim tutuyor, likidite çekilebilir mi, satılabilir mi. Her sayı Base zincirinden okundu.')
nk=lambda s:s.replace(',','.')
TR['g']=f'''<h1>Token dosyası: AGI</h1>
<p class="lead">Base ağındaki tek bir token için hazırladığımız dosyanın örneği. Başka kimseyi yargılamamak için kendi tokenımızı seçtik; aleyhimize olanları da yazdık.</p>
<p>Token {bs(T)}, Base ağında. Ölçüm tarihi 31 Aralık 2026. Tokenı çıkaran da dosyayı yazan da AGIChainAI; yani bu bağımsız bir inceleme değildir.</p>
<h2>Kısaca</h2>
<p><b>Sözleşme temiz, ama neredeyse hiç pazar yok.</b> Kimse yeni AGI üretemez, cüzdan engelleyemez ya da Kasım 2028'den önce likiditeyi çekemez. Buna karşılık arzın %93,55'i kurucunun dört cüzdanında, ana havuzda yaklaşık 32 dolar var ve 16 Aralık'tan beri hiç transfer olmamış.</p>
{tablo(['Soru','Cevap','Sonuç'],[['Yenisi üretilebilir mi?','Hayır','İyi'],['Cüzdan engellenebilir ya da vergi konabilir mi?','Hayır','İyi'],['Likidite çekilebilir mi?','Hayır, 21 Kasım 2028\'e kadar kilitli','İyi'],['Satış çalışıyor mu?','Evet, vergi yok','İyi'],['Ne kadar satılabilir?','Çok az','Zayıf'],['Arz dağılmış mı?','Hayır, %93,55 kurucunun dört cüzdanında','Zayıf'],['Alınıp satılıyor mu?','Son 15 günde transfer yok','Zayıf']])}
<h2>Kim tutuyor</h2>
<p>Toplam arz 1.000.000.000. Bütün bakiyeleri, tokenın çıktığı 22 Kasım 2026'dan bugüne kadarki 38 transferin tamamından yeniden hesapladık.</p>
{tablo(['Cüzdan','AGI','Pay'],[[f'{n}<br>{bs(a)}',nk(m),'%'+p[:-1].replace('.',',')] for n,(a,m,p) in zip(['Kurucu','Hazine','Ödüller','Likidite yedeği'],W)]+[['Kurucunun AGI gönderdiği yedi sözleşme','43.512.000','%4,35'],['İki Uniswap V3 havuzu','19.983.791','%2,00'],['Ana havuz','986.626','%0,10'],['Yakılan','4.682','%0,01\'den az']])}
<p>Dört cüzdan da kurucunundur; proje bunu <a href="/exchange/transparency.html">şeffaflık sayfasında</a> kendisi yazıyor. Kilitli değiller. Bağımsız bir sahibin cüzdanını bulamadık.</p>
<h2>Likidite çekilebilir mi</h2>
<p>Ana havuz {bs(H)} AGI ile ETH'yi eşleştiriyor. LP paylarının %99,9999'u, 21 Kasım 2028 14.34'e (UTC) kadar bir kilit sözleşmesinde {bs(KL)}. Bu kilit sözleşmesini projenin kendisi yazdı. Dışarıdan bir şirket denetlemedi.</p>
<p>İki Uniswap V3 havuzunda neredeyse yalnız AGI var; karşısındaki para 1 dolardan az, yani satıcıya faydası yok. Buradaki paranın kimin çekebileceğine bakmadık.</p>
<h2>Satabilir misin</h2>
<p>Alış, transfer ve satışı denedik. Üçü de çalıştı, vergi %0. Ama havuz o kadar küçük ki her satışta fiyat düşüyor:</p>
{tablo(['Satılan','Görünen fiyatla değeri','Eline geçen','Küçük havuz yüzünden kayıp'],[['10.000 AGI','0,16 $','0,16 $','%1,3'],['100.000 AGI','1,62 $','1,47 $','%9,5'],['1.000.000 AGI','16,24 $','8,05 $','%50,4'],['10.000.000 AGI','162,37 $','14,58 $','%91,0']])}
<p>Havuzdaki ETH'nin tamamı yaklaşık 16 dolar. Elinde ne kadar AGI olursa olsun kimse bundan fazlasını çıkaramaz. Bu yüzden görünen fiyattan hesaplanan yaklaşık 16.000 dolarlık toplam değer yanıltıcı olur.</p>
<h2>Sözleşme neler yapabiliyor</h2>
<p>Kodda dokuz işlev var, hepsi ERC-20 standardından: ad, sembol, ondalık, arz, bakiye, transfer, onay, onay miktarı ve onaylı transfer. Sahibi yok. Üretme, dondurma, vergi koyma ya da kodu değiştirme yolu yok. AGI yalnız bir kez, ilk gün üretildi.</p>
<h2>Neyi denetleyemedik</h2>
<ul class="r"><li>Kurucunun %93,55 ile ne yapmayı planladığını.</li><li>Zincir dışında ilgilenen birileri olup olmadığını.</li><li>Hukuki konuları ve yedi sözleşmenin kodunu satır satır.</li></ul>
<h2>Nasıl ölçtük</h2>
<p>Bakiyeler: 60.828.290 numaralı bloktan 31 Aralık 2026 sonuna kadar bütün transfer kayıtları. Likidite ve fiyat: havuzlardan okundu, ETH 1.580 dolar. Satışlar: havuzdaki miktarlardan, %0,3 ücretle hesaplandı. Kilit: kilit sözleşmesinden okundu. Her adımı herkese açık bir Base sunucusuyla tekrar edebilirsin.</p>
<section class="bol2" id="order"><h2>Başka bir token için böyle bir dosya</h2>
<p>Base ağındaki her token için hazırlarız: sahipleri, kilit, sözleşmedeki yetkiler, gerçekte ne kadar satılabileceği, geçmişi ve öğrenemediklerimiz.</p>
<ul class="r"><li>İlk üç müşterinin her biri için <b>250 USDC</b>.</li><li>Önce özeti görürsün, sonra ödersin.</li><li>Önemli bir noktayı ölçemezsek bunu ödemeden önce söyleriz.</li><li>Ölçtüğümüzü yazarız, müşterinin beklediği gibi çıkmasa da. Para sonucu değiştirmez.</li></ul>
<p>Güvenlik denetimi, hukuki görüş ya da al-sat tavsiyesi değildir.</p>
<p><a class="dg2" href="mailto:hello@agichainai.com?subject=Token%20dosyas%C4%B1&body=Base%20token%20adresi%3A%20%0ANeyi%20bilmek%20istiyorum%3A%20">Token dosyası iste</a></p><p>Token adresini hello@agichainai.com adresine yaz.</p></section>'''
def uret(T,yol='pages/'):
    A='https://agichainai.com/pages/'; css=re.search(r'<style>(.*?)</style>',open('pages/join.html').read(),re.S).group(1)
    css+='.tk{overflow-x:auto;margin:18px 0}.tk table{border-collapse:collapse;width:100%;font-size:17px}.tk th,.tk td{text-align:left;padding:11px 16px 11px 0;border-top:1px solid var(--bd);vertical-align:top}.nw{white-space:nowrap}.tk thead th{border-top:0;font-weight:600}.bol2{margin-top:64px;padding-top:8px;border-top:3px solid currentColor}.dg2{display:inline-block;background:#1650cb;color:#fff;text-decoration:none;font-weight:600;padding:13px 22px;border-radius:8px}@media(max-width:560px){.tk table{font-size:16px}.tk th,.tk td{padding-right:12px}}\n'
    s=f'''<!DOCTYPE html>
<html lang="{T['l']}">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{T['t']} | AGIChainAI</title>
<meta name="description" content="{T['d']}">
<meta name="robots" content="index, follow"><link rel="canonical" href="{A}{T['f']}.html"><link rel="alternate" hreflang="en" href="{A}token-file.html"><link rel="alternate" hreflang="tr" href="{A}token-dosyasi.html">
<meta property="og:type" content="article"><meta property="og:url" content="{A}{T['f']}.html"><meta property="og:title" content="{T['t']}"><meta property="og:description" content="{T['d']}"><meta property="og:image" content="https://agichainai.com/images/og-image.png">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="/assets/site.css">
<style>{css}</style>
</head>
<body>
<header></header>
<main class="w">
<p class="dil"><a href="/pages/{T['o']}.html" lang="{T['ol']}" hreflang="{T['ol']}">{T['od']}</a></p>
{T['g']}
</main>
<footer></footer>
</body>
</html>
'''
    f=f"pages/{T['f']}.html"; open(f,'w').write(s); kabuk.uygula(f); return f
if __name__=='__main__': print(uret(EN),uret(TR))

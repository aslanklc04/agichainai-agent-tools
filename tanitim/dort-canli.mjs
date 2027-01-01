const h={headers:{'user-agent':'agichainai-live-check'}},U='https://agichainai.com/';
for(let i=0;i<20;i++){const r=await fetch(U+'assets/film.js?'+Date.now(),h);if(r.ok||i==19)break;await new Promise(r=>setTimeout(r,20000))}
const S=(await(await fetch(U+'sitemap.xml?'+Date.now(),h)).text()).match(/<loc>[^<]+/g).map(x=>x.slice(5));let yok=[],var_=0;
for(const u of S){const r=await fetch(u+'?'+Date.now(),h),t=await r.text();/html/.test(r.headers.get('content-type'))&&(r.ok&&t.includes('data-film')&&t.includes('/assets/film.js')?var_++:yok.push(r.status+' '+u.slice(U.length)))}
const f=await Promise.all(['meydan','selam','kontrol','is','dovus','dukkan','borsa','beceri','duello','yol'].map(async a=>a+(await fetch(U+`assets/film/${a}.mp4`,h)).status));
console.log('####',var_,'/',S.length,'yok:',yok.join(', '),f.join(' '));

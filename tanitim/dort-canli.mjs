// Yalnız herkese açık sayfa ve dosyalar açılıyor mu?
const h={headers:{'user-agent':'agichainai-live-check'}},U='https://agichainai.com/',K='https://agichainai-notary.aslanklc04.workers.dev';
for(let i=0;i<26;i++){const a=await fetch(K+'/film',h),b=await fetch(U+'assets/studio.js',h);if((a.ok&&b.ok)||i==25){console.log('####',a.status,(await a.text()).slice(0,240));
console.log('####',(await Promise.all(['pages/film-studio.html','pages/film-studyosu.html','assets/studio.js','assets/studio/ornek-tr.mp4',...['meydan','selam','is','dukkan','kontrol','duello','yol'].map(x=>`assets/studio/${x}.mp4`),'assets/studio/sicak.m4a'].map(async p=>p.split('/').pop()+' '+(await fetch(U+p,h)).status))).join(', '));break}await new Promise(r=>setTimeout(r,20000))}

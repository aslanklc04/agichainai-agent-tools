// Yedekli okuma (25 Aralık 2026): bir Base sunucusu takılınca 4-8 saniye beklemek yerine, kısa süre cevap gelmezse aynı soru sıradakine de gider; ilk sağlam cevap kullanılır.
// Yalnız OKUMA istemcisinde kullanılır; işlem gönderen cüzdan istemcisi eski yolda kalır.
const TAKILDI = new Map(); // adres → son takılma anı; yalnız bu çalışan kopyanın belleğinde, bir dakika sona atmak için
export function yedekliFetch(liste, { bekle = 700, ceza = 60_000, fetchFn = (u, i) => fetch(u, i), takildi = TAKILDI } = {}) {
  return (_, init = {}) => new Promise((ok, no) => {
    const yavas = (u) => Date.now() - (takildi.get(u) || 0) < ceza, adresler = [...liste.filter((u) => !yavas(u)), ...liste.filter(yavas)];
    let sira = 0, acik = 0, bitti = false, son = null, sayac = null; const D = [];
    const bitir = (f, x) => { if (bitti) return; bitti = true; clearTimeout(sayac); f(x); for (const d of D) if (!d.tamam) { if (f === ok && Date.now() - d.t >= bekle) takildi.set(d.u, Date.now()); d.k.abort(); } };
    const sonraki = () => {
      clearTimeout(sayac); if (bitti) return; if (sira >= adresler.length) { if (!acik) son instanceof Response ? bitir(ok, son) : bitir(no, son || new Error("no server answered")); return; }
      const u = adresler[sira++], d = { u, t: Date.now(), k: new AbortController(), tamam: false }; D.push(d); acik++; if (sira < adresler.length) sayac = setTimeout(sonraki, bekle);
      const kapat = (x) => { d.tamam = true; if (!bitti) takildi.set(u, Date.now()); acik--; if (!bitti) { if (!(son instanceof Response) || x instanceof Response) son = x; sonraki(); } };
      Promise.resolve().then(() => fetchFn(u, { ...init, signal: init.signal ? AbortSignal.any([init.signal, d.k.signal]) : d.k.signal })).then(async (r) => { const m = await r.text(), y = new Response(m, { status: r.status, headers: { "content-type": "application/json" } }); if (r.status === 200 && /^\s*[[{]/.test(m)) { d.tamam = true; acik--; bitir(ok, y); } else kapat(y); }).catch(kapat);
    };
    sonraki();
  });
}

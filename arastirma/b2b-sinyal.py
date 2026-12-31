# 31 Ara 2026: işe alım sinyali / şirket-kişi verisi kategorisinde x402 satıcılarının 30 günlük ödeyen ve cirosu.
# Girdi: katalog/indeks.json (p = mikro-USDC fiyat, c30 = 30 gün çağrı, u30 = 30 gün tekil ödeyen, t = ödeme adresi; adres yazılmaz).
import json, re, statistics as st, collections, sys
d = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "katalog/indeks.json"))
kat = {
 "is_ilani": r"\b(job|jobs|hiring|career|vacanc|recruit|posting)",
 "sirket_veri": r"\b(company|firmograph|enrich|business info|organization profile|crunchbase|domain info)",
 "kisi_lead": r"\b(lead|prospect|contact|email find|people search|person|linkedin|apollo|decision maker)",
}
own = re.compile(r"agichainai", re.I)
for ad, rx in kat.items():
    R = re.compile(rx, re.I); sat = collections.defaultdict(lambda: {"u": 0, "rev": 0.0, "n": 0, "ad": ""})
    for x in d["kaynaklar"]:
        metin = (x.get("u") or "") + " " + (x.get("d") or "")
        if not R.search(metin) or not x.get("t"): continue
        s = sat[x["t"]]; s["n"] += 1; s["u"] += x.get("u30") or 0; s["rev"] += (x.get("p") or 0) / 1e6 * (x.get("c30") or 0)
        s["ad"] = re.sub(r"^https?://([^/]+).*", r"\1", x["u"]); s["own"] = bool(own.search(x["u"]))
    L = sorted(sat.values(), key=lambda s: -s["rev"]); dis = [s for s in L if not s.get("own")]
    revs = [s["rev"] for s in dis]
    print(f"== {ad}: satıcı {len(dis)}, uç {sum(s['n'] for s in dis)}, toplam 30g ciro {sum(revs):.2f} $, ortanca {st.median(revs) if revs else 0:.3f} $")
    print(f"   ciro>0: {sum(r>0 for r in revs)}, ≥10$: {sum(r>=10 for r in revs)}, ≥86$: {sum(r>=86 for r in revs)}, ≥2000$ (≈500$/hf): {sum(r>=2000 for r in revs)}")
    for s in dis[:8]: print(f"   {s['ad'][:40]:40} uç {s['n']:3} ödeyen(u30 toplam) {s['u']:6} ciro {s['rev']:9.2f} $")
    for s in L:
        if s.get("own"): print(f"   [biz] {s['ad'][:40]} uç {s['n']} ödeyen {s['u']} ciro {s['rev']:.2f} $")

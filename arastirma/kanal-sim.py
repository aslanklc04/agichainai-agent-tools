# Aracı kanal simülasyonu (salt okuma): katalog/indeks.json'dan aracıların (Apify x402 jetonu,
# StableEnrich, BlockRun, Orthogonal) 30 günlük ödeyen/gelir dağılımı. Adres yazmaz.
import json, collections, sys
from urllib.parse import urlparse
d = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "katalog/indeks.json"))["kaynaklar"]
for host in ["agi.apify.com", "stableenrich.dev", "blockrun.ai", "x402.orthogonal.com"]:
    R = [r for r in d if urlparse(r["u"]).netloc == host]
    P = collections.defaultdict(lambda: [0, 0, 0.0])
    for r in R:
        s = urlparse(r["u"]).path.strip("/").split("/")
        k = s[1] if host == "stableenrich.dev" and len(s) > 1 else "/".join(s[2:4]) if host == "blockrun.ai" else s[0]
        p = P[k]; p[0] += r["c30"] or 0; p[1] = max(p[1], r["u30"] or 0); p[2] += (r["c30"] or 0) * r["p"] / 1e6
    g = sorted(v[2] for v in P.values())
    print(host, "uç", len(R), "sağlayıcı", len(P), "gelir30 $%.0f" % sum(g), "ortanca sağlayıcı $%.2f" % (g[len(g) // 2] if g else 0),
          "en çok ödeyen", max((v[1] for v in P.values()), default=0))

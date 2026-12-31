# 31 Ara 2026: ön ödemeli kredi / paket uçları olan x402 satıcıları diğerlerinden çok mu kazanıyor? Bizde ne getirir?
# Girdi: katalog/indeks.json (p = mikro-USDC, c30 = 30 gün çağrı, u30 = 30 gün tekil ödeyen, t = ödeme adresi; adres yazılmaz).
import json, re, statistics as st, collections, sys
d = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "katalog/indeks.json"))["kaynaklar"]
R = re.compile(r"\b(credits?|top-?up|prepaid|subscription|subscribe|monthly plan|day pass|bundle|pack of|quota)\b", re.I)
tot = collections.defaultdict(lambda: [0, 0.0]); pk = {}
for x in d:
    t = x.get("t")
    if not t: continue
    rev = (x.get("p") or 0) / 1e6 * (x.get("c30") or 0); tot[t][0] += x.get("u30") or 0; tot[t][1] += rev
    if R.search((x.get("u") or "") + " " + (x.get("d") or "")): pk[t] = re.sub(r"^https?://([^/]+).*", r"\1", x["u"])
P = [tot[t][1] for t in pk]; O = [tot[t][1] for t in tot if t not in pk]
print(f"paket/kredi uçlu satıcı {len(P)}: ortanca 30g ciro {st.median(P):.2f} $, ≥86 $: {sum(r>=86 for r in P)} (%{100*sum(r>=86 for r in P)/len(P):.1f})")
print(f"diğer satıcı {len(O)}: ortanca {st.median(O):.2f} $, ≥86 $: {sum(r>=86 for r in O)} (%{100*sum(r>=86 for r in O)/len(O):.1f})")
print("≥86 $ olan paket satıcıları (ödeyen, ciro):")
for t in sorted(pk, key=lambda t: -tot[t][1]):
    if tot[t][1] >= 86: print(f"  {pk[t][:40]:40} ödeyen {tot[t][0]:5}  ciro {tot[t][1]:10.2f} $")
# Bizim için: ölçüt haftada 20 $ = 30 günde ~86 $. Kaç paket alıcısı gerekir?
for paket in (1, 5, 20):
    print(f"paket {paket} $: ayda {86/paket:.0f} paket satışı gerekir")
# Bugünkü taban (huni 26-31 Ara): 6 günde 3 ücretli çağrı, MCP'de günde ~0,5 ödeme duvarı. İyimser: ayda 15 tekil ödeyen, %30'u 5 $ paket alır.
for odeyen, oran, paket in ((5, .3, 5), (15, .3, 5), (15, 1.0, 5), (40, .3, 5)):
    print(f"ayda {odeyen} ödeyen × %{oran*100:.0f} × {paket} $ = {odeyen*oran*paket:.1f} $/ay (hedef 86 $)")

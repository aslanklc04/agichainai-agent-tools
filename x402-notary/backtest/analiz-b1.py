# B1 geri testinin ara kaydını (b1-<tarih>-ara.json) ölçer. Takas sayımı tamamlanmadığında kullanılır:
# yalnız RUG etiketi (LP arzı b1→b7 en az %80 düştü) ve bilgi amaçlı ÇÖKÜŞ (WETH rezervi %90+ düştü).
import json, sys, collections
d = json.load(open(sys.argv[1]))
VERGI = {"HONEYPOT","BUY_FAILS","SELL_TAX_EXTREME","SELL_TAX_HIGH","BUY_TAX_EXTREME","BUY_TAX_HIGH"}
S = []
for o in d:
    k = o["kontrol"]; a, b = o["d1"], o["d7"]
    l1, l7, w1, w7 = int(a["lpArz"]), int(b["lpArz"]), int(a["weth"]), int(b["weth"])
    kod = [r["code"] for r in k.get("risks", []) if r["level"] != "info"]
    S.append(dict(v=k["verdict"], kod=kod, rug=l1 > 0 and l7 * 5 <= l1, cokus=w7 * 10 < w1,
                  isaret=k["verdict"] in ("DANGER","CAUTION"), danger=k["verdict"]=="DANGER",
                  vergidisi=k["verdict"] in ("DANGER","CAUTION") and not any(c in VERGI for c in kod),
                  w1=w1/1e18, sim=(k.get("simulation") or {}).get("simulated")))
g = [s for s in S if s["v"] != "ERROR"]
pct = lambda a, b: round(100*a/b, 1) if b else None
def olc(ad, kotu_fn):
    K = [s for s in g if kotu_fn(s)]; I = [s for s in g if not kotu_fn(s)]
    Y = [s for s in K if s["isaret"]]
    print(f"\n[{ad}] kötü {len(K)}/{len(g)} | yakalama {pct(len(Y),len(K))}% | yanlış alarm {pct(sum(s['isaret'] for s in I),len(I))}% | vergi-dışı {pct(sum(s['vergidisi'] for s in Y),len(Y))}%"
          f" | yalnız DANGER: yakalama {pct(sum(s['danger'] for s in K),len(K))}%, yanlış alarm {pct(sum(s['danger'] for s in I),len(I))}%")
    return K, I
print("hüküm:", dict(collections.Counter(s["v"] for s in S)), "| simüle edilen:", sum(1 for s in g if s["sim"]))
print("kod sıklığı:", collections.Counter(c for s in g for c in s["kod"]).most_common())
olc("RUG (LP -%80)", lambda s: s["rug"])
olc("RUG ya da ÇÖKÜŞ (WETH -%90)", lambda s: s["rug"] or s["cokus"])
K, I = olc("ÇÖKÜŞ", lambda s: s["cokus"])
# Tek başına "likidite kilitsiz" kuralının değeri: LIQUIDITY_REMOVABLE olan/olmayanlarda rug oranı
for kodad in ["LIQUIDITY_REMOVABLE","LIQUIDITY_PARTLY_LOCKED","OWNER_CAN_CHANGE_FEES","OWNER_CAN_BLACKLIST","OWNER_CAN_MINT","HONEYPOT","SELL_TAX_HIGH","SELL_TAX_EXTREME"]:
    v = [s for s in g if kodad in s["kod"]]; y = [s for s in g if kodad not in s["kod"]]
    if v: print(f"{kodad}: n={len(v)} rug {pct(sum(s['rug'] for s in v),len(v))}% (olmayanlarda {pct(sum(s['rug'] for s in y),len(y))}%), çöküş {pct(sum(s['cokus'] for s in v),len(v))}% (olmayanlarda {pct(sum(s['cokus'] for s in y),len(y))}%)")
print("taban oranlar: rug", pct(sum(s['rug'] for s in g),len(g)), "% | çöküş", pct(sum(s['cokus'] for s in g),len(g)), "% | SAFE/UNVERIFIED içinde rug:", sum(s['rug'] for s in g if not s['isaret']), "/", sum(1 for s in g if not s['isaret']))

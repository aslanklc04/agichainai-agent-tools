// 1.13.6: AGI tutma penceresi gerçek 24 saat (blok süresi ölçülür), parça sınırı aşılırsa kapalı başarısız olur.
import assert from "node:assert";
import { enDusukBakiye, pencereBlokHesapla, _pencereSifirla } from "../src/holder.js";
const A = "0x0000000000000000000000000000000000000abc", AGI = "0x77c444d787400be0DCE69626ef1234ce7E0CEE80";
const SON = 70_000_000n;
const sahte = ({ blokSn = 0.2, araliklar = [], tavan = 1_000_000n, kayitlar = [] } = {}) => ({
  getBlockNumber: async () => SON,
  getBlock: async ({ blockNumber }) => ({ timestamp: BigInt(Math.round(Number(blockNumber) * blokSn)) }),
  readContract: async () => 5000n,
  getLogs: async ({ fromBlock, toBlock, args }) => { araliklar.push([fromBlock, toBlock]); if (toBlock - fromBlock + 1n > tavan) throw new Error("block range too large"); return kayitlar.filter((l) => l.blockNumber >= fromBlock && l.blockNumber <= toBlock && (args.to ? l.args.to === A : l.args.from === A)); },
});
let n = 0;
_pencereSifirla(); assert.equal(await pencereBlokHesapla(sahte(), SON, 1), 432000n); n++;
_pencereSifirla(); assert.equal(await pencereBlokHesapla(sahte({ blokSn: 2 }), SON, 1), 43200n); n++;
{ _pencereSifirla(); const araliklar = []; const r = await enDusukBakiye({ okur: sahte({ araliklar }), agi: AGI, adres: A });
  assert.equal(r.fromBlock, SON - 432000n); assert.equal(araliklar.length, 18); n++; }
{ // 20 saat önce gelen 4000 AGI: en düşük bakiye 1000 (eski 2,4 saatlik pencere 5000 derdi)
  _pencereSifirla(); const once = SON - 360000n;
  const r = await enDusukBakiye({ okur: sahte({ kayitlar: [{ blockNumber: once, logIndex: 0, transactionHash: "0x1", args: { from: "0x0000000000000000000000000000000000000001", to: A, value: 4000n } }] }), agi: AGI, adres: A });
  assert.equal(r.minBalance, 1000n); n++; }
{ _pencereSifirla(); await assert.rejects(enDusukBakiye({ okur: sahte({ tavan: 2000n }), agi: AGI, adres: A }), /too many log queries/); n++; }
console.log(`hold-pencere: ${n}/5`);

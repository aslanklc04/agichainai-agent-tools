// Salt okuma: projenin cüzdanlarına gelen NFT'leri (ERC-721 ve ERC-1155) Base'de doğrudan zincir kayıtlarından bulur
// (Transfer / TransferSingle / TransferBatch logları), sonra her kontratın adını, sembolünü, şu anki sahibini ve
// tokenURI'sini okur. İmza yok, işlem yok, NFT içindeki bağlantılara gidilmez.
import fs from "node:fs";
const RPC = ["https://mainnet.base.org", "https://base-rpc.publicnode.com", "https://base.drpc.org", "https://base.llamarpc.com"];
const CUZDAN = { Founder: "0x0F3A5d0f1977c2b3863a6903eD18568C55700426" };
const T721 = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const T1155S = "0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62", T1155B = "0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb";
const p = (a) => "0x" + a.slice(2).toLowerCase().padStart(64, "0");
const rpc = async (method, params) => { let son; for (const u of RPC) { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15000) }).then((x) => x.json()); if (r.result !== undefined) return r.result; son = r.error; } catch (e) { son = String(e); } } throw new Error(JSON.stringify(son).slice(0, 200)); };
const str = (hex) => { try { const b = Buffer.from(hex.slice(2), "hex"); if (b.length < 64) return null; const len = Number(BigInt("0x" + b.subarray(32, 64).toString("hex"))); return b.subarray(64, 64 + len).toString("utf8"); } catch { return null; } };
const call = async (to, data) => { try { return await rpc("eth_call", [{ to, data }, "latest"]); } catch { return null; } };
const son = Number(await rpc("eth_blockNumber", []));
const BAS = son - Number(process.env.NFT_GUN || 25) * 43200; // ~2 s blocks
const ADIM = Number(process.env.NFT_ADIM || 2000);
const out = { at: new Date().toISOString(), bloklar: [BAS, son], cuzdanlar: {} };
for (const [ad, a] of Object.entries(CUZDAN)) {
  const bulunan = [];
  for (let b = BAS; b <= son; b += ADIM) {
    const aralik = { fromBlock: "0x" + b.toString(16), toBlock: "0x" + Math.min(son, b + ADIM - 1).toString(16) };
    for (const topics of [[T721, null, p(a)], [[T1155S, T1155B], null, null, p(a)]]) {
      let logs = []; try { logs = await rpc("eth_getLogs", [{ ...aralik, topics }]); } catch (e) { out.hatalar = (out.hatalar || 0) + 1; out.ilkHata ??= String(e.message || e); }
      for (const l of logs) if (topics[0] === T721 ? l.topics.length === 4 : true) bulunan.push({ kontrat: l.address, tur: topics[0] === T721 ? "ERC-721" : "ERC-1155", id: topics[0] === T721 ? BigInt(l.topics[3]).toString() : null, kimden: "0x" + l.topics[topics[0] === T721 ? 1 : 2].slice(26), blok: Number(l.blockNumber), tx: l.transactionHash });
    }
  }
  for (const x of bulunan) {
    x.ad = str(await call(x.kontrat, "0x06fdde03") || "0x"); x.sembol = str(await call(x.kontrat, "0x95d89b41") || "0x");
    if (x.id) { const o = await call(x.kontrat, "0x6352211e" + BigInt(x.id).toString(16).padStart(64, "0")); x.suankiSahip = o ? "0x" + o.slice(26) : null; const u = await call(x.kontrat, "0xc87b56dd" + BigInt(x.id).toString(16).padStart(64, "0")); x.tokenURI = u ? String(str(u)).slice(0, 200) : null; }
    const tx = await rpc("eth_getTransactionByHash", [x.tx]).catch(() => null); x.txGonderen = tx?.from; x.txHedef = tx?.to;
  }
  out.cuzdanlar[ad] = bulunan;
}
fs.mkdirSync("checks", { recursive: true });
fs.writeFileSync(`checks/nft-${out.at.slice(0, 10)}.json`, JSON.stringify(out, null, 1));
console.log("NFT " + JSON.stringify(out).slice(0, 8000));

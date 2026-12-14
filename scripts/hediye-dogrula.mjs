// Salt okuma: hediye sözleşmesinin ayarları, kaynağı ve AGI bakiyesi. İmza yok.
const RPC = ["https://base-rpc.publicnode.com", "https://mainnet.base.org", "https://base.drpc.org"];
const ADRESLER = ["0x463c9b987cd6709a8e5c21cf3f652d7bcfad55d0", "0x755b6954d846bd5fa89648bbfbea7864a024824a", "0x918d1c6f698c5612e9247725648fe4770a8c97be"];
const AGI = "0x77c444d787400be0DCE69626ef1234ce7E0CEE80";
const cagir = async (m, p) => { for (const u of RPC) { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: p }) }).then((x) => x.json()); if (r.result !== undefined) return r.result; } catch {} } return null; };
for (const H of ADRESLER) {
const oku = (sel) => cagir("eth_call", [{ to: H, data: sel }, "latest"]);
const adr = (v) => v && "0x" + v.slice(-40);
const SEL = {"agi": "0x83b98105", "miktar": "0x923aa50a", "kontenjan": "0x9a92593e", "sahip": "0x8574cd14", "dagitici": "0x09117777", "durduruldu": "0x389af6da", "verilen": "0x8d134c90", "kalan": "0x373bf6ba"};
const s = (f) => SEL[f.replace("()", "")];
const code = await cagir("eth_getCode", [H, "latest"]);
const out = { codeBytes: code ? (code.length - 2) / 2 : null };
for (const f of ["agi", "miktar", "kontenjan", "sahip", "dagitici", "durduruldu", "verilen", "kalan"]) out[f] = await oku(s(f + "()"));
out.agi = adr(out.agi); out.sahip = adr(out.sahip); out.dagitici = adr(out.dagitici);
for (const f of ["miktar", "kontenjan", "verilen", "kalan", "durduruldu"]) out[f] = out[f] && BigInt(out[f]).toString();
const b = await cagir("eth_call", [{ to: AGI, data: "0x70a08231" + H.slice(2).padStart(64, "0") }, "latest"]);
out.agiBalance = b && (BigInt(b) / 10n ** 18n).toString();
out.adres = H;
console.log("HEDIYE " + JSON.stringify(out));
}

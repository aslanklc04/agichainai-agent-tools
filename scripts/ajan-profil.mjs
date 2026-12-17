// Read-only profile of a paying wallet: all ERC-20 transfers (Blockscout API), counterparties, cadence. Never signs.
const A = "0xeda6e1203f26d0e68a0d57c10317ae03a093d776", REL = "0x68a96f41ff1e9f2e7b591a931a4ad224e7c07863";
const BS = "https://base.blockscout.com/api/v2";
const al = async (u) => { const r = await fetch(u, { headers: { accept: "application/json" } }); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); };
const tum = async (yol) => { let out = [], q = ""; for (let i = 0; i < 40; i++) { const j = await al(BS + yol + (yol.includes("?") ? "&" : "?") + q); out = out.concat(j.items || []); if (!j.next_page_params) break; q = new URLSearchParams(j.next_page_params).toString(); } return out; };
for (const [ad, adr] of [["payer", A], ["relayer", REL]]) {
  try { const i = await al(BS + "/addresses/" + adr); console.log("AJAN", ad, "info", JSON.stringify({ is_contract: i.is_contract, name: i.name, ens: i.ens_domain_name, tags: (i.public_tags || []).map((t) => t.display_name), coin: i.coin_balance, has_logs: i.has_logs, created_by: i.creator_address_hash })); } catch (e) { console.log("AJAN", ad, "info-fail", e.message); }
  try { const c = await al(BS + "/addresses/" + adr + "/counters"); console.log("AJAN", ad, "counters", JSON.stringify(c)); } catch (e) { console.log("AJAN", ad, "counters-fail", e.message); }
}
try {
  const tr = await tum("/addresses/" + A + "/token-transfers?type=ERC-20");
  console.log("AJAN payer transfers", tr.length);
  const kar = {};
  for (const t of tr) {
    const yon = t.from.hash.toLowerCase() === A ? "OUT" : "IN", karsi = yon === "OUT" ? t.to.hash : t.from.hash;
    const v = Number(t.total.value) / 10 ** Number(t.total.decimals || 6);
    const k = yon + " " + karsi + " " + (yon === "OUT" ? (t.to.name || "") : (t.from.name || "")) + " " + t.token.symbol;
    kar[k] = kar[k] || { n: 0, sum: 0, ilk: t.timestamp, son: t.timestamp, method: t.method };
    kar[k].n++; kar[k].sum += v; if (t.timestamp < kar[k].ilk) kar[k].ilk = t.timestamp; if (t.timestamp > kar[k].son) kar[k].son = t.timestamp;
  }
  for (const [k, o] of Object.entries(kar).sort((a, b) => b[1].n - a[1].n).slice(0, 40)) console.log("AJAN payer cp", k, JSON.stringify({ n: o.n, sum: +o.sum.toFixed(6), ilk: o.ilk, son: o.son, method: o.method }));
  const gun = {}; for (const t of tr) { const d = t.timestamp.slice(0, 10); gun[d] = (gun[d] || 0) + 1; }
  console.log("AJAN payer perDay", JSON.stringify(gun));
} catch (e) { console.log("AJAN payer transfers-fail", e.message); }
try { const tr = await al(BS + "/addresses/" + REL + "/transactions"); console.log("AJAN relayer recentTxCount", (tr.items || []).length, "to", JSON.stringify([...new Set((tr.items || []).map((x) => x.to?.hash))].slice(0, 5)), "methods", JSON.stringify([...new Set((tr.items || []).map((x) => x.method))])); } catch (e) { console.log("AJAN relayer tx-fail", e.message); }

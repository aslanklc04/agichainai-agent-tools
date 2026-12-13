// Salt okuma: projenin cüzdanlarındaki NFT'leri (Base ve Ethereum) Blockscout'tan listeler ve her birinin kontratını
// tanımlar (doğrulanmış mı, ad, ilk işlem, gönderen). İmza yok, işlem yok, NFT'lerin bağlantılarına gidilmez.
import fs from "node:fs";
const CUZDAN = { Founder: "0x0F3A5d0f1977c2b3863a6903eD18568C55700426", Treasury: "0xd92c9311941e486a1cE7Ef7f33e5Eb6ae67159d7", Rewards: "0x3FdF54A1D7379Ab484AFdc1Fb3574F67BcC7CaAD", "Liquidity reserve": "0xB4D2dBa940336B131a067c4093B1e7Bc845106CD" };
const AG = { base: "https://base.blockscout.com/api/v2", ethereum: "https://eth.blockscout.com/api/v2" };
const al = async (u) => { try { const r = await fetch(u, { headers: { "user-agent": "agichainai-nft-check" }, signal: AbortSignal.timeout(20000) }); return r.ok ? r.json() : { hata: r.status }; } catch (e) { return { hata: String(e.message || e) }; } };
const out = { at: new Date().toISOString(), cuzdanlar: {} };
for (const [ad, a] of Object.entries(CUZDAN)) for (const [ag, api] of Object.entries(AG)) {
  const j = await al(`${api}/addresses/${a}/nft?type=ERC-721,ERC-404,ERC-1155`);
  const items = (j.items || []).map((n) => ({ ag, kontrat: n.token?.address_hash || n.token?.address, ad: n.token?.name, sembol: n.token?.symbol, tur: n.token_type || n.token?.type, id: n.id, adet: n.value, sahipSayisi: n.token?.holders_count || n.token?.holders, isim: n.metadata?.name, aciklama: String(n.metadata?.description || "").slice(0, 300), harici: n.external_app_url || n.metadata?.external_url || null }));
  for (const x of items) {
    const k = await al(`${api}/addresses/${x.kontrat}`);
    x.kontratDogrulanmis = k.is_verified ?? null; x.kontratAdi = k.name ?? null; x.yaratici = k.creator_address_hash ?? null;
    const tr = await al(`${api}/addresses/${a}/token-transfers?type=${x.tur || "ERC-721"}&token=${x.kontrat}`);
    x.transferler = (tr.items || []).slice(0, 3).map((t) => ({ zaman: t.timestamp, kimden: t.from?.hash, kime: t.to?.hash, tx: t.transaction_hash, yontem: t.method }));
  }
  out.cuzdanlar[`${ad} ${ag}`] = j.hata ? { hata: j.hata } : items;
}
fs.mkdirSync("checks", { recursive: true });
fs.writeFileSync(`checks/nft-${out.at.slice(0, 10)}.json`, JSON.stringify(out, null, 1));
console.log("NFT " + JSON.stringify(out).slice(0, 6000));

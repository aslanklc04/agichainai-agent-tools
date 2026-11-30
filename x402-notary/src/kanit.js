// Scam registry evidence check: turns a report into a yes/no recommendation for the arbiter.
// Evidence document (JSON, its keccak256 goes on-chain as kanitHash):
//   { "version": 1, "chainId": 8453, "target": "0x…", "category": 1,
//     "victimTxs": ["0x…"],            // transactions in which a victim sent funds to the target
//     "description": "short, factual; no personal data" }
// A tx counts when it succeeded, was signed by someone other than the target, and either sent ETH to the
// target or moved ERC-20 tokens to the target. Claims are not checked; only on-chain facts are.
import { getAddress, isAddress, keccak256, toBytes } from "viem";

const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const pad = (a) => "0x" + "0".repeat(24) + a.slice(2).toLowerCase();

export const kanitHash = (belge) => keccak256(toBytes(typeof belge === "string" ? belge : JSON.stringify(belge)));

export async function kanitDogrula(okur, belge, { chainId = 8453, enAz = 1 } = {}) {
  const sorun = [];
  if (!belge || belge.version !== 1) sorun.push("version must be 1");
  if (Number(belge?.chainId) !== chainId) sorun.push(`chainId must be ${chainId}`);
  if (!isAddress(String(belge?.target || ""))) sorun.push("target must be an address");
  const txler = Array.isArray(belge?.victimTxs) ? [...new Set(belge.victimTxs.map(String))].slice(0, 20) : [];
  if (!txler.length) sorun.push("victimTxs must list at least one transaction hash");
  if (String(belge?.description || "").length > 1000) sorun.push("description is limited to 1000 characters");
  if (sorun.length) return { recommendation: "reject", verifiedTxs: [], problems: sorun };

  const hedef = getAddress(belge.target);
  const dogru = [];
  const kurbanlar = new Set();
  for (const h of txler) {
    if (!/^0x[0-9a-fA-F]{64}$/.test(h)) { sorun.push(`${h}: not a transaction hash`); continue; }
    let tx, rc;
    try { [tx, rc] = await Promise.all([okur.getTransaction({ hash: h }), okur.getTransactionReceipt({ hash: h })]); }
    catch { sorun.push(`${h}: not found`); continue; }
    if (rc.status !== "success") { sorun.push(`${h}: failed on-chain`); continue; }
    const gonderen = getAddress(tx.from);
    if (gonderen === hedef) { sorun.push(`${h}: sent by the target itself`); continue; }
    const ethGitti = tx.to && getAddress(tx.to) === hedef && tx.value > 0n;
    // Any ERC-20 Transfer to the target inside a transaction the victim signed (direct sends, and e.g. a vault
    // withdrawal paid out to the target, where the Transfer comes from the vault rather than the victim).
    const tokenGitti = rc.logs.some((l) => l.topics[0] === TRANSFER && l.topics.length === 3 && l.topics[2]?.toLowerCase() === pad(hedef) && l.topics[1]?.toLowerCase() !== pad(hedef));
    if (ethGitti || tokenGitti) { dogru.push(h); kurbanlar.add(gonderen); }
    else sorun.push(`${h}: does not move funds from its sender to the target`);
  }
  return {
    recommendation: dogru.length >= enAz ? "accept" : "reject",
    verifiedTxs: dogru,
    distinctVictims: kurbanlar.size,
    problems: sorun,
    note: "Only shows that funds moved to the target. The arbiter still reads the description; a single payment can be a normal trade.",
  };
}

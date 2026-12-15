// One-signature flow (EIP-5792 wallet_sendCalls). Approve + authorize + (wrap ETH) + deposit + borrow are sent as one
// ATOMIC batch: every call succeeds or nothing happens. Wallets without atomic batching keep the step-by-step flow.
// Non-custodial: the user's own wallet signs and executes the batch.
import { encodeFunctionData, numberToHex } from "viem";
import { islem, WETH_ABI } from "./borc.js";

/** "supported" (atomic now) | "ready" (wallet can upgrade the account, asks the user) | null (use separate steps). */
export async function topluDestek(saglayici, hesap, chainId) {
  const ag = numberToHex(chainId);
  try {
    const c = await saglayici.request({ method: "wallet_getCapabilities", params: [hesap, [ag]] });
    const bul = (k) => Object.entries(c || {}).find(([a]) => { try { return BigInt(a) === BigInt(k); } catch { return false; } })?.[1];
    const s = bul(ag)?.atomic?.status ?? bul("0x0")?.atomic?.status;
    return s === "supported" || s === "ready" ? s : null;
  } catch { return null; }
}

/**
 * The calls behind one borrow. `eksikWeth` > 0 wraps that much of the user's ETH first. The bundle permission is given
 * only when missing, and then taken back at the end of the same batch, so nothing stays open on the user's position.
 */
export function borcCagrilari({ P, marketParams, teminat, borc, maxLtv, komisyonAlici, sonTarih, izin = 0n, yetkili = false, eksikWeth = 0n }) {
  const c = [];
  if (eksikWeth > 0n) c.push({ to: P.teminat, data: encodeFunctionData({ abi: WETH_ABI, functionName: "deposit" }), value: eksikWeth });
  if (teminat > 0n && izin < teminat) c.push(islem.onay(P.teminat, P.blueBundlesV1, teminat));
  if (!yetkili) c.push(islem.yetki(P.morpho, P.blueBundlesV1, true));
  c.push(islem.teminatVeBorc({ bundles: P.blueBundlesV1, marketParams, teminat, borc, maxLtv, komisyonAlici, sonTarih }));
  if (!yetkili) c.push(islem.yetki(P.morpho, P.blueBundlesV1, false));
  return c;
}

/** Repay everything and take the collateral back; leftover USDC approval and the bundle permission are removed. */
export function odemeCagrilari({ P, marketParams, azamiOdeme, teminatCek, sonTarih, yetkili = false }) {
  const c = [islem.onay(P.usdc, P.blueBundlesV1, azamiOdeme)];
  if (!yetkili) c.push(islem.yetki(P.morpho, P.blueBundlesV1, true));
  c.push(islem.odeVeCek({ bundles: P.blueBundlesV1, marketParams, tumu: true, azamiOdeme, teminatCek, sonTarih }));
  if (!yetkili) c.push(islem.yetki(P.morpho, P.blueBundlesV1, false));
  c.push(islem.onay(P.usdc, P.blueBundlesV1, 0n));
  return c;
}

const hex = (c) => ({ to: c.to, data: c.data || "0x", value: numberToHex(c.value || 0n) });

/** Best-effort dry run of the whole batch (eth_simulateV1). Throws only when the node says a call reverts. */
export async function topluDene(okur, hesap, cagrilar) {
  let r;
  try { r = await okur.request({ method: "eth_simulateV1", params: [{ blockStateCalls: [{ calls: cagrilar.map((c) => ({ from: hesap, ...hex(c) })) }] }, "latest"] }); }
  catch { return false; } // node without eth_simulateV1: the wallet's own simulation and the atomic batch still protect the user
  const i = (r?.[0]?.calls || []).findIndex((x) => x.status !== "0x1");
  if (i >= 0) throw new Error(`Step ${i + 1} of the batch would fail (${String(r[0].calls[i].error?.message || "reverted").slice(0, 120)}). Nothing was sent.`);
  return true;
}

/** Errors after which nothing was submitted, so falling back to separate steps cannot borrow twice. */
export const ADIM_ADIM_KODLARI = new Set([4200, 5700, 5710, 5740, 5750, 5760, -32601]);
const hataKodu = (e) => e?.code ?? e?.cause?.code ?? e?.data?.originalError?.code;

/**
 * Sends the batch. Returns { hash } once confirmed, or { adimAdim: true } when the wallet refused batching before
 * sending anything. A user rejection, a revert or an unclear state always throws (never retried automatically).
 */
export async function topluGonder(saglayici, { hesap, chainId, cagrilar, bekle = 2000, azamiMs = 180000, durum = () => {} }) {
  let id;
  try {
    const r = await saglayici.request({ method: "wallet_sendCalls", params: [{ version: "2.0.0", chainId: numberToHex(chainId), from: hesap, atomicRequired: true, calls: cagrilar.map(hex) }] });
    id = typeof r === "string" ? r : r?.id;
  } catch (e) {
    if (ADIM_ADIM_KODLARI.has(hataKodu(e))) return { adimAdim: true };
    throw e;
  }
  if (!id) throw new Error("The wallet gave no batch id. Check your wallet's activity before trying again.");
  durum("sent");
  const son = Date.now() + azamiMs;
  while (Date.now() < son) {
    let s = null;
    try { s = await saglayici.request({ method: "wallet_getCallsStatus", params: [id] }); } catch {}
    const kod = Number(s?.status);
    if (kod >= 200 && kod < 300) {
      const rs = [].concat(s.receipts || []);
      if (rs.some((x) => x.status === "0x0")) throw new Error("The batch failed on-chain. Nothing was borrowed.");
      return { hash: rs[rs.length - 1]?.transactionHash || null };
    }
    if (kod >= 400 && kod < 500) throw new Error("The wallet could not submit the batch. Nothing was borrowed.");
    if (kod >= 500 && kod < 600) throw new Error("The batch was reverted on-chain. Nothing was borrowed.");
    if (kod >= 600) throw new Error("Only part of the batch went through. Check your position before trying again.");
    await new Promise((r) => setTimeout(r, bekle));
  }
  throw new Error("Still waiting for the network. Check your wallet's activity before trying again; do not send twice.");
}

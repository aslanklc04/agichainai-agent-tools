// Agent Shield: a paid /tx-check verdict can come with an EIP-712 approval signed by the service wallet.
// An agent wallet (ShieldWallet) or a Safe with ShieldGuard runs a transaction only if it carries a fresh,
// unused approval for exactly that call. The check happens off-chain (simulation), the rule is enforced on-chain.
import { keccak256, getAddress, hashTypedData } from "viem";

export const SHIELD_DOMAIN = { name: "AGIChainAI Agent Shield", version: "1", chainId: 8453 };
export const SHIELD_TYPES = {
  ShieldApproval: [
    { name: "account", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "dataHash", type: "bytes32" },
    { name: "verdict", type: "uint8" },
    { name: "expiresAt", type: "uint64" },
    { name: "requestHash", type: "bytes32" },
  ],
};
export const SHIELD_VERDICT = { ALLOW: 1, WARN: 2 };
export const SHIELD_TTL_SECONDS = 600;

/**
 * Signs an approval for a checked transaction, or returns a reason why none is issued.
 * @param hesap viem local account (service wallet)
 * @param sonuc txKontrol result
 * @param istek the checked request {from,to,data?,value?}
 * @param requestHash keccak of the stable request JSON (links the approval to the paid receipt)
 */
export async function kalkanOnayi(hesap, sonuc, istek, requestHash, { chainId = SHIELD_DOMAIN.chainId, simdi = Date.now(), ttl = SHIELD_TTL_SECONDS } = {}) {
  const v = SHIELD_VERDICT[sonuc.verdict];
  if (!v) return { issued: false, reason: `no approval for a ${sonuc.verdict} verdict` };
  if (!sonuc.simulated) return { issued: false, reason: "no approval when the simulation did not run" };
  const account = getAddress(istek.from), to = getAddress(istek.to);
  if (account === to) return { issued: false, reason: "no approval for calls from a wallet to itself (settings changes go through the wallet's guardian)" };
  const data = istek.data ? String(istek.data) : "0x";
  const message = {
    account, to,
    value: BigInt(istek.value ?? 0),
    dataHash: keccak256(data),
    verdict: v,
    expiresAt: BigInt(Math.floor(simdi / 1000) + ttl),
    requestHash,
  };
  const domain = { ...SHIELD_DOMAIN, chainId };
  const signature = await hesap.signTypedData({ domain, types: SHIELD_TYPES, primaryType: "ShieldApproval", message });
  const digest = hashTypedData({ domain, types: SHIELD_TYPES, primaryType: "ShieldApproval", message });
  return {
    issued: true,
    signer: getAddress(hesap.address),
    digest,
    signature,
    approval: { ...message, value: message.value.toString(), expiresAt: Number(message.expiresAt) },
    use: "ShieldWallet.execute(to, value, data, verdict, expiresAt, requestHash, signature) or ShieldGuard.submit(...) before a Safe transaction. Valid once, until expiresAt. See https://agichainai.com/exchange/shield.html",
  };
}

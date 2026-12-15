// Test helper: an EIP-1193 provider with EIP-5792 batching on an anvil fork of Base. The user's account is a real
// EIP-7702 account running MetaMask's deployed delegator (EIP7702StatelessDeleGator), as after MetaMask's "smart account" upgrade.
import { encodeAbiParameters, encodeFunctionData, parseAbi, concat, hexToBigInt } from "viem";
export const DELEGATOR = "0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B";
const ABI = parseAbi(["function execute(bytes32 mode, bytes executionCalldata) payable"]);
const BATCH = "0x0100000000000000000000000000000000000000000000000000000000000000"; // ERC-7579: batch, revert on failure

export async function akilliCuzdan(rpc, adres, { durum = "supported", hata = null } = {}) {
  const kod = await rpc("eth_getCode", [DELEGATOR, "latest"]);
  if (kod === "0x") throw new Error("delegator not deployed on the fork");
  await rpc("anvil_setCode", [adres, concat(["0xef0100", DELEGATOR])]);
  const sayac = { imza: 0, partiler: new Map() };
  return {
    sayac,
    request: async ({ method, params }) => {
      if (method === "wallet_getCapabilities") return { "0x2105": { atomic: { status: durum } } };
      if (method === "wallet_sendCalls") {
        if (hata) throw Object.assign(new Error("wallet error"), { code: hata });
        const p = params[0];
        if (p.version !== "2.0.0" || p.atomicRequired !== true || p.chainId !== "0x2105") throw new Error("bad wallet_sendCalls params");
        sayac.imza++;
        const cagri = encodeAbiParameters([{ type: "tuple[]", components: [{ type: "address" }, { type: "uint256" }, { type: "bytes" }] }], [p.calls.map((c) => [c.to, hexToBigInt(c.value), c.data])]);
        const h = await rpc("eth_sendTransaction", [{ from: p.from, to: p.from, gas: "0x5b8d80", data: encodeFunctionData({ abi: ABI, functionName: "execute", args: [BATCH, cagri] }) }]);
        sayac.partiler.set(h, true);
        return { id: h };
      }
      if (method === "wallet_getCallsStatus") {
        const r = await rpc("eth_getTransactionReceipt", [params[0]]);
        return r ? { version: "2.0.0", id: params[0], chainId: "0x2105", atomic: true, status: r.status === "0x1" ? 200 : 500, receipts: [r] } : { status: 100 };
      }
      return rpc(method, params);
    },
  };
}

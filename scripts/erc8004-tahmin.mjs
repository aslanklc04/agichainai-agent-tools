// ERC-8004 kaydı için gas tahmini (salt okuma): kurucu cüzdanından register(agentURI) ne kadar ETH tutar?
// Hiçbir şey imzalamaz ya da göndermez.
import { createPublicClient, http, encodeFunctionData, parseAbi, formatEther } from "viem";
import { base } from "viem/chains";
const KAYIT = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432";
const KURUCU = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426";
const URI = "https://agichainai-notary.aslanklc04.workers.dev/.well-known/agent-registration.json";
const c = createPublicClient({ chain: base, transport: http(process.env.BASE_RPC || "https://base-rpc.publicnode.com") });
const data = encodeFunctionData({ abi: parseAbi(["function register(string agentURI) returns (uint256)"]), functionName: "register", args: [URI] });
const [gas, fees, bakiye, kod] = await Promise.all([
  c.estimateGas({ account: KURUCU, to: KAYIT, data }).catch((e) => "HATA: " + (e.shortMessage || e.message)),
  c.estimateFeesPerGas(), c.getBalance({ address: KURUCU }), c.getCode({ address: KAYIT }),
]);
const l1 = await c.readContract({ address: "0x420000000000000000000000000000000000000F", abi: parseAbi(["function getL1Fee(bytes) view returns (uint256)"]), functionName: "getL1Fee", args: [data] }).catch(() => 0n);
const tahmin = typeof gas === "bigint" ? gas * fees.maxFeePerGas + l1 : null;
const kayitli = await c.readContract({ address: KAYIT, abi: parseAbi(["function balanceOf(address) view returns (uint256)"]), functionName: "balanceOf", args: [KURUCU] }).catch(() => null);
let ajanlar = [];
if (kayitli && kayitli > 0n) {
  const son = await c.getBlockNumber();
  for (let bas = son - 200000n; bas < son && ajanlar.length === 0; bas += 10000n) {
    const l = await c.getLogs({ address: KAYIT, event: parseAbi(["event Registered(uint256 indexed agentId, string agentURI, address indexed owner)"])[0], args: { owner: KURUCU }, fromBlock: bas, toBlock: bas + 9999n > son ? son : bas + 9999n }).catch(() => []);
    ajanlar = l.map((x) => ({ agentId: String(x.args.agentId), uri: x.args.agentURI, tx: x.transactionHash }));
  }
}
console.log("KAYIT " + JSON.stringify({ kurucuAjanSayisi: kayitli != null ? String(kayitli) : null, ajanlar }));
console.log("ERC8004 " + JSON.stringify({ kayitSozlesmesiVar: !!kod && kod !== "0x", gas: String(gas), maxFeeGwei: Number(fees.maxFeePerGas) / 1e9, l1FeeEth: formatEther(l1), tahminiEth: tahmin != null ? formatEther(tahmin) : null, kurucuEth: formatEther(bakiye), yeter: tahmin != null ? bakiye > tahmin * 2n : null, calldata: data }));

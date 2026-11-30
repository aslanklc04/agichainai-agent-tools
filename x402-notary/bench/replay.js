// Tx Check replay: runs real, already-mined Base transactions through Tx Check
// against the chain state of the block just before each one (needs an archive RPC).
import { createPublicClient, http } from "viem";
import { base } from "viem/chains";
import { txKontrol } from "../src/txcheck.js";

const USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const WETH = "0x4200000000000000000000000000000000000006";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Every read Tx Check makes is pinned to one block.
function pinned(client, blockNumber) {
  const add = (fn) => (args = {}) => fn({ ...args, blockNumber });
  return {
    ...client,
    readContract: add(client.readContract),
    call: add(client.call),
    getBalance: add(client.getBalance),
    getCode: add(client.getCode),
    getTransactionCount: add(client.getTransactionCount),
    simBlock: blockNumber,
  };
}

export async function replay(cases, { rpc = "https://mainnet.base.org", gap = 600 } = {}) {
  const client = createPublicClient({ chain: base, transport: http(rpc, { retryCount: 4, retryDelay: 1500 }), batch: { multicall: { wait: 10 } } });
  const out = [];
  for (const c of cases) {
    try {
      const tx = await client.getTransaction({ hash: c.hash });
      if (!tx.to) { out.push({ ...c, skipped: "contract creation" }); continue; }
      const okur = pinned(client, tx.blockNumber - 1n);
      const [r, rc] = await Promise.all([
        txKontrol(okur, { weth: WETH, usdc: USDC }, { from: tx.from, to: tx.to, data: tx.input, value: tx.value.toString() }),
        client.getTransactionReceipt({ hash: c.hash }),
      ]);
      out.push({ ...c, block: Number(tx.blockNumber), onchain: rc.status, selector: tx.input.slice(0, 10), verdict: r.verdict, codes: (r.findings || []).map((f) => f.level + ":" + f.code), simulated: r.simulated, call: r.call });
    } catch (e) {
      out.push({ ...c, error: String(e.shortMessage || e.message).slice(0, 160) });
    }
    await sleep(gap);
  }
  return out;
}

// Random sample of real transactions sent by plain wallets in recent blocks (the "everyday traffic" set).
export async function sample({ rpc = "https://mainnet.base.org", blocks = 40, perBlock = 5, step = 997 } = {}) {
  const client = createPublicClient({ chain: base, transport: http(rpc, { retryCount: 4, retryDelay: 1500 }) });
  const head = await client.getBlockNumber();
  const picked = [];
  for (let i = 0; i < blocks; i++) {
    const b = await client.getBlock({ blockNumber: head - 1000n - BigInt(i * step), includeTransactions: true });
    const txs = b.transactions.filter((t) => t.to && t.type !== "deposit" && t.from.toLowerCase() !== "0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001");
    // keep only senders that are plain wallets (no code), so the user-facing case is tested
    const cand = [];
    for (const t of txs.sort(() => Math.random() - 0.5)) {
      if (cand.length >= perBlock * 3) break;
      cand.push(t);
    }
    let n = 0;
    for (const t of cand) {
      if (n >= perBlock) break;
      const code = await client.getCode({ address: t.from, blockNumber: b.number - 1n });
      if (code && code !== "0x" && !/^0xef0100/i.test(code)) continue;
      picked.push({ id: "real-" + t.hash.slice(0, 10), label: "real-traffic", hash: t.hash });
      n++;
    }
    await sleep(200);
  }
  return picked;
}

window.__txreplay = { replay, sample };

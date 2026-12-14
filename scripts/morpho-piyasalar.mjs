// Read-only: largest Morpho Blue USDC markets on Base and Ethereum (public GraphQL API). For choosing /borrow markets.
const Q = `query($chains:[Int!]){ markets(first: 40, orderBy: BorrowAssetsUsd, orderDirection: Desc, where: { chainId_in: $chains, loanAssetAddress_in: ["0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913","0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"] }) { items { marketId lltv oracle { address } irmAddress morphoBlue { chain { id } } collateralAsset { symbol address decimals } loanAsset { symbol } state { borrowAssetsUsd supplyAssetsUsd liquidityAssetsUsd borrowApy utilization } warnings { type level } } } }`;
for (const url of ["https://api.morpho.org/graphql", "https://blue-api.morpho.org/graphql"]) {
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query: Q, variables: { chains: [8453, 1] } }) });
    const j = await r.json();
    if (j.errors) { console.log("MORPHO err", url, JSON.stringify(j.errors).slice(0, 400)); continue; }
    const rows = j.data.markets.items.filter((m) => m.collateralAsset).map((m) => ({ chain: m.morphoBlue.chain.id, col: m.collateralAsset.symbol, colAddr: m.collateralAsset.address, dec: m.collateralAsset.decimals, lltv: Number(m.lltv) / 1e16, borrowM: +(m.state.borrowAssetsUsd / 1e6).toFixed(1), liqM: +(m.state.liquidityAssetsUsd / 1e6).toFixed(1), apy: +(m.state.borrowApy * 100).toFixed(2), id: m.marketId, oracle: m.oracle?.address, irm: m.irmAddress, warn: (m.warnings || []).map((w) => w.type + ":" + w.level).join(",") }));
    console.log("MORPHO MARKETS " + JSON.stringify(rows));
    break;
  } catch (e) { console.log("MORPHO fail", url, e.message); }
}

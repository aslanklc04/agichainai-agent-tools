// Solana token kontrolü (beta). Kaynaklar: Solana RPC (mint hesabının kendisi: yetkiler, Token-2022 uzantıları),
// Jupiter token verisi (yaş, likidite, sahip yoğunlaşması, doğrulanmış etiketi) ve Jupiter fiyat teklifleriyle gidiş-dönüş
// (al sonra sat) testi: satış rotası var mı, vergi/çıkış kaybı ne kadar. Hiçbir şey imzalanmaz ya da gönderilmez.
// Doğruluk henüz ölçülmedi (Base'deki gibi geri test sırada); yanıt bunu açıkça söyler.

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const SOL_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const SOL_USDT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const JUP = "https://lite-api.jup.ag";
const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const solMintGecerli = (m) => MINT_RE.test(String(m || ""));

async function jget(fetchFn, url) {
  const r = await fetchFn(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(9000) });
  const j = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, j };
}
async function rpc(fetchFn, rpcUrl, method, params) {
  const r = await fetchFn(rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(9000) });
  const j = await r.json().catch(() => null);
  if (!j || j.error) throw new Error("Solana RPC: " + JSON.stringify(j && j.error).slice(0, 120));
  return j.result;
}
export async function jupiterTeklif(fetchFn, inputMint, outputMint, amount, slippageBps = 100, ekParam = {}) {
  const q = new URLSearchParams({ inputMint, outputMint, amount: String(amount), slippageBps: String(slippageBps), ...ekParam });
  const r = await jget(fetchFn, `${JUP}/swap/v1/quote?${q}`);
  if (!r.ok || !r.j || !r.j.outAmount) return { yok: true, hata: (r.j && (r.j.error || r.j.errorCode)) || "HTTP " + r.status };
  return r.j;
}

/** Ham verilerden risk listesi ve hüküm (saf fonksiyon; testlenir). */
export function solHukum({ mint, jup, gidis, donus, simdiMs = Date.now() }) {
  const risks = [];
  const ekle = (level, code, detail) => risks.push({ level, code, detail });
  const dogrulanmis = !!(jup && jup.isVerified);
  const yasGun = jup && jup.firstPool && jup.firstPool.createdAt ? (simdiMs - Date.parse(jup.firstPool.createdAt)) / 86400000 : null;
  const genc = yasGun === null || yasGun < 30;
  if (mint) {
    const ext = Object.fromEntries((mint.extensions || []).map((e) => [e.extension, e.state || {}]));
    if (mint.mintAuthority) ekle(dogrulanmis ? "info" : "caution", "MINT_AUTHORITY_ACTIVE", `Mint authority ${mint.mintAuthority} can create new supply.`);
    if (mint.freezeAuthority) ekle(dogrulanmis ? "info" : genc ? "danger" : "caution", "FREEZE_AUTHORITY_ACTIVE", `Freeze authority ${mint.freezeAuthority} can freeze any holder's tokens, so you may be unable to sell.`);
    if (ext.permanentDelegate && ext.permanentDelegate.delegate) ekle(dogrulanmis ? "caution" : "danger", "PERMANENT_DELEGATE", `Token-2022 permanent delegate ${ext.permanentDelegate.delegate} can move or burn tokens from any wallet.`);
    if (ext.nonTransferable) ekle("danger", "NON_TRANSFERABLE", "Token-2022 non-transferable: it cannot be sold.");
    if (ext.defaultAccountState && /frozen/i.test(String(ext.defaultAccountState.accountState))) ekle("danger", "DEFAULT_FROZEN", "New token accounts start frozen.");
    if (ext.transferFeeConfig) {
      const bps = Number((ext.transferFeeConfig.newerTransferFee || ext.transferFeeConfig.olderTransferFee || {}).transferFeeBasisPoints || 0);
      if (bps >= 1000) ekle("danger", "TRANSFER_FEE", `Transfer fee ${bps / 100}% on every move.`);
      else if (bps > 0) ekle("caution", "TRANSFER_FEE", `Transfer fee ${bps / 100}% on every move.`);
    }
    if (ext.transferHook && ext.transferHook.programId) ekle(dogrulanmis ? "info" : "caution", "TRANSFER_HOOK", `Transfers run program ${ext.transferHook.programId}, which can block or tax them.`);
    if (ext.pausableConfig) ekle(dogrulanmis ? "info" : "caution", "PAUSABLE", "Token-2022 pausable: transfers can be paused.");
  }
  if (jup) {
    const top = jup.audit && Number(jup.audit.topHoldersPercentage);
    if (Number.isFinite(top) && top > 50 && !dogrulanmis) ekle("caution", "HOLDER_CONCENTRATION", `Top holders own ${top.toFixed(1)}% of supply.`);
    if (Number(jup.liquidity) < 5000) ekle("caution", "LOW_LIQUIDITY", `About $${Math.round(Number(jup.liquidity) || 0)} of liquidity.`);
    if (yasGun !== null && yasGun < 1) ekle("caution", "VERY_NEW", `First pool opened ${(yasGun * 24).toFixed(1)} hours ago.`);
    if (jup.audit && Number(jup.audit.devMints) >= 20 && !dogrulanmis) ekle("caution", "SERIAL_LAUNCHER", `The deployer has launched ${jup.audit.devMints} tokens.`);
    if (dogrulanmis) ekle("info", "JUPITER_VERIFIED", "Listed as verified by Jupiter.");
  }
  let kayip = null;
  if (gidis && !gidis.yok) {
    if (!donus || donus.yok) ekle("danger", "NO_SELL_ROUTE", "A buy route exists but no route sells the token back.");
    else {
      kayip = 1 - Number(donus.outAmount) / Number(gidis.inAmount);
      if (kayip >= 0.3) ekle("danger", "ROUND_TRIP_LOSS", `Buying then immediately selling 0.1 SOL loses ${(kayip * 100).toFixed(1)}% (tax, honeypot logic or a very thin pool).`);
      else if (kayip >= 0.1) ekle("caution", "ROUND_TRIP_LOSS", `Buying then immediately selling 0.1 SOL loses ${(kayip * 100).toFixed(1)}%.`);
    }
  } else if (gidis && gidis.yok) ekle("caution", "NO_ROUTE", "No swap route found for this token on Jupiter.");
  const d = risks.some((r) => r.level === "danger"), c = risks.some((r) => r.level === "caution");
  const testEdildi = !!(gidis && !gidis.yok && donus && !donus.yok);
  const verdict = d ? "DANGER" : c ? "CAUTION" : testEdildi ? "SAFE" : "UNVERIFIED";
  const score = Math.max(0, 100 - risks.reduce((t, r) => t + (r.level === "danger" ? 45 : r.level === "caution" ? 12 : 0), 0));
  return { verdict, score, risks, roundTripLoss: kayip, ageDays: yasGun === null ? null : Math.round(yasGun * 100) / 100, verified: dogrulanmis };
}

export async function solTokenKontrol(mintAdr, { fetchFn = fetch, rpcUrl = "https://api.mainnet-beta.solana.com" } = {}) {
  if (!solMintGecerli(mintAdr)) throw Object.assign(new Error("mint must be a Solana token mint address (base58)"), { kullanici: true });
  const [hesap, jupR] = await Promise.all([
    rpc(fetchFn, rpcUrl, "getAccountInfo", [mintAdr, { encoding: "jsonParsed" }]).catch((e) => ({ hata: e.message })),
    jget(fetchFn, `${JUP}/tokens/v2/search?query=${mintAdr}`).catch(() => null),
  ]);
  const jup = jupR && jupR.ok && Array.isArray(jupR.j) ? jupR.j.find((t) => t.id === mintAdr) || null : null;
  let mint = null, program = null;
  if (hesap && !hesap.hata && hesap.value) {
    program = hesap.value.owner;
    const p = hesap.value.data && hesap.value.data.parsed;
    if (!p || p.type !== "mint") throw Object.assign(new Error("this address is not a token mint"), { kullanici: true });
    mint = p.info;
  } else if (hesap && !hesap.hata && !hesap.value) throw Object.assign(new Error("no account at this address on Solana"), { kullanici: true });
  const gidis = mintAdr === SOL_MINT ? null : await jupiterTeklif(fetchFn, SOL_MINT, mintAdr, 100_000_000, 300);
  const donus = gidis && !gidis.yok ? await jupiterTeklif(fetchFn, mintAdr, SOL_MINT, gidis.outAmount, 300) : null;
  const h = solHukum({ mint, jup, gidis, donus });
  return {
    chain: "solana", mint: mintAdr, ...h,
    token: jup ? { name: jup.name, symbol: jup.symbol, decimals: jup.decimals, holders: jup.holderCount ?? null, liquidityUsd: jup.liquidity ?? null, mcapUsd: jup.mcap ?? null, organicScore: jup.organicScore ?? null, firstPoolAt: jup.firstPool?.createdAt ?? null, tags: jup.tags || [] } : null,
    mintAccount: mint ? { program: program === TOKEN_2022 ? "token-2022" : "spl-token", mintAuthority: mint.mintAuthority || null, freezeAuthority: mint.freezeAuthority || null, supply: mint.supply, decimals: mint.decimals, extensions: (mint.extensions || []).map((e) => e.extension) } : { error: hesap && hesap.hata ? "Solana RPC unavailable" : null },
    method: "Beta: mint account facts from Solana RPC, token data from Jupiter, and a 0.1 SOL buy-then-sell quote round trip on Jupiter. Accuracy on Solana has not been measured yet.",
    checkedAt: new Date().toISOString(),
  };
}

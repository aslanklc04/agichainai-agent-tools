// İmza öncesi işlem kontrolü: bir ajan imzalamadan önce işlemi gönderir; işlem CagriSim bayt kodu cüzdanın
// kendi adresine konarak eth_call ile o adresten simüle edilir. ETH ve ilgili tokenlerdeki değişim, verilen
// onaylar ve alıcı/harcayan riskleri ölçülür; ALLOW / WARN / BLOCK kararı döner. Zincire hiçbir şey gönderilmez.
import { decodeFunctionData, encodeFunctionData, decodeFunctionResult, decodeErrorResult, getAddress, parseAbi, formatUnits, formatEther, isAddress, zeroAddress } from "viem";
import { TX_CODE, TX_ABI, OKUR_CODE, OKUR_ABI } from "./tx-bytecode.js";
import { agHatasi } from "./lplock.js";

// Geri çevrilen çağrı (token değil, fonksiyon yok) ağ hatası değildir; bazı düğümler bunu iç RPC hatası gibi sarar.
const geriCevrildi = (e) => { for (let x = e, i = 0; x && i < 8; x = x.cause, i++) { if (/ContractFunctionRevertedError|ContractFunctionZeroDataError/.test(x.name || "") || /revert|returned no data|not recognized/i.test(String(x.shortMessage || x.message || ""))) return true; } return false; };

const CAGRILAR = parseAbi([
  "function approve(address spender, uint256 amount)",
  "function increaseAllowance(address spender, uint256 addedValue)",
  "function setApprovalForAll(address operator, bool approved)",
  "function transfer(address to, uint256 amount)",
  "function transferFrom(address from, address to, uint256 amount)",
  "function permit(address owner, address spender, uint256 value, uint256 deadline, uint8 v, bytes32 r, bytes32 s)",
  "function redeem(uint256 shares, address receiver, address owner)",
  "function withdraw(uint256 assets, address receiver, address owner)",
]);
const KAYIT_ABI = parseAbi(["function durumlar(address[]) view returns (uint8[])"]);
const PERMIT2_ABI = parseAbi(["function approve(address token, address spender, uint160 amount, uint48 expiration)"]);
const ERC20_BILGI = parseAbi(["function decimals() view returns (uint8)", "function symbol() view returns (string)", "function balanceOf(address) view returns (uint256)"]);
export const PERMIT2 = "0x000000000022D473030F116dDEE9F6B43aC78BA3";

// Base'de yaygın, bilinen harcayıcılar (yönlendiriciler). Bilinmek "güvenli" demek değildir; yalnızca uyarı düzeyini düşürür.
export const BILINEN_BASE = {
  [PERMIT2]: "Uniswap Permit2",
  "0x6fF5693b99212Da76ad316178A184AB56D299b43": "Uniswap Universal Router",
  "0x2626664c2603336E57B271c5C0b26F421741e481": "Uniswap SwapRouter02",
  "0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24": "Uniswap V2 Router",
  "0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43": "Aerodrome Router",
  "0x111111125421cA6dc452d289314280a0f8842A65": "1inch Aggregation Router v6",
  "0x51847Dc7F3E075143751D93dd66E4322FB4BccbD": "AGIChainAI Router",
};

const SINIRSIZ = 2n ** 128n;
const hata = (m) => { const e = new Error(m); e.kullanici = true; return e; };

/** Çağrı verisindeki 32 baytlık kelimelerden adres gibi görünenleri çıkarır (token adayları). */
export function adresAdaylari(veri) {
  const h = String(veri || "0x").slice(2 + 8);
  const out = [];
  for (let i = 0; i + 64 <= h.length; i += 64) {
    const k = h.slice(i, i + 64);
    if (/^0{24}/.test(k) && !/^0{64}$/.test(k)) {
      const a = "0x" + k.slice(24);
      if (BigInt(a) > 0xffffffffn) { try { out.push(getAddress(a)); } catch {} }
    }
  }
  return [...new Set(out)];
}

function sebepCoz(geri) {
  if (!geri || geri === "0x") return "reverted without a reason";
  try {
    const r = decodeErrorResult({ abi: parseAbi(["error Error(string)", "error Panic(uint256)"]), data: geri });
    return r.errorName === "Error" ? String(r.args[0]).slice(0, 200) : `panic ${r.args[0]}`;
  } catch { return "custom error " + geri.slice(0, 10); }
}

function dogrudanCagri(to, data) {
  if (!data || data.length < 10) return null;
  if (to === PERMIT2) { try { const d = decodeFunctionData({ abi: PERMIT2_ABI, data }); return { tur: "permit2Approve", args: d.args }; } catch { return null; } }
  try { const d = decodeFunctionData({ abi: CAGRILAR, data }); return { tur: d.functionName, args: d.args }; } catch { return null; }
}

// EIP-7702: a wallet that delegates to code has code "0xef0100" + 20-byte address. It is still a wallet
// (a private key controls it), so for approvals and sends it must count as a wallet, not a protocol.
export const yetkiliCuzdan = (kod) => typeof kod === "string" && /^0xef0100[0-9a-fA-F]{40}$/.test(kod);

async function adresBilgisi(okur, a) {
  const [kod, nonce] = await Promise.all([okur.getCode({ address: a }), okur.getTransactionCount({ address: a })]);
  const delege = yetkiliCuzdan(kod);
  return { kontrat: !!kod && kod !== "0x" && !delege, delege, nonce };
}

// eth_simulateV1: işlem cüzdanın KENDİ kodu ve durumuyla çalışır (EIP-7702 cüzdanlar, "çağıran kontrat olmasın"
// kontrolleri dahil). Bakiyeler ayrı bir yardımcı adresteki okuyucu ile işlemden önce ve sonra okunur.
// Düğüm desteklemiyorsa null döner.
const OKUR_ADRES = "0x00000000000000000000000000000000a91c0de5";
const hex = (n) => "0x" + n.toString(16);
async function simuleV1(okur, cuzdan, hedef, deger, data, tokenler) {
  const oku = { to: OKUR_ADRES, data: encodeFunctionData({ abi: OKUR_ABI, functionName: "oku", args: [cuzdan, tokenler] }) };
  const blok = okur.simBlock !== undefined ? hex(okur.simBlock) : "latest";
  let r;
  try {
    r = await okur.request({ method: "eth_simulateV1", params: [{ blockStateCalls: [{ stateOverrides: { [OKUR_ADRES]: { code: OKUR_CODE } }, calls: [oku, { from: cuzdan, to: hedef, value: hex(deger), data, gas: hex(15_000_000n), maxFeePerGas: "0x0", maxPriorityFeePerGas: "0x0" }, oku] }], validation: false }, blok] });
  } catch (e) {
    // Only transport trouble (HTTP failure, timeout, rate limit) is passed up; any JSON-RPC answer the node gives
    // to eth_simulateV1 (method unknown, insufficient funds, …) falls back to the older simulation path.
    for (let x = e, i = 0; x && i < 8; x = x.cause, i++) {
      if (/HttpRequestError|TimeoutError|WebSocketRequestError/.test(x.name || "") || /HTTP request failed|timed out|rate.?limit|429|too many requests|fetch failed|network error|ECONNRESET|socket hang up/i.test(String(x.shortMessage || x.message || ""))) throw e;
    }
    return null;
  }
  const c = r?.[0]?.calls;
  if (!Array.isArray(c) || c.length !== 3 || c[0].status !== "0x1" || c[2].status !== "0x1") return null;
  const once = decodeFunctionResult({ abi: OKUR_ABI, functionName: "oku", data: c[0].returnData });
  const sonra = decodeFunctionResult({ abi: OKUR_ABI, functionName: "oku", data: c[2].returnData });
  const ok = c[1].status === "0x1";
  const geri = ok ? c[1].returnData : (c[1].error?.data || c[1].returnData || "0x");
  return { ok, geri, gaz: BigInt(c[1].gasUsed || 0), farklar: once.map((b, i) => sonra[i] - b), cokme: ok ? null : (c[1].error?.data ? null : String(c[1].error?.message || "").slice(0, 160) || null) };
}

/**
 * Ajanların işlemi yazdığı yaygın biçimler tek biçime iner: {tx: {…}}, {transaction: {…}}, eth_sendTransaction params, input/calldata, onaltılık ya da sayı value.
 * Zaten bizim biçimimizdeyse girdi AYNEN döner (makbuz ve kalkan imzası istek özetine bağlıdır). Anlam değiştirilmez; belirsizse hata verilir.
 */
export function txGirdi(g) {
  if (!g || typeof g !== "object") return {}; const ic = [g.tx, g.transaction, g.txParams, g.input, Array.isArray(g.params) ? g.params[0] : g.params].find((x) => x && typeof x === "object" && !Array.isArray(x)), k = ic || g; if (!ic && !g.calldata && typeof g.input !== "string" && !g.signer && !g.wallet && g.chainId === undefined) return g;
  const zincir = k.chainId ?? g.chainId; if (zincir !== undefined && zincir !== null && zincir !== "" && Number(String(zincir).replace(/^eip155:/, "")) !== 8453) throw hata("only Base (chainId 8453) is checked here");
  if (ic) for (const [x, y, ad] of [[ic.from, g.from, "from"], [ic.to, g.to, "to"]]) if (x && y && String(x).toLowerCase() !== String(y).toLowerCase()) throw hata(`two different ${ad} addresses were given`);
  const veri = [k.data, k.input, k.calldata].filter((x) => typeof x === "string" && x !== ""); if (new Set(veri.map((x) => x.toLowerCase())).size > 1) throw hata("data and input differ; send only one of them");
  const c = { from: k.from ?? k.signer ?? k.wallet ?? g.from ?? g.signer ?? g.wallet, to: k.to ?? g.to }; if (veri.length) c.data = veri[0]; const v = k.value ?? g.value; if (v !== undefined && v !== null && v !== "") c.value = typeof v === "string" ? v : String(v); const e = g.expect ?? k.expect; if (e) c.expect = e; return c;
}

/**
 * @param {object} istek { from, to, data?, value?, expect? { maxSpendEth?, mustReceive? } }
 */
export async function txKontrol(okur, ay, istek, { bilinen = BILINEN_BASE, kayit = ay.scamRegistry } = {}) {
  const { from, to } = istek || {};
  if (!isAddress(String(from || ""))) throw hata("from must be the 0x address that will sign. Example: {\"from\": \"0xSigner\", \"to\": \"0xContract\", \"data\": \"0x…\", \"value\": \"0\"}");
  if (!isAddress(String(to || ""))) throw hata("to must be a 0x address");
  const data = istek.data ? String(istek.data) : "0x";
  if (!/^0x([0-9a-fA-F]{2})*$/.test(data)) throw hata("data must be 0x-prefixed hex");
  let deger;
  try { deger = BigInt(istek.value ?? 0); } catch { throw hata("value must be an integer amount in wei"); }
  if (deger < 0n) throw hata("value must be ≥ 0");
  const cuzdan = getAddress(from), hedef = getAddress(to);
  const beklenti = istek.expect || {};

  // 1) Doğrudan çağrının anlamı
  const cagri = dogrudanCagri(hedef, data);

  // 2) Ölçülecek tokenler
  let adaylar = [getAddress(ay.weth), getAddress(ay.usdc), hedef, ...adresAdaylari(data)];
  if (beklenti.mustReceive && isAddress(String(beklenti.mustReceive))) adaylar.push(getAddress(beklenti.mustReceive));
  if (cagri?.tur === "permit2Approve") adaylar.push(getAddress(cagri.args[0]));
  adaylar = [...new Set(adaylar)].filter((a) => a !== cuzdan).slice(0, 16);
  // Paralel okumalar; üretimdeki istemci bunları multicall ile tek istekte birleştirir.
  const oku = (address, functionName, args = []) => okur.readContract({ address, abi: ERC20_BILGI, functionName, args }).then((result) => ({ status: "success", result }), (e) => { if (agHatasi(e) && !geriCevrildi(e)) throw e; return { status: "failure" }; });
  const [bilgi, ethBakiye, hedefBilgi] = await Promise.all([Promise.all(adaylar.flatMap((a) => [oku(a, "decimals"), oku(a, "symbol"), oku(a, "balanceOf", [cuzdan])])), okur.getBalance({ address: cuzdan }), adresBilgisi(okur, hedef)]);
  const tokenler = [];
  adaylar.forEach((a, i) => {
    const d = bilgi[i * 3], s = bilgi[i * 3 + 1], b = bilgi[i * 3 + 2];
    if (d.status === "success" && b.status === "success" && Number(d.result) <= 36) tokenler.push({ adres: a, ondalik: Number(d.result), sembol: s.status === "success" ? String(s.result).slice(0, 24) : null, bakiye: b.result });
  });

  // 3) Simülasyon: cüzdanın kendi adresinden
  let s = await simuleV1(okur, cuzdan, hedef, deger, data, tokenler.map((t) => t.adres));
  if (!s) {
    // Düğüm eth_simulateV1 bilmiyorsa eski yol: cüzdan adresine geçici simülatör kodu.
    try {
      const r = await okur.call({ account: cuzdan, to: cuzdan, gas: 15_000_000n, data: encodeFunctionData({ abi: TX_ABI, functionName: "dene", args: [hedef, deger, data, tokenler.map((t) => t.adres)] }), stateOverride: [{ address: cuzdan, code: TX_CODE }] });
      s = decodeFunctionResult({ abi: TX_ABI, functionName: "dene", data: r.data });
    } catch (e) {
      if (agHatasi(e)) throw e;
      s = { ok: false, geri: "0x", gaz: 0n, farklar: [], cokme: String(e.shortMessage || e.message).split("\n")[0].slice(0, 160) };
    }
  }

  // 4) Değişimler
  const degisim = [];
  if (s.farklar.length) {
    if (s.farklar[0] !== 0n) degisim.push({ asset: "ETH", token: null, change: formatEther(s.farklar[0]), raw: s.farklar[0] });
    tokenler.forEach((t, i) => { const f = s.farklar[i + 1]; if (f !== 0n) degisim.push({ asset: t.sembol || t.adres, token: t.adres, change: formatUnits(f, t.ondalik), raw: f, payOfBalancePct: f < 0n && t.bakiye > 0n ? Number((-f * 10000n) / t.bakiye) / 100 : null }); });
  }
  const cikis = degisim.filter((d) => d.raw < 0n), giris = degisim.filter((d) => d.raw > 0n);

  // 5) Bulgular
  const bulgu = [];
  const ekle = (seviye, kod, detay) => bulgu.push({ level: seviye, code: kod, detail: detay });
  const ad = (a) => bilinen[a] || null;

  if (!s.ok) {
    if (deger > ethBakiye) ekle("BLOCK", "INSUFFICIENT_ETH", `value ${formatEther(deger)} ETH is more than the wallet's ${formatEther(ethBakiye)} ETH.`);
    else ekle("BLOCK", "SIMULATION_REVERTS", `The transaction fails when run from this wallet: ${s.cokme || sebepCoz(s.geri)}.`);
  }
  if (!hedefBilgi.kontrat && !hedefBilgi.delege && data !== "0x") ekle("WARN", "DATA_TO_NON_CONTRACT", "Calldata is sent to an address with no code; nothing will execute (often a pasted or poisoned address).");
  if (!hedefBilgi.kontrat && deger > 0n && data === "0x" && hedefBilgi.nonce === 0) ekle("WARN", "NEW_RECIPIENT", `Sends ${formatEther(deger)} ETH to an address that has never sent a transaction.`);

  if (cagri) {
    const t = tokenler.find((x) => x.adres === hedef);
    const tAd = t?.sembol || hedef;
    if (cagri.tur === "approve" || cagri.tur === "increaseAllowance") {
      const [harcayan, miktar] = cagri.args, hb = await adresBilgisi(okur, getAddress(harcayan));
      const sinirsiz = miktar >= SINIRSIZ;
      if (!hb.kontrat && miktar > 0n) ekle("BLOCK", "APPROVE_TO_NON_CONTRACT", `Approves ${sinirsiz ? "UNLIMITED " : ""}${tAd} to ${harcayan}, ${hb.delege ? "a wallet with EIP-7702 delegated code (still a private-key wallet, not a protocol)" : "an address with no code (a wallet, not a protocol)"}: it could take the tokens at any time.`);
      else if (sinirsiz && !ad(getAddress(harcayan))) ekle("WARN", "UNLIMITED_APPROVAL_UNKNOWN_SPENDER", `Unlimited ${tAd} approval to an unrecognised contract ${harcayan}; approve only the amount needed.`);
      else if (miktar > 0n) ekle("INFO", "APPROVAL", `Approves ${sinirsiz ? "unlimited" : t ? formatUnits(miktar, t.ondalik) : String(miktar)} ${tAd} to ${ad(getAddress(harcayan)) || harcayan}.`);
    } else if (cagri.tur === "setApprovalForAll" && cagri.args[1]) {
      const op = getAddress(cagri.args[0]), ob = await adresBilgisi(okur, op);
      if (!ob.kontrat) ekle("BLOCK", "APPROVE_ALL_TO_NON_CONTRACT", `Gives ${op} (${ob.delege ? "an EIP-7702 delegated wallet" : "no code"}) control of ALL items in collection ${hedef}.`);
      else if (!ad(op)) ekle("WARN", "APPROVE_ALL_UNKNOWN_OPERATOR", `Gives unrecognised contract ${op} control of all items in collection ${hedef}.`);
      else ekle("INFO", "APPROVE_ALL", `Gives ${ad(op)} control of all items in collection ${hedef}.`);
    } else if (cagri.tur === "permit2Approve") {
      const [tok, harcayan, miktar] = cagri.args, hb = await adresBilgisi(okur, getAddress(harcayan));
      if (!hb.kontrat && miktar > 0n) ekle("BLOCK", "PERMIT2_TO_NON_CONTRACT", `Permit2 allowance for ${tok} to ${harcayan}, ${hb.delege ? "an EIP-7702 delegated wallet" : "an address with no code"}.`);
      else if (!ad(getAddress(harcayan))) ekle("WARN", "PERMIT2_UNKNOWN_SPENDER", `Permit2 allowance for ${tok} to unrecognised contract ${harcayan}.`);
    } else if ((cagri.tur === "redeem" || cagri.tur === "withdraw") && getAddress(cagri.args[2]) === cuzdan && getAddress(cagri.args[1]) !== cuzdan) {
      // ERC-4626: the wallet's own vault position is paid out to another address (seen in a real $500k Base phishing loss).
      const alici = getAddress(cagri.args[1]), ab = await adresBilgisi(okur, alici);
      ekle(ab.kontrat ? "WARN" : "BLOCK", "WITHDRAW_TO_OTHER_ADDRESS", `${cagri.tur === "redeem" ? "Redeems" : "Withdraws"} this wallet's ${tAd} vault position and pays it to ${ad(alici) || alici}, not to the wallet itself${ab.kontrat ? "" : ` (${ab.delege ? "an EIP-7702 delegated wallet" : "a plain wallet"})`}.`);
    } else if (cagri.tur === "transfer" || cagri.tur === "transferFrom") {
      const alici = getAddress(cagri.tur === "transfer" ? cagri.args[0] : cagri.args[1]);
      if (alici === hedef) ekle("BLOCK", "SEND_TO_TOKEN_CONTRACT", `Sends ${tAd} to the token contract itself; such tokens are usually lost for good.`);
      else if (alici === zeroAddress) ekle("BLOCK", "SEND_TO_ZERO", `Sends ${tAd} to the zero address.`);
      else if (tokenler.some((x) => x.adres === alici)) ekle("BLOCK", "SEND_TO_TOKEN_CONTRACT", `Sends ${tAd} to ${alici}, which is another token contract (${tokenler.find((x) => x.adres === alici).sembol || "ERC-20"}); tokens sent to a token contract are usually lost for good.`);
      else { const ab = await adresBilgisi(okur, alici); if (!ab.kontrat && ab.nonce === 0) ekle("WARN", "NEW_RECIPIENT", `Sends ${tAd} to ${alici}, an address that has never sent a transaction; check it is not a look-alike of an address you use.`); }
    }
  }

  // Bildirilmiş dolandırıcı adres kaydı (AGI teminatlı, itiraz süresi geçmiş kayıtlar)
  if (kayit && isAddress(String(kayit))) {
    const ilgili = [hedef];
    if (cagri) {
      if (["approve", "increaseAllowance", "setApprovalForAll", "transfer"].includes(cagri.tur)) ilgili.push(cagri.args[0]);
      if (cagri.tur === "transferFrom") ilgili.push(cagri.args[1]);
      if (cagri.tur === "permit2Approve") ilgili.push(cagri.args[1]);
      if (cagri.tur === "redeem" || cagri.tur === "withdraw") ilgili.push(cagri.args[1]);
    }
    const adresler = [...new Set(ilgili.filter((a) => isAddress(String(a))).map((a) => getAddress(a)))];
    try {
      const durum = await okur.readContract({ address: getAddress(kayit), abi: KAYIT_ABI, functionName: "durumlar", args: [adresler] });
      adresler.forEach((a, i) => {
        if (Number(durum[i]) === 2) ekle("BLOCK", "REPORTED_SCAM_ADDRESS", `${a} has a bonded scam report in the AGIChainAI registry that passed its challenge window unchallenged or was upheld.`);
        else if (Number(durum[i]) === 1) ekle("WARN", "SCAM_REPORT_PENDING", `${a} has a bonded scam report in the AGIChainAI registry that is still inside its challenge window; treat with caution.`);
      });
    } catch (e) { if (agHatasi(e) && !geriCevrildi(e)) throw e; }
  }

  // Para çıkıyor ama karşılığında hiçbir şey gelmiyor (bir onay ya da düz gönderim değilse şüpheli)
  const duzIslem = cagri && ["approve", "increaseAllowance", "setApprovalForAll", "permit2Approve", "transfer", "transferFrom"].includes(cagri.tur);
  if (s.ok && cikis.length && !giris.length && !duzIslem && !(data === "0x" && !hedefBilgi.kontrat)) ekle(ad(hedef) ? "INFO" : "WARN", "PAYS_RECEIVES_NOTHING", `The wallet loses ${cikis.map((d) => `${d.change.replace("-", "")} ${d.asset}`).join(", ")} and receives nothing measurable in return.`);

  // Niyet ile etki karşılaştırması
  if (beklenti.maxSpendEth !== undefined) {
    let tavan; try { tavan = BigInt(Math.round(Number(beklenti.maxSpendEth) * 1e9)) * 10n ** 9n; } catch { tavan = null; }
    const ethCikis = s.farklar.length && s.farklar[0] < 0n ? -s.farklar[0] : 0n;
    if (tavan !== null && ethCikis > tavan) ekle("BLOCK", "INTENT_MAX_SPEND_EXCEEDED", `Spends ${formatEther(ethCikis)} ETH; your limit was ${beklenti.maxSpendEth} ETH.`);
  }
  if (beklenti.mustReceive && isAddress(String(beklenti.mustReceive)) && s.ok) {
    const m = getAddress(beklenti.mustReceive);
    if (!giris.some((d) => d.token === m)) ekle("BLOCK", "INTENT_TOKEN_NOT_RECEIVED", `You expected to receive ${m} but the simulation shows none arriving.`);
  }

  const karar = bulgu.some((b) => b.level === "BLOCK") ? "BLOCK" : bulgu.some((b) => b.level === "WARN") ? "WARN" : "ALLOW";
  return {
    verdict: karar,
    from: cuzdan, to: hedef, toLabel: ad(hedef), toIsContract: hedefBilgi.kontrat,
    call: cagri ? cagri.tur : data === "0x" ? "plain transfer" : "contract call",
    simulated: s.ok,
    balanceChanges: degisim.map(({ raw, ...d }) => d),
    findings: bulgu,
    gasEstimate: s.gaz ? Number(s.gaz) : null,
    measuredTokens: tokenler.map((t) => t.sembol || t.adres),
    limits: "Balance changes are measured for ETH, WETH, USDC, the target and tokens named in the calldata. The sell side of a token you buy is not tested here; use /token-check or /exit-check for that. Smart-contract wallets are simulated as if the signer were a plain account.",
    checkedAt: new Date().toISOString(),
  };
}

// Browser entry for agichainai.com/exchange/borrow.html (bundled with esbuild).
import { createPublicClient, createWalletClient, custom, http, fallback, formatUnits, parseUnits, getAddress } from "viem";
import { base, mainnet } from "viem/chains";
import { encodeFunctionData } from "viem";
import { PIYASALAR, KURAL, WAD, hesapla, bundleMaxLtv, islem, pozisyonOku, ERC20_ABI, MORPHO_ABI, WETH_ABI } from "./borc.js";
import { topluDestek, borcCagrilari, odemeCagrilari, topluDene, topluGonder } from "./tekimza.js";

const API = "https://agichainai-notary.aslanklc04.workers.dev";
const KOMISYON_ALICI = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426"; // AGIChainAI operator wallet
const $ = (id) => document.getElementById(id);
const ZINCIR = { base, ethereum: mainnet };
const KOMISYON_YAZI = (Number(KURAL.komisyonPct * 10000n / WAD) / 100) + "%";
let secim = "base-cbbtc";
try { const q = new URLSearchParams(location.search).get("market"); if (q && PIYASALAR[q]) secim = q; } catch {}
let P = PIYASALAR[secim];
const okurlar = {};
const okurAl = (k) => okurlar[k] || (okurlar[k] = createPublicClient({ chain: ZINCIR[PIYASALAR[k].ag], transport: fallback(PIYASALAR[k].rpc.map((u) => http(u))) }));
let okur = okurAl(secim);
let yazici = null, hesap = null, piyasa = null;
let toplu = null; // EIP-5792: "supported" | "ready" → everything in one signature; null → step by step

const yuzde = (w) => (Number((w * 10000n) / WAD) / 100).toFixed(2) + "%";
const usd = (u) => "$" + Number(formatUnits(u, 6)).toLocaleString("en-US", { maximumFractionDigits: 2 });
const btcFiyat = (oraclePrice) => Number(formatUnits((oraclePrice * 10n ** BigInt(P.ondalik)) / 10n ** 36n, 6)); // USDC per 1 collateral token
const durum = (t, tur = "") => { const e = $("durum"); e.textContent = t; e.className = tur; };

async function piyasaOku() {
  piyasa = await pozisyonOku(okur, { morpho: P.morpho, marketId: P.marketId, kullanici: hesap || undefined });
  $("fiyat").textContent = "$" + btcFiyat(piyasa.fiyat).toLocaleString("en-US", { maximumFractionDigits: 0 });
  $("lltv").textContent = yuzde(piyasa.marketParams.lltv);
  if (hesap) {
    const [btc, usdcBal] = await Promise.all([
      okur.readContract({ address: P.teminat, abi: ERC20_ABI, functionName: "balanceOf", args: [hesap] }),
      okur.readContract({ address: P.usdc, abi: ERC20_ABI, functionName: "balanceOf", args: [hesap] }),
    ]);
    $("bakiye").textContent = `${formatUnits(btc, P.ondalik)} ${P.teminatSembol} · ${usd(usdcBal)}`;
    $("poz").classList.toggle("gizli", piyasa.teminat === 0n && piyasa.borc === 0n);
    $("pTeminat").textContent = formatUnits(piyasa.teminat, P.ondalik) + " " + P.teminatSembol;
    $("pBorc").textContent = usd(piyasa.borc);
    $("pLtv").textContent = piyasa.borc === 0n ? "—" : yuzde(piyasa.ltv);
    $("pLiq").textContent = piyasa.borc === 0n ? "—" : "$" + btcFiyat(piyasa.tasfiyeFiyati).toLocaleString("en-US", { maximumFractionDigits: 0 });
    $("pLtv").className = piyasa.durum === "OK" ? "ok" : "hata";
  }
  ozet();
}

function girdiler() {
  let teminat = 0n, borc = 0n;
  try { teminat = parseUnits($("teminat").value || "0", P.ondalik); } catch {}
  try { borc = parseUnits($("borc").value || "0", 6); } catch {}
  return { teminat, borc };
}

function ozet() {
  if (!piyasa) return;
  const { teminat, borc } = girdiler();
  const r = hesapla({ teminat, borc, oraclePrice: piyasa.fiyat, lltv: piyasa.marketParams.lltv, oncekiBorc: piyasa.borc, oncekiTeminat: piyasa.teminat });
  $("oLtv").textContent = r.teminatDegeri === 0n ? "—" : yuzde(r.ltv);
  $("oFee").textContent = usd(r.komisyon) + " (" + KOMISYON_YAZI + ", one time)";
  $("oNet").textContent = usd(r.net);
  $("oLiq").textContent = r.tasfiyeFiyati === 0n ? "—" : "$" + btcFiyat(r.tasfiyeFiyati).toLocaleString("en-US", { maximumFractionDigits: 0 });
  $("oDusus").textContent = r.teminatDegeri === 0n || borc === 0n ? "—" : yuzde(r.dususPayi);
  $("oMax").textContent = usd(r.azamiBorc > 0n ? r.azamiBorc : 0n);
  const uygun = hesap && borc > 0n && r.durum !== "BLOCK";
  $("al").disabled = !uygun;
  $("uyari").textContent = r.durum === "BLOCK" ? "Above the 70% limit of this page. Borrow less or add collateral." : r.durum === "WARN" ? `Above 60%: a ~30% ${P.varlik} drop could get this position liquidated.` : "";
}

async function baglan() {
  if (!window.ethereum) return durum("Install MetaMask or another wallet first.", "hata");
  const [a] = await window.ethereum.request({ method: "eth_requestAccounts" });
  hesap = getAddress(a);
  if (!(await agaGec())) return;
  $("baglan").textContent = hesap.slice(0, 6) + "…" + hesap.slice(-4);
  alarmHazirla();
  await piyasaOku();
}

async function agaGec() {
  try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x" + P.chainId.toString(16) }] }); }
  catch { durum(`Switch your wallet to ${ZINCIR[P.ag].name}.`, "hata"); return false; }
  yazici = createWalletClient({ account: hesap, chain: ZINCIR[P.ag], transport: custom(window.ethereum) });
  toplu = await topluDestek(window.ethereum, hesap, P.chainId);
  const n = $("adimNot");
  if (n && toplu) n.textContent = "One signature: your wallet approves the exact amount, deposits and borrows together. If any part fails, nothing happens. The permission it needs is added and removed in the same step." + (toplu === "ready" ? " Your wallet may first ask to turn on its smart account; if you say no, we continue step by step." : "");
  else if (n && adimNotIlk) { n.innerHTML = adimNotIlk; for (const e of n.querySelectorAll(".sembol")) e.textContent = P.teminatSembol; }
  return true;
}
const adimNotIlk = $("adimNot")?.innerHTML; // static text from the page itself

/** One-signature path. Returns the tx hash, or null when the wallet wants separate steps (nothing was sent). */
async function tekImza(cagrilar, ad) {
  durum(`${ad}: checking…`);
  await topluDene(okur, hesap, cagrilar);
  durum(`${ad}: confirm once in your wallet…`);
  const s = await topluGonder(window.ethereum, { hesap, chainId: P.chainId, cagrilar, durum: () => durum(`${ad}: waiting for the network…`) });
  if (s.adimAdim) { toplu = null; return null; }
  return s.hash || "";
}

async function piyasaSec(k) {
  if (!PIYASALAR[k]) return;
  secim = k; P = PIYASALAR[k]; okur = okurAl(k);
  try { history.replaceState(null, "", "?market=" + k); } catch {}
  for (const e of document.querySelectorAll(".sembol")) e.textContent = P.teminatSembol;
  for (const e of document.querySelectorAll(".varlik")) e.textContent = P.varlik;
  $("sarNot")?.classList.toggle("gizli", !P.sarmalanabilir);
  if ($("teminat")) $("teminat").placeholder = P.varlik === "ETH" ? "1.0" : "0.10";
  $("gaz").textContent = P.gaz;
  $("kontrat").textContent = `Morpho ${P.morpho.slice(0, 6)}…${P.morpho.slice(-5)}, BlueBundlesV1 ${P.blueBundlesV1.slice(0, 6)}…${P.blueBundlesV1.slice(-4)}, market ${P.marketId.slice(0, 10)}…`;
  durum("");
  for (const id of ["fiyat", "lltv"]) $(id).textContent = "…";
  if (hesap && !(await agaGec())) return;
  alarmHazirla();
  await piyasaOku().catch(() => durum("Could not read the network right now. Try again in a minute.", "hata"));
}

async function gonder(tx, ad) {
  durum(`${ad}: checking…`);
  await okur.call({ account: hesap, ...tx }); // simulate first; throws with the revert reason
  durum(`${ad}: confirm in your wallet…`);
  const h = await yazici.sendTransaction(tx);
  durum(`${ad}: waiting for Base…`);
  const r = await okur.waitForTransactionReceipt({ hash: h });
  if (r.status !== "success") throw new Error(`${ad} failed on-chain`);
  return h;
}

async function borcAl() {
  try {
    const { teminat, borc } = girdiler();
    const r = hesapla({ teminat, borc, oraclePrice: piyasa.fiyat, lltv: piyasa.marketParams.lltv, oncekiBorc: piyasa.borc, oncekiTeminat: piyasa.teminat });
    if (r.durum === "BLOCK") throw new Error("Above the 70% limit.");
    if (!$("anladim").checked) throw new Error("Tick the risk box first.");
    if (toplu) {
      const [bakiye, eth, izin, yetkili] = await Promise.all([
        okur.readContract({ address: P.teminat, abi: ERC20_ABI, functionName: "balanceOf", args: [hesap] }),
        okur.getBalance({ address: hesap }),
        okur.readContract({ address: P.teminat, abi: ERC20_ABI, functionName: "allowance", args: [hesap, P.blueBundlesV1] }),
        okur.readContract({ address: P.morpho, abi: MORPHO_ABI, functionName: "isAuthorized", args: [hesap, P.blueBundlesV1] }),
      ]);
      const eksik = teminat > bakiye ? teminat - bakiye : 0n;
      if (eksik > 0n && (!P.sarmalanabilir || eth < eksik)) throw new Error(`Not enough ${P.sarmalanabilir ? "ETH or WETH" : P.teminatSembol}: ${formatUnits(eksik, P.ondalik)} missing.`);
      const h = await tekImza(borcCagrilari({ P, marketParams: piyasa.marketParams, teminat, borc, maxLtv: bundleMaxLtv(r.ltv), komisyonAlici: KOMISYON_ALICI, sonTarih: BigInt(Math.floor(Date.now() / 1000) + 600), izin, yetkili, eksikWeth: eksik }), "Deposit and borrow");
      if (h !== null) return bitti(h, r);
    }
    if (teminat > 0n && P.sarmalanabilir) {
      // WETH market: wrap the missing amount of the user's own ETH into WETH first (WETH.deposit, 1:1, user's wallet).
      const [weth, eth] = await Promise.all([
        okur.readContract({ address: P.teminat, abi: ERC20_ABI, functionName: "balanceOf", args: [hesap] }),
        okur.getBalance({ address: hesap }),
      ]);
      if (weth < teminat) {
        const eksik = teminat - weth;
        if (eth < eksik) throw new Error(`Not enough ETH: you need ${formatUnits(eksik, 18)} more ETH or WETH.`);
        await gonder({ to: P.teminat, data: encodeFunctionData({ abi: WETH_ABI, functionName: "deposit" }), value: eksik }, `Wrap ${formatUnits(eksik, 18)} ETH into WETH`);
      }
    }
    if (teminat > 0n) {
      const izin = await okur.readContract({ address: P.teminat, abi: ERC20_ABI, functionName: "allowance", args: [hesap, P.blueBundlesV1] });
      if (izin < teminat) await gonder(islem.onay(P.teminat, P.blueBundlesV1, teminat), `1/3 Approve ${P.teminatSembol} (exact amount)`);
    }
    const yetkili = await okur.readContract({ address: P.morpho, abi: MORPHO_ABI, functionName: "isAuthorized", args: [hesap, P.blueBundlesV1] });
    if (!yetkili) await gonder(islem.yetki(P.morpho, P.blueBundlesV1), "2/3 Allow Morpho's bundle to borrow for you");
    const tx = islem.teminatVeBorc({
      bundles: P.blueBundlesV1, marketParams: piyasa.marketParams, teminat, borc,
      maxLtv: bundleMaxLtv(r.ltv), komisyonAlici: KOMISYON_ALICI, sonTarih: BigInt(Math.floor(Date.now() / 1000) + 600),
    });
    const h = await gonder(tx, "3/3 Deposit and borrow");
    await bitti(h, r);
  } catch (e) { durum(String(e.shortMessage || e.message).slice(0, 220), "hata"); }
}
async function bitti(h, r) {
  durum(`Done. ${usd(r.net)} USDC is in your wallet. Tx ${P.tarayici}${h} … Turn on phone alerts below so you hear about it if ${P.varlik} falls.`, "ok");
  await piyasaOku().catch(() => {});
}

async function hepsiniOde() {
  try {
    await piyasaOku();
    const azami = piyasa.borc + piyasa.borc / 1000n + 10n ** 6n; // +0.1% +$1 for interest until inclusion; unused part comes back
    if (toplu) {
      const yetkili = await okur.readContract({ address: P.morpho, abi: MORPHO_ABI, functionName: "isAuthorized", args: [hesap, P.blueBundlesV1] });
      const h = await tekImza(odemeCagrilari({ P, marketParams: piyasa.marketParams, azamiOdeme: azami, teminatCek: piyasa.teminat, sonTarih: BigInt(Math.floor(Date.now() / 1000) + 600), yetkili }), "Repay and withdraw");
      if (h !== null) { durum(`Repaid. Your ${P.teminatSembol} is back in your wallet.`, "ok"); return await piyasaOku().catch(() => {}); }
    }
    const izin = await okur.readContract({ address: P.usdc, abi: ERC20_ABI, functionName: "allowance", args: [hesap, P.blueBundlesV1] });
    if (izin < azami) await gonder(islem.onay(P.usdc, P.blueBundlesV1, azami), "1/2 Approve USDC for repayment");
    await gonder(islem.odeVeCek({ bundles: P.blueBundlesV1, marketParams: piyasa.marketParams, tumu: true, azamiOdeme: azami, teminatCek: piyasa.teminat, sonTarih: BigInt(Math.floor(Date.now() / 1000) + 600) }), `2/2 Repay and withdraw ${P.teminatSembol}`);
    durum(`Repaid. Your ${P.teminatSembol} is back in your wallet.`, "ok");
    await piyasaOku();
  } catch (e) { durum(String(e.shortMessage || e.message).slice(0, 220), "hata"); }
}


// Liquidation alerts (ntfy.sh channel kept in this browser; the worker stores address + channel only).
const alarmAnahtar = () => "agichainai-borrow-alert:" + secim + ":" + (hesap || "").toLowerCase();
function alarmGoster(topic) {
  $("alarmBilgi").classList.toggle("gizli", !topic);
  $("alarmAc").classList.toggle("gizli", !!topic);
  if (!topic) return;
  $("alarmLink").href = "https://ntfy.sh/" + topic; $("alarmLink").textContent = "ntfy.sh/" + topic; $("alarmTopic").textContent = topic;
}
function alarmHazirla() {
  $("alarmAc").disabled = !hesap;
  $("alarmAc").textContent = hesap ? "Turn on phone alerts" : "Connect wallet to turn on alerts";
  let t = null; try { t = localStorage.getItem(alarmAnahtar()); } catch {}
  alarmGoster(hesap ? t : null);
}
async function alarmAc() {
  try {
    durum("Turning on alerts…");
    const r = await fetch(API + "/borrow/alerts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: hesap, market: secim }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "could not turn on alerts");
    try { localStorage.setItem(alarmAnahtar(), j.topic); } catch {}
    alarmGoster(j.topic);
    durum("Alerts are on. " + (j.status || ""), "ok");
  } catch (e) { durum(String(e.message).slice(0, 200), "hata"); }
}
async function alarmKapat() {
  let t = null; try { t = localStorage.getItem(alarmAnahtar()); } catch {}
  try {
    if (t) await fetch(API + "/borrow/alerts", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: hesap, topic: t }) });
    try { localStorage.removeItem(alarmAnahtar()); } catch {}
    alarmGoster(null); durum("Alerts turned off.", "ok");
  } catch (e) { durum(String(e.message).slice(0, 200), "hata"); }
}
$("alarmAc").onclick = alarmAc;
$("alarmKapat").onclick = alarmKapat;
$("baglan").onclick = baglan;
$("al").onclick = borcAl;
$("ode").onclick = hepsiniOde;
for (const id of ["teminat", "borc"]) $(id).oninput = ozet;
$("piyasa").value = secim;
$("piyasa").onchange = (e) => piyasaSec(e.target.value);
// Prefilled link from /borrow/quote (an AI assistant or a person): ?collateral=0.5&borrow=10000. Only fills the
// boxes; nothing is sent and nothing is signed until the owner connects their wallet and confirms.
try {
  const q = new URLSearchParams(location.search), sayi = /^\d{1,15}(\.\d{1,18})?$/;
  const t = q.get("collateral"), b = q.get("borrow");
  if (t && sayi.test(t)) $("teminat").value = t;
  if (b && sayi.test(b)) $("borc").value = b;
  if ((t && sayi.test(t)) || (b && sayi.test(b))) durum("Amounts filled in from your link. Check them, then connect your wallet.", "");
} catch {}
piyasaSec(secim);

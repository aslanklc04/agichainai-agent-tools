// Browser entry for agichainai.com/exchange/borrow.html (bundled with esbuild).
import { createPublicClient, createWalletClient, custom, http, formatUnits, parseUnits, getAddress } from "viem";
import { base } from "viem/chains";
import { BASE, KURAL, WAD, hesapla, bundleMaxLtv, islem, pozisyonOku, ERC20_ABI, MORPHO_ABI } from "./borc.js";

const API = "https://agichainai-notary.aslanklc04.workers.dev";
const KOMISYON_ALICI = "0x0F3A5d0f1977c2b3863a6903eD18568C55700426"; // AGIChainAI operator wallet
const $ = (id) => document.getElementById(id);
const okur = createPublicClient({ chain: base, transport: http("https://mainnet.base.org") });
let yazici = null, hesap = null, piyasa = null;

const yuzde = (w) => (Number((w * 10000n) / WAD) / 100).toFixed(2) + "%";
const usd = (u) => "$" + Number(formatUnits(u, 6)).toLocaleString("en-US", { maximumFractionDigits: 2 });
const btcFiyat = (oraclePrice) => Number(formatUnits((oraclePrice * 10n ** 8n) / 10n ** 36n, 6)); // USDC per 1 cbBTC
const durum = (t, tur = "") => { const e = $("durum"); e.textContent = t; e.className = tur; };

async function piyasaOku() {
  piyasa = await pozisyonOku(okur, { kullanici: hesap || undefined });
  $("fiyat").textContent = "$" + btcFiyat(piyasa.fiyat).toLocaleString("en-US", { maximumFractionDigits: 0 });
  $("lltv").textContent = yuzde(piyasa.marketParams.lltv);
  if (hesap) {
    const [btc, usdcBal] = await Promise.all([
      okur.readContract({ address: BASE.cbBTC, abi: ERC20_ABI, functionName: "balanceOf", args: [hesap] }),
      okur.readContract({ address: BASE.usdc, abi: ERC20_ABI, functionName: "balanceOf", args: [hesap] }),
    ]);
    $("bakiye").textContent = `${formatUnits(btc, 8)} cbBTC · ${usd(usdcBal)}`;
    $("poz").classList.toggle("gizli", piyasa.teminat === 0n && piyasa.borc === 0n);
    $("pTeminat").textContent = formatUnits(piyasa.teminat, 8) + " cbBTC";
    $("pBorc").textContent = usd(piyasa.borc);
    $("pLtv").textContent = piyasa.borc === 0n ? "—" : yuzde(piyasa.ltv);
    $("pLiq").textContent = piyasa.borc === 0n ? "—" : "$" + btcFiyat(piyasa.tasfiyeFiyati).toLocaleString("en-US", { maximumFractionDigits: 0 });
    $("pLtv").className = piyasa.durum === "OK" ? "ok" : "hata";
  }
  ozet();
}

function girdiler() {
  let teminat = 0n, borc = 0n;
  try { teminat = parseUnits($("teminat").value || "0", 8); } catch {}
  try { borc = parseUnits($("borc").value || "0", 6); } catch {}
  return { teminat, borc };
}

function ozet() {
  if (!piyasa) return;
  const { teminat, borc } = girdiler();
  const r = hesapla({ teminat, borc, oraclePrice: piyasa.fiyat, lltv: piyasa.marketParams.lltv, oncekiBorc: piyasa.borc, oncekiTeminat: piyasa.teminat });
  $("oLtv").textContent = r.teminatDegeri === 0n ? "—" : yuzde(r.ltv);
  $("oFee").textContent = usd(r.komisyon) + " (0.5%)";
  $("oNet").textContent = usd(r.net);
  $("oLiq").textContent = r.tasfiyeFiyati === 0n ? "—" : "$" + btcFiyat(r.tasfiyeFiyati).toLocaleString("en-US", { maximumFractionDigits: 0 });
  $("oDusus").textContent = r.teminatDegeri === 0n || borc === 0n ? "—" : yuzde(r.dususPayi);
  $("oMax").textContent = usd(r.azamiBorc > 0n ? r.azamiBorc : 0n);
  const uygun = hesap && borc > 0n && r.durum !== "BLOCK";
  $("al").disabled = !uygun;
  $("uyari").textContent = r.durum === "BLOCK" ? "Above the 70% limit of this page. Borrow less or add collateral." : r.durum === "WARN" ? "Above 60%: a ~30% BTC drop could get this position liquidated." : "";
}

async function baglan() {
  if (!window.ethereum) return durum("Install MetaMask or another wallet first.", "hata");
  const [a] = await window.ethereum.request({ method: "eth_requestAccounts" });
  try { await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x2105" }] }); } catch { return durum("Switch your wallet to Base.", "hata"); }
  hesap = getAddress(a);
  yazici = createWalletClient({ account: hesap, chain: base, transport: custom(window.ethereum) });
  $("baglan").textContent = hesap.slice(0, 6) + "…" + hesap.slice(-4);
  alarmHazirla();
  await piyasaOku();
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
    if (teminat > 0n) {
      const izin = await okur.readContract({ address: BASE.cbBTC, abi: ERC20_ABI, functionName: "allowance", args: [hesap, BASE.blueBundlesV1] });
      if (izin < teminat) await gonder(islem.onay(BASE.cbBTC, BASE.blueBundlesV1, teminat), "1/3 Approve cbBTC (exact amount)");
    }
    const yetkili = await okur.readContract({ address: BASE.morpho, abi: MORPHO_ABI, functionName: "isAuthorized", args: [hesap, BASE.blueBundlesV1] });
    if (!yetkili) await gonder(islem.yetki(BASE.morpho, BASE.blueBundlesV1), "2/3 Allow Morpho's bundle to borrow for you");
    const tx = islem.teminatVeBorc({
      bundles: BASE.blueBundlesV1, marketParams: piyasa.marketParams, teminat, borc,
      maxLtv: bundleMaxLtv(r.ltv), komisyonAlici: KOMISYON_ALICI, sonTarih: BigInt(Math.floor(Date.now() / 1000) + 600),
    });
    const h = await gonder(tx, "3/3 Deposit and borrow");
    durum(`Done. ${usd(r.net)} USDC is in your wallet. Tx ${h.slice(0, 10)}… Turn on phone alerts below so you hear about it if BTC falls.`, "ok");
    await piyasaOku();
  } catch (e) { durum(String(e.shortMessage || e.message).slice(0, 220), "hata"); }
}

async function hepsiniOde() {
  try {
    await piyasaOku();
    const azami = piyasa.borc + piyasa.borc / 1000n + 10n ** 6n; // +0.1% +$1 for interest until inclusion; unused part comes back
    const izin = await okur.readContract({ address: BASE.usdc, abi: ERC20_ABI, functionName: "allowance", args: [hesap, BASE.blueBundlesV1] });
    if (izin < azami) await gonder(islem.onay(BASE.usdc, BASE.blueBundlesV1, azami), "1/2 Approve USDC for repayment");
    await gonder(islem.odeVeCek({ bundles: BASE.blueBundlesV1, marketParams: piyasa.marketParams, tumu: true, azamiOdeme: azami, teminatCek: piyasa.teminat, sonTarih: BigInt(Math.floor(Date.now() / 1000) + 600) }), "2/2 Repay and withdraw cbBTC");
    durum("Repaid. Your cbBTC is back in your wallet.", "ok");
    await piyasaOku();
  } catch (e) { durum(String(e.shortMessage || e.message).slice(0, 220), "hata"); }
}


// Liquidation alerts (ntfy.sh channel kept in this browser; the worker stores address + channel only).
const alarmAnahtar = () => "agichainai-borrow-alert:" + (hesap || "").toLowerCase();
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
    const r = await fetch(API + "/borrow/alerts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: hesap }) });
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
piyasaOku().catch(() => durum("Could not read Base right now. Try again in a minute.", "hata"));

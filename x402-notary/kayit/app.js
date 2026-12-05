// Scam Registry report page: MetaMask + raw JSON-RPC, no wallet library. Bundled into registry/bildir.html by build.mjs.
// Everything read from the chain is rendered with textContent: entries are written by anyone.
import { encodeFunctionData, decodeFunctionResult, decodeErrorResult, keccak256, stringToHex, getAddress, isAddress, parseAbi, formatUnits } from "viem";

const Q = new URLSearchParams(location.search);
const AYAR = {
  registry: Q.get("registry") || "0x13475e802417d03bc0edd8e0a3bd018235225ab6",
  api: (Q.get("api") || "https://agichainai-notary.aslanklc04.workers.dev").replace(/\/$/, ""),
  rpc: Q.get("rpc") || "https://mainnet.base.org",
  chainId: 8453,
  explorer: Q.get("explorer") || "https://basescan.org",
  listMax: 100,
};

const KAYIT = parseAbi([
  "function agi() view returns (address)",
  "function bond() view returns (uint256)",
  "function challengeWindow() view returns (uint64)",
  "function arbiter() view returns (address)",
  "function kayitSayisi() view returns (uint256)",
  "function kayitlar(uint256) view returns (address hedef, address bildiren, address itirazci, uint8 kategori, uint8 durum, uint64 baslangic, uint64 bitis, bytes32 kanitHash, string kanitURI)",
  "function aktifKayit(address) view returns (uint256)",
  "function bildir(address hedef, uint8 kategori, bytes32 kanitHash, string kanitURI, bytes32[] kurbanIslemleri) returns (uint256)",
  "function itirazEt(uint256 id, bytes32 gerekceHash)",
  "function kaldirmaIste(uint256 id, bytes32 gerekceHash)",
  "function kesinlestir(uint256 id)",
  "function karar(uint256 id, bool kayitDogru)",
  "function geriCek(uint256 id)",
  "function temizle(uint256 id)",
  "error GecersizDurum()", "error ZatenListede()", "error SureDolmadi()", "error SureDoldu()",
  "error YetkiYok()", "error AktarimBasarisiz()", "error KanitGerekli()",
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
]);
const ERC20 = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
]);
const HATALAR = {
  GecersizDurum: "The entry is not in a state that allows this action (or you tried to report yourself / the zero address).",
  ZatenListede: "This address already has an active entry. You can challenge it or wait for it to be decided.",
  SureDolmadi: "The 48-hour challenge window has not ended yet.",
  SureDoldu: "The challenge window has ended; a challenge is no longer possible. Ask for removal once it is accepted.",
  YetkiYok: "Only the reporter (or the arbiter, for rulings) can do this.",
  AktarimBasarisiz: "The AGI transfer failed.",
  KanitGerekli: "Between 1 and 5 victim transaction hashes are required.",
  ERC20InsufficientBalance: "Not enough AGI for the bond.",
  ERC20InsufficientAllowance: "The AGI approval is too small for the bond. Approve first.",
};
const KATEGORI = { 1: "Phishing / drainer", 2: "Address poisoning", 3: "Investment / pig-butchering", 4: "Impersonation", 9: "Other" };
const DURUM = ["None", "Pending", "Challenged", "Accepted", "Removal requested", "Rejected", "Removed"];

// ───── JSON-RPC ─────
let rpcId = 0;
async function rpc(method, params) {
  const r = await fetch(AYAR.rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }) });
  const j = await r.json();
  if (j.error) { const e = new Error(j.error.message); e.data = j.error.data; throw e; }
  return j.result;
}
async function oku(adres, abi, functionName, args = []) {
  const data = encodeFunctionData({ abi, functionName, args });
  const sonuc = await rpc("eth_call", [{ to: adres, data }, "latest"]);
  return decodeFunctionResult({ abi, functionName, data: sonuc });
}
function hataMetni(e) {
  if (e?.code === 4001) return "You rejected the request in your wallet.";
  let veri = e?.data?.data ?? e?.data?.originalError?.data ?? e?.data ?? e?.error?.data;
  if (veri && typeof veri === "object") veri = veri.data;
  if (typeof veri === "string" && veri.startsWith("0x") && veri.length >= 10) {
    try { const d = decodeErrorResult({ abi: [...KAYIT], data: veri }); return HATALAR[d.errorName] || d.errorName; } catch {}
  }
  return e?.message || String(e);
}

// ───── Wallet ─────
const cuzdan = { adres: null, eth: window.ethereum || null };
async function baglan() {
  if (!cuzdan.eth) throw new Error("No browser wallet found. Install MetaMask (or another EIP-1193 wallet) to report or challenge. Reading the registry works without one.");
  const [a] = await cuzdan.eth.request({ method: "eth_requestAccounts" });
  cuzdan.adres = getAddress(a);
  await agaGec();
  return cuzdan.adres;
}
async function agaGec() {
  const hex = "0x" + AYAR.chainId.toString(16);
  const simdiki = await cuzdan.eth.request({ method: "eth_chainId" });
  if (Number(simdiki) === AYAR.chainId) return;
  try { await cuzdan.eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] }); }
  catch (e) {
    if (e.code !== 4902) throw e;
    await cuzdan.eth.request({ method: "wallet_addEthereumChain", params: [{ chainId: hex, chainName: "Base", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://mainnet.base.org"], blockExplorerUrls: ["https://basescan.org"] }] });
  }
}
// Simulate first (clear error before the wallet pops up), then send, then wait for the receipt.
async function gonder(to, abi, functionName, args, durumYaz) {
  if (!cuzdan.adres) await baglan();
  await agaGec();
  const data = encodeFunctionData({ abi, functionName, args });
  try { await rpc("eth_call", [{ from: cuzdan.adres, to, data }, "latest"]); }
  catch (e) { throw new Error(hataMetni(e)); }
  durumYaz?.(`Confirm "${functionName}" in your wallet…`);
  let hash;
  try { hash = await cuzdan.eth.request({ method: "eth_sendTransaction", params: [{ from: cuzdan.adres, to, data }] }); }
  catch (e) { throw new Error(hataMetni(e)); }
  durumYaz?.(`Sent: ${hash}. Waiting for confirmation…`, hash);
  for (let i = 0; i < 120; i++) {
    const rc = await rpc("eth_getTransactionReceipt", [hash]).catch(() => null);
    if (rc) { if (rc.status !== "0x1") throw new Error(`Transaction ${hash} failed on-chain.`); return hash; }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`No confirmation yet for ${hash}. Check it on the explorer.`);
}

// ───── Registry reads ─────
const bilgi = {};
async function bilgiOku() {
  const [agi, bond, pencere, hakem, sayi] = await Promise.all([
    oku(AYAR.registry, KAYIT, "agi"), oku(AYAR.registry, KAYIT, "bond"), oku(AYAR.registry, KAYIT, "challengeWindow"),
    oku(AYAR.registry, KAYIT, "arbiter"), oku(AYAR.registry, KAYIT, "kayitSayisi"),
  ]);
  const ondalik = await oku(agi, ERC20, "decimals").catch(() => 18);
  Object.assign(bilgi, { agi, bond, pencere: Number(pencere), hakem: getAddress(hakem), sayi: Number(sayi), ondalik: Number(ondalik) });
  return bilgi;
}
const agiYaz = (m) => Number(formatUnits(m, bilgi.ondalik)).toLocaleString("en-US") + " AGI";

export function kayitDurumu(k, simdi = Math.floor(Date.now() / 1000), pencere = bilgi.pencere) {
  const d = Number(k.durum), bas = Number(k.baslangic), bit = Number(k.bitis);
  if (d === 1) {
    const kalan = bas + pencere - simdi;
    return kalan > 0
      ? { kod: "pending", etiket: `Pending: challenge window open (${saat(kalan)} left)`, txCheck: "WARN SCAM_REPORT_PENDING", kalan }
      : { kod: "finalizable", etiket: "Pending: window over, can be finalized", txCheck: "WARN SCAM_REPORT_PENDING", kalan: 0 };
  }
  if (d === 2) return { kod: "challenged", etiket: "Challenged: waiting for the arbiter", txCheck: "WARN SCAM_REPORT_PENDING" };
  if (d === 3) return bit > simdi
    ? { kod: "accepted", etiket: `Accepted until ${new Date(bit * 1000).toISOString().slice(0, 10)}`, txCheck: "BLOCK REPORTED_SCAM_ADDRESS" }
    : { kod: "expired", etiket: "Expired: can be closed (bond returns to reporter)", txCheck: "none" };
  if (d === 4) return { kod: "removal", etiket: "Removal requested: waiting for the arbiter", txCheck: bit > simdi ? "BLOCK REPORTED_SCAM_ADDRESS" : "none" };
  if (d === 5) return { kod: "rejected", etiket: "Rejected by the arbiter", txCheck: "none" };
  if (d === 6) return { kod: "removed", etiket: "Removed / withdrawn", txCheck: "none" };
  return { kod: "none", etiket: DURUM[d] || "?", txCheck: "none" };
}
function saat(s) { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${m} min` : `${m} min`; }

// Evidence stored on-chain as a data: URI can be checked against kanitHash right here.
export function kanitCoz(uri, hash) {
  const onek = "data:application/json;charset=utf-8,";
  if (!uri.startsWith(onek)) return { gomulu: false };
  try {
    const metin = decodeURIComponent(uri.slice(onek.length));
    return { gomulu: true, metin, belge: JSON.parse(metin), hashTutuyor: keccak256(stringToHex(metin)).toLowerCase() === String(hash).toLowerCase() };
  } catch { return { gomulu: true, bozuk: true, hashTutuyor: false }; }
}

async function kayitlariOku() {
  const ids = [];
  for (let i = bilgi.sayi - 1; i >= 0 && ids.length < AYAR.listMax; i--) ids.push(i);
  const sonuc = [];
  for (let i = 0; i < ids.length; i += 10) {
    const parca = await Promise.all(ids.slice(i, i + 10).map(async (id) => {
      const [hedef, bildiren, itirazci, kategori, durum, baslangic, bitis, kanitHash, kanitURI] = await oku(AYAR.registry, KAYIT, "kayitlar", [BigInt(id)]);
      return { id, hedef, bildiren, itirazci, kategori, durum, baslangic, bitis, kanitHash, kanitURI };
    }));
    sonuc.push(...parca);
  }
  return sonuc;
}

// ───── Evidence document (exact key order: its keccak256 is what goes on-chain) ─────
export function kanitBelgesi({ target, category, victimTxs, description }) {
  const sorun = [];
  if (!isAddress(String(target || "").trim())) sorun.push("Target must be a 0x address (40 hex characters).");
  const txler = [...new Set(String(victimTxs || "").split(/[\s,]+/).filter(Boolean).map((t) => t.toLowerCase()))];
  if (!txler.length) sorun.push("Add at least one victim transaction hash.");
  if (txler.length > 5) sorun.push("At most 5 victim transactions fit in one report.");
  for (const t of txler) if (!/^0x[0-9a-f]{64}$/.test(t)) sorun.push(`Not a transaction hash: ${t.slice(0, 20)}…`);
  const aciklama = String(description || "").trim();
  if (!aciklama) sorun.push("Write a short factual description.");
  if (aciklama.length > 1000) sorun.push("The description is limited to 1000 characters.");
  if (!KATEGORI[Number(category)]) sorun.push("Choose a category.");
  if (sorun.length) return { sorun };
  const belge = { version: 1, chainId: AYAR.chainId, target: getAddress(String(target).trim()), category: Number(category), victimTxs: txler, description: aciklama };
  const metin = JSON.stringify(belge);
  return { belge, metin, hash: keccak256(stringToHex(metin)), dataUri: "data:application/json;charset=utf-8," + encodeURIComponent(metin), sorun: [] };
}
async function kanitKontrol(metin) {
  const r = await fetch(AYAR.api + "/registry/evidence-check", { method: "POST", headers: { "content-type": "application/json" }, body: metin });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Evidence check failed (HTTP ${r.status}).`);
  return j;
}
export const gerekceHash = (metin) => keccak256(stringToHex(String(metin).trim()));

// ───── UI ─────
const $ = (s) => document.querySelector(s);
function el(etiket, ozellik = {}, ...cocuk) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(ozellik)) { if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  for (const c of cocuk.flat()) if (c != null) e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return e;
}
const kisa = (a) => a.slice(0, 6) + "…" + a.slice(-4);
const adresLink = (a) => el("a", { href: `${AYAR.explorer}/address/${a}`, target: "_blank", rel: "noopener", class: "mono", title: a }, kisa(a));
const txLink = (h) => el("a", { href: `${AYAR.explorer}/tx/${h}`, target: "_blank", rel: "noopener", class: "mono" }, kisa(h));
function guvenliLink(uri) {
  if (/^https:\/\/[^\s"'<>]+$/i.test(uri)) return el("a", { href: uri, target: "_blank", rel: "noopener noreferrer" }, uri.length > 60 ? uri.slice(0, 57) + "…" : uri);
  if (/^ipfs:\/\/[a-z0-9]+(\/[^\s"'<>]*)?$/i.test(uri)) return el("a", { href: "https://ipfs.io/ipfs/" + uri.slice(7), target: "_blank", rel: "noopener noreferrer" }, uri.slice(0, 60));
  return el("span", { class: "muted" }, uri ? uri.slice(0, 60) : "(none)");
}
function mesaj(kutu, tur, metin, hash) {
  kutu.replaceChildren(el("div", { class: "msg " + tur }, metin, hash ? [" ", txLink(hash)] : null));
}

async function cuzdanGoster() {
  const k = $("#wallet");
  if (!cuzdan.adres) { k.replaceChildren(el("button", { onclick: () => baglan().then(cuzdanGoster).then(listeGoster).catch((e) => mesaj($("#walletMsg"), "err", hataMetni(e))) }, "Connect wallet")); return; }
  const [bakiye, izin] = await Promise.all([oku(bilgi.agi, ERC20, "balanceOf", [cuzdan.adres]), oku(bilgi.agi, ERC20, "allowance", [cuzdan.adres, AYAR.registry])]);
  Object.assign(cuzdan, { bakiye, izin });
  k.replaceChildren(el("span", {}, "Connected: "), adresLink(cuzdan.adres), el("span", { class: "muted" }, ` · ${agiYaz(bakiye)} · approved for registry: ${agiYaz(izin)}`), cuzdan.adres === bilgi.hakem ? el("span", { class: "tag" }, " arbiter") : null);
}

// Report flow: build → check → approve → report.
let hazir = null;
async function onKontrol() {
  const kutu = $("#checkOut");
  hazir = null; $("#submit").disabled = true; $("#submitOut").replaceChildren(); $("#sponsorOut").replaceChildren();
  const r = kanitBelgesi({ target: $("#target").value, category: $("#category").value, victimTxs: $("#txs").value, description: $("#desc").value });
  if (r.sorun.length) { kutu.replaceChildren(el("div", { class: "msg err" }, el("ul", {}, r.sorun.map((s) => el("li", {}, s))))); return; }
  $("#json").textContent = JSON.stringify(r.belge, null, 2);
  $("#jsonBox").hidden = false;
  mesaj(kutu, "info", "Checking the victim transactions on Base…");
  try {
    const [k, aktif] = await Promise.all([kanitKontrol(r.metin), oku(AYAR.registry, KAYIT, "aktifKayit", [r.belge.target]).catch(() => 0n)]);
    const satirlar = [];
    if (k.evidenceHash && k.evidenceHash.toLowerCase() !== r.hash.toLowerCase()) satirlar.push(el("li", {}, "Warning: the server computed a different evidence hash. Do not submit; report this as a bug."));
    if (aktif > 0n) satirlar.push(el("li", {}, `This address already has an active entry (#${Number(aktif) - 1}). See the list below.`));
    if (cuzdan.adres && r.belge.target === cuzdan.adres) satirlar.push(el("li", {}, "You cannot report your own address."));
    for (const p of k.problems || []) satirlar.push(el("li", {}, p));
    const kabul = k.recommendation === "accept" && aktif === 0n && satirlar.length === (k.problems || []).length;
    kutu.replaceChildren(el("div", { class: "msg " + (kabul ? "ok" : "err") },
      el("strong", {}, kabul ? "Recommendation: accept. " : "Not ready to submit. "),
      `Verified victim transactions: ${(k.verifiedTxs || []).length} of ${r.belge.victimTxs.length}, distinct victims: ${k.distinctVictims ?? 0}. `,
      satirlar.length ? el("ul", {}, satirlar) : null,
      el("div", { class: "muted small" }, k.note || "")));
    if (kabul) { hazir = r; $("#submit").disabled = false; sponsorKutusu(r, k); }
  } catch (e) { mesaj(kutu, "err", hataMetni(e)); }
}
async function bildirGonder() {
  const kutu = $("#submitOut");
  if (!hazir) return;
  if (!$("#ack").checked) { mesaj(kutu, "err", "Please confirm that you have read the risks."); return; }
  const r = hazir;
  const uri = $("#uriMode").value === "data" ? r.dataUri : $("#uri").value.trim();
  if (!/^(https:\/\/|ipfs:\/\/)/.test(uri) && uri !== r.dataUri) { mesaj(kutu, "err", "The evidence URI must start with https:// or ipfs://, and must serve exactly the JSON shown above."); return; }
  try {
    await baglan(); await cuzdanGoster();
    if (cuzdan.adres === bilgi.hakem && !confirm("This is the arbiter wallet. If the report is challenged you would rule on your own report. Report anyway?")) { mesaj(kutu, "err", "Cancelled: the arbiter wallet should not report."); return; }
    if (cuzdan.bakiye < bilgi.bond) throw new Error(`You need ${agiYaz(bilgi.bond)} for the bond; this wallet has ${agiYaz(cuzdan.bakiye)}. Without AGI, publish a sponsorship request (above) and let an AGI holder file it.`);
    if (cuzdan.izin < bilgi.bond) {
      await gonder(bilgi.agi, ERC20, "approve", [AYAR.registry, bilgi.bond], (m, h) => mesaj(kutu, "info", "Step 1/2 (approve exactly the bond): " + m, h));
      await cuzdanGoster();
    }
    const hash = await gonder(AYAR.registry, KAYIT, "bildir", [r.belge.target, r.belge.category, r.hash, uri, r.belge.victimTxs], (m, h) => mesaj(kutu, "info", "Step 2/2 (report): " + m, h));
    mesaj(kutu, "ok", "Reported. Tx Check now warns about this address; it blocks it if nobody challenges within 48 hours and someone finalizes the entry.", hash);
    hazir = null; $("#submit").disabled = true;
    await bilgiOku(); await cuzdanGoster(); await listeGoster();
  } catch (e) { mesaj(kutu, "err", hataMetni(e)); }
}

// Challenge / removal need the same bond and a public reason (only its hash goes on-chain).
// The reason is published as a GitHub issue (prefilled link below) so the arbiter and anyone else can read it
// and check it against the hash in the transaction.
export const GEREKCE_REPO = "https://github.com/aslanklc04/agichainai-agent-tools";
export function gerekceIssueLinki({ id, fn, gerekce, hash, tx }) {
  const tur = fn === "itirazEt" ? "challenge" : "removal request";
  const govde = [
    `Registry entry: #${id}`,
    `Action: ${tur}`,
    `Transaction: ${tx ? AYAR.explorer + "/tx/" + tx : "(not sent yet)"}`,
    `Reason hash (keccak256 of the exact text below, trimmed): ${hash}`,
    "", "Reason (exact text):", "", "```text", String(gerekce).trim(), "```",
  ].join("\n");
  const q = new URLSearchParams({ title: `Registry entry #${id}: ${tur} reason`, labels: "registry-reason", body: govde });
  return `${GEREKCE_REPO}/issues/new?${q}`;
}
export const gerekceAramaLinki = (id) => `${GEREKCE_REPO}/issues?${new URLSearchParams({ q: `is:issue "Registry entry: #${id}"` })}`;

// ───── Sponsored reports ─────
// The bond (10,000 AGI) is out of reach for most victims. A victim who passed the evidence check publishes the exact
// evidence document; any AGI holder opens the sponsor link, the page rebuilds the document from it and refuses it
// unless it is byte-identical (same keccak256), then the sponsor reports and locks the bond. The live contract takes
// the bond from msg.sender, so the sponsor is the reporter on-chain: it gets the bond back, and loses it if wrong.
const b64url = (metin) => {
  let s = ""; for (const x of new TextEncoder().encode(metin)) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const b64urlCoz = (s) => {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new Error("not base64url");
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "===".slice((t.length + 3) % 4));
  return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};
const SPONSOR_PARAMS = ["registry", "api", "rpc", "explorer"];
export function sponsorLinki(metin, taban = location.href.split(/[?#]/)[0]) {
  const q = new URLSearchParams();
  for (const k of SPONSOR_PARAMS) if (Q.get(k)) q.set(k, Q.get(k));
  q.set("evidence", b64url(metin));
  return `${taban}?${q}`;
}
export function sponsorCoz(param) {
  let metin, b;
  try { metin = b64urlCoz(String(param)); } catch { return { sorun: "The sponsorship link is damaged (the evidence part is not valid base64url)." }; }
  try { b = JSON.parse(metin); } catch { return { sorun: "The sponsorship link does not contain an evidence document." }; }
  if (!b || b.version !== 1 || b.chainId !== AYAR.chainId) return { sorun: "The evidence in the link is for another version or chain." };
  const r = kanitBelgesi({ target: b.target, category: b.category, victimTxs: (Array.isArray(b.victimTxs) ? b.victimTxs : []).map(String).join("\n"), description: b.description });
  if (r.sorun.length) return { sorun: r.sorun.join(" ") };
  if (r.metin !== metin) return { sorun: "The evidence in the link is not in the page's exact format, so its hash would change. Ask the requester for a new link from this page." };
  return { r };
}
export const SPONSOR_URL_MAX = 7500; // GitHub rejects much longer issue URLs
export function sponsorIssueLinki({ r, k, link }) {
  const ozet = `Evidence check: recommendation ${k?.recommendation ?? "?"}, verified victim transactions ${(k?.verifiedTxs || []).length} of ${r.belge.victimTxs.length}, distinct victims ${k?.distinctVictims ?? 0}.`;
  const bas = [
    `Sponsor request for: ${r.belge.target}`,
    `Category: ${KATEGORI[r.belge.category]}`,
    `Evidence hash (keccak256 of the exact JSON): ${r.hash}`,
    ozet, "",
    "Sponsor link (opens the report page prefilled; the page refuses the evidence if its hash changes):", link, "",
  ];
  const son = [
    "A sponsor locks the bond and is the reporter on-chain: the bond comes back on withdrawal or expiry and is lost to a challenger if the arbiter rules the report wrong.",
    "The arbiter wallet should not sponsor: it would rule on its own report. Do not post personal data.",
  ];
  const yap = (ekJson) => {
    const govde = [...bas, ...(ekJson ? ["Evidence (exact JSON):", "", "```json", r.metin, "```", ""] : ["(The evidence JSON is inside the sponsor link; it was too long to repeat here.)", ""]), ...son].join("\n");
    const q = new URLSearchParams({ title: `Sponsor request: ${KATEGORI[r.belge.category]} report on ${kisa(r.belge.target)}`, labels: "registry-sponsor", body: govde });
    return `${GEREKCE_REPO}/issues/new?${q}`;
  };
  const tam = yap(true);
  return tam.length <= SPONSOR_URL_MAX ? tam : yap(false);
}
export const sponsorAramaLinki = () => `${GEREKCE_REPO}/issues?${new URLSearchParams({ q: "is:issue is:open label:registry-sponsor" })}`;
let sponsorHash = null; // set when the page was opened from a sponsor link

function sponsorKutusu(r, k) {
  const kutu = $("#sponsorOut");
  const satir = [];
  if (sponsorHash) {
    satir.push(el("div", { class: "msg " + (r.hash === sponsorHash ? "info" : "err") }, r.hash === sponsorHash
      ? "You are sponsoring this request: the evidence is unchanged. If you report, you lock the bond and are the reporter on-chain."
      : `The evidence no longer matches the sponsorship request (requested ${sponsorHash.slice(0, 10)}…, now ${r.hash.slice(0, 10)}…). Reporting it is your own report, not the requested one.`));
  } else {
    const link = sponsorLinki(r.metin);
    satir.push(el("div", { class: "msg info" },
      el("strong", {}, "No AGI for the bond? "),
      "Anyone holding AGI can file this report for you. ",
      el("a", { href: sponsorIssueLinki({ r, k, link }), target: "_blank", rel: "noopener", id: "sponsorIssue" }, "Publish a sponsorship request on GitHub (prefilled)"),
      ", or share the sponsor link directly: ",
      el("details", {}, el("summary", {}, "Sponsor link"), el("pre", { id: "sponsorLink" }, link)),
      el("div", { class: "small" }, "The sponsor is the reporter on-chain and gets the bond back; you get nothing back and risk nothing. ", el("a", { href: sponsorAramaLinki(), target: "_blank", rel: "noopener" }, "Open requests"))));
  }
  if (cuzdan.adres && bilgi.hakem && cuzdan.adres === bilgi.hakem)
    satir.push(el("div", { class: "msg err", id: "hakemUyari" }, "You are connected with the arbiter wallet. If this report is challenged, the arbiter would rule on its own report. Prefer an independent reporter or sponsor."));
  kutu.replaceChildren(...satir);
}
function sponsorYukle() {
  const p = Q.get("evidence");
  if (!p) return;
  const kutu = $("#prefillOut");
  const s = sponsorCoz(p);
  if (s.sorun) { kutu.replaceChildren(el("div", { class: "msg err" }, "Sponsorship link not loaded: " + s.sorun)); return; }
  const b = s.r.belge;
  $("#target").value = b.target; $("#category").value = String(b.category); $("#txs").value = b.victimTxs.join("\n"); $("#desc").value = b.description;
  $("#descCount").textContent = `${b.description.length}/1000`;
  sponsorHash = s.r.hash;
  kutu.replaceChildren(el("div", { class: "msg info", id: "prefillMsg" }, `Prefilled from a sponsorship request (evidence hash ${s.r.hash}). Check the victim transactions yourself, then run the evidence check. Reporting locks your bond.`));
}

async function teminatliIslem(fn, id, gerekce, kutu) {
  if (String(gerekce).trim().length < 20) { mesaj(kutu, "err", "Write a reason (at least 20 characters). Publish the same text where the arbiter can read it; only its hash goes on-chain."); return; }
  try {
    await baglan(); await cuzdanGoster();
    if (cuzdan.bakiye < bilgi.bond) throw new Error(`A ${fn === "itirazEt" ? "challenge" : "removal request"} locks the same bond: ${agiYaz(bilgi.bond)}. This wallet has ${agiYaz(cuzdan.bakiye)}.`);
    if (cuzdan.izin < bilgi.bond) { await gonder(bilgi.agi, ERC20, "approve", [AYAR.registry, bilgi.bond], (m, h) => mesaj(kutu, "info", "Step 1/2: " + m, h)); await cuzdanGoster(); }
    const h = gerekceHash(gerekce);
    const hash = await gonder(AYAR.registry, KAYIT, fn, [BigInt(id), h], (m, x) => mesaj(kutu, "info", "Step 2/2: " + m, x));
    // The list is re-rendered below (which drops this entry's box), so the result goes to a box outside the list.
    const dis = $("#listOut");
    dis.replaceChildren(el("div", { class: "msg ok" },
      `Done (entry #${id}). Reason hash ${h}. The arbiter decides; the winner receives both bonds. `, txLink(hash), " ",
      el("a", { href: gerekceIssueLinki({ id, fn, gerekce, hash: h, tx: hash }), target: "_blank", rel: "noopener", id: "reasonIssue" }, "Publish the reason on GitHub (prefilled)"),
      " — the arbiter reads reasons there."));
    await listeGoster();
  } catch (e) { mesaj(kutu, "err", hataMetni(e)); }
}
async function basitIslem(fn, args, kutu, basari) {
  try { const hash = await gonder(AYAR.registry, KAYIT, fn, args, (m, h) => mesaj(kutu, "info", m, h)); mesaj(kutu, "ok", basari, hash); await cuzdanGoster(); await listeGoster(); }
  catch (e) { mesaj(kutu, "err", hataMetni(e)); }
}

function eylemler(k, d) {
  const kutu = el("div", { class: "out" });
  const alan = el("div", { class: "actions" });
  const ben = cuzdan.adres;
  const gerekceli = (baslik, fn, aciklama) => {
    const ta = el("textarea", { rows: "3", placeholder: aciklama, maxlength: "2000" });
    return el("details", {}, el("summary", {}, baslik), ta, el("button", { onclick: () => teminatliIslem(fn, k.id, ta.value, kutu) }, `${baslik} (locks ${agiYaz(bilgi.bond)})`));
  };
  if (d.kod === "pending") alan.append(gerekceli("Challenge", "itirazEt", "Why is this report wrong? e.g. the payments were normal trades; link to proof."));
  if (d.kod === "finalizable") alan.append(el("button", { onclick: () => basitIslem("kesinlestir", [BigInt(k.id)], kutu, "Finalized: Tx Check now blocks this address.") }, "Finalize (anyone, gas only)"));
  if (d.kod === "accepted") alan.append(gerekceli("Request removal", "kaldirmaIste", "Why should this address be removed? e.g. you control it and can prove the funds were returned."));
  if (d.kod === "expired") alan.append(el("button", { onclick: () => basitIslem("temizle", [BigInt(k.id)], kutu, "Closed; the bond went back to the reporter.") }, "Close expired entry"));
  if (ben && getAddress(k.bildiren) === ben && (Number(k.durum) === 1 || Number(k.durum) === 3))
    alan.append(el("button", { class: "secondary", onclick: () => confirm("Withdraw your report and get your bond back?") && basitIslem("geriCek", [BigInt(k.id)], kutu, "Withdrawn; your bond is back.") }, "Withdraw my report"));
  if (Number(k.durum) === 2 || Number(k.durum) === 4) {
    const ta = el("textarea", { rows: "2", placeholder: "Paste a published reason to compare with the hash in the challenge transaction" });
    const cikti = el("span", { class: "mono small" });
    alan.append(el("a", { href: gerekceAramaLinki(k.id), target: "_blank", rel: "noopener" }, "Published reasons"), " ",
      el("details", {}, el("summary", {}, "Hash a reason"), ta, el("button", { class: "secondary", onclick: () => { cikti.textContent = ta.value.trim() ? gerekceHash(ta.value) : ""; } }, "Compute hash"), " ", cikti));
  }
  if (ben && ben === bilgi.hakem && (Number(k.durum) === 2 || Number(k.durum) === 4))
    alan.append(el("span", { class: "muted" }, "Arbiter: "),
      el("button", { onclick: () => confirm(`Rule entry #${k.id} CORRECT (keep listed)?`) && basitIslem("karar", [BigInt(k.id), true], kutu, "Ruling recorded: entry stays.") }, "Report is correct"),
      el("button", { class: "secondary", onclick: () => confirm(`Rule entry #${k.id} WRONG (remove)?`) && basitIslem("karar", [BigInt(k.id), false], kutu, "Ruling recorded: entry removed.") }, "Report is wrong"));
  return [alan, kutu];
}

async function listeGoster() {
  const k = $("#list");
  try {
    await bilgiOku();
    $("#params").textContent = `Bond ${agiYaz(bilgi.bond)} · challenge window ${bilgi.pencere / 3600} h · ${bilgi.sayi} entr${bilgi.sayi === 1 ? "y" : "ies"} · arbiter ${kisa(bilgi.hakem)}`;
    const kayitlar = await kayitlariOku();
    if (!kayitlar.length) { k.replaceChildren(el("p", { class: "muted" }, "No entries yet.")); return; }
    // Chain time, not the browser clock: the contract decides with block.timestamp.
    const blok = await rpc("eth_getBlockByNumber", ["latest", false]).catch(() => null);
    const simdi = blok ? Number(blok.timestamp) : Math.floor(Date.now() / 1000);
    k.replaceChildren(...kayitlar.map((x) => {
      const d = kayitDurumu(x, simdi);
      const kanit = kanitCoz(x.kanitURI, x.kanitHash);
      const kanitGoster = kanit.gomulu
        ? el("details", {}, el("summary", {}, kanit.hashTutuyor ? "Evidence (on-chain, hash ✓)" : "Evidence (on-chain, hash does NOT match)"),
            kanit.belge ? [el("p", {}, kanit.belge.description || ""), el("div", {}, "Victim transactions: ", ...(kanit.belge.victimTxs || []).filter((t) => /^0x[0-9a-fA-F]{64}$/.test(t)).map((t) => [txLink(t), " "]))] : el("p", {}, "Unreadable evidence."))
        : el("div", {}, "Evidence: ", guvenliLink(x.kanitURI), el("span", { class: "muted small" }, " (off-chain; its keccak256 must equal " + x.kanitHash.slice(0, 10) + "…)"));
      return el("div", { class: "entry " + d.kod },
        el("div", { class: "row" }, el("strong", {}, `#${x.id}`), adresLink(getAddress(x.hedef)), el("span", { class: "tag" }, KATEGORI[Number(x.kategori)] || "Category " + x.kategori), el("span", { class: "status" }, d.etiket)),
        el("div", { class: "small muted" }, "Reporter ", adresLink(getAddress(x.bildiren)), ` · Tx Check: ${d.txCheck}`),
        kanitGoster, ...eylemler(x, d));
    }));
  } catch (e) { k.replaceChildren(el("div", { class: "msg err" }, "Could not read the registry: " + hataMetni(e))); }
}

function indir() {
  if (!hazir && !$("#json").textContent) return;
  const metin = hazir ? hazir.metin : JSON.stringify(JSON.parse($("#json").textContent));
  const a = el("a", { href: URL.createObjectURL(new Blob([metin], { type: "application/json" })), download: "evidence.json" });
  a.click();
}

function kur() {
  $("#registryAddr").replaceChildren(adresLink(getAddress(AYAR.registry)));
  $("#check").addEventListener("click", onKontrol);
  $("#submit").addEventListener("click", bildirGonder);
  $("#download").addEventListener("click", indir);
  $("#refresh").addEventListener("click", listeGoster);
  for (const s of ["#target", "#category", "#txs", "#desc"]) $(s).addEventListener("input", () => { hazir = null; $("#submit").disabled = true; $("#sponsorOut").replaceChildren(); });
  sponsorYukle();
  $("#uriMode").addEventListener("change", () => { $("#uri").hidden = $("#uriMode").value === "data"; });
  $("#desc").addEventListener("input", () => { $("#descCount").textContent = `${$("#desc").value.length}/1000`; });
  if (cuzdan.eth?.on) cuzdan.eth.on("accountsChanged", (a) => { cuzdan.adres = a[0] ? getAddress(a[0]) : null; cuzdanGoster().then(listeGoster); });
  listeGoster().then(cuzdanGoster).catch(() => {});
}
if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", kur);
window.KayitSayfa = { AYAR, kanitBelgesi, kanitCoz, kayitDurumu, gerekceHash, gerekceIssueLinki, sponsorLinki, sponsorCoz, sponsorIssueLinki };

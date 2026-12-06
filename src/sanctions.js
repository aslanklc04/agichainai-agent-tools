// Yaptırım taraması: ajanın ödeme yapacağı ya da işlem göndereceği adresi OFAC SDN listesindeki
// dijital para adreslerine karşı kontrol eder. Yerel ve ücretsizdir; ağ çağrısı gerekmez.
//
// Neden: x402 ödemesi ya da bir token transferi imzalandıktan sonra geri alınamaz. Ajanın sahibi ABD
// kişisiyse yaptırımlı bir adrese ödeme, niyet aranmadan (strict liability) yaptırım ihlali sayılabilir.
// Bu modül hukuki tavsiye ya da tam bir uyum programı değildir: yalnızca OFAC'ın adres olarak yayınladığı
// EVM adreslerini yakalar; isim taraması, AB/BM listeleri ve dolaylı maruziyet (ör. 2 sıçrama) kapsam dışıdır.
import { getAddress } from "viem";
import { OFAC_EVM } from "./ofac-evm.js";

export const OFAC_LIST_BASE = "https://raw.githubusercontent.com/0xB10C/ofac-sanctioned-digital-currency-addresses/lists/";
const EVM_LISTS = ["ETH", "USDC", "USDT", "ARB", "BSC"];

function norm(a) {
  if (typeof a !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(a)) return null;
  return a.toLowerCase();
}

/** Liste nesnesi: { source, fetchedAt, addresses: Set<string> (küçük harf) } */
export function makeList(addresses, meta = {}) {
  const s = new Set();
  for (const a of addresses) { const n = norm(a); if (n) s.add(n); }
  return { source: meta.source || "custom", fetchedAt: meta.fetchedAt || null, addresses: s };
}

export const BUNDLED_OFAC = makeList(OFAC_EVM.addresses, OFAC_EVM);

/**
 * Güncel listeyi indirir (yalnızca EVM adresleri). Ağ hatasında hata fırlatır; çağıran paketteki
 * anlık görüntüye düşebilir (loadOfacList). Kaldırılan (delist edilen) adresler de buna yansır.
 */
export async function fetchOfacEvm({ fetch: f = fetch, base = OFAC_LIST_BASE } = {}) {
  const all = [];
  for (const k of EVM_LISTS) {
    const r = await f(base + `sanctioned_addresses_${k}.txt`);
    if (r.status === 404) continue;
    if (r.status !== 200) throw new Error(`OFAC list ${k}: HTTP ${r.status}`);
    for (const line of (await r.text()).split(/\r?\n/)) if (norm(line.trim())) all.push(line.trim());
  }
  if (all.length < 50) throw new Error(`OFAC list looks truncated (${all.length} EVM addresses)`);
  return makeList(all, { source: base, fetchedAt: new Date().toISOString() });
}

/** Güncel listeyi dener; olmazsa paketteki anlık görüntüyü döndürür (stale: true). */
export async function loadOfacList(opts = {}) {
  try { return { ...(await fetchOfacEvm(opts)), stale: false }; }
  catch (e) { return { ...BUNDLED_OFAC, stale: true, error: String(e.message || e) }; }
}

/** Tek adres kontrolü. */
export function screenAddress(address, list = BUNDLED_OFAC) {
  const n = norm(address);
  if (!n) throw new Error("address must be a 0x-prefixed 20-byte address");
  const hit = list.addresses.has(n);
  return {
    address: getAddress(n),
    sanctioned: hit,
    list: "OFAC SDN (digital currency addresses, EVM)",
    listDate: list.fetchedAt,
    source: list.source,
    note: hit
      ? "This address is on the OFAC SDN list. Do not pay or send to it."
      : "Not on the OFAC SDN address list. This is not a full sanctions check (no name, EU/UN or indirect-exposure screening).",
  };
}

// ERC-20 çağrılarında asıl alıcı calldata'dadır: transfer(to,amt), approve(spender,amt),
// transferFrom(from,to,amt), increaseAllowance(spender,amt), setApprovalForAll(operator,bool).
const SEL = { "0xa9059cbb": [0], "0x095ea7b3": [0], "0x23b872dd": [0, 1], "0x39509351": [0], "0xa22cb465": [0] };

/** Bir işlemin dokunduğu karşı taraf adresleri: hedef + bilinen ERC-20/721 çağrılarındaki adresler. */
export function counterparties({ to, data }) {
  const out = [];
  const t = norm(to); if (t) out.push(t);
  const d = typeof data === "string" ? data.toLowerCase() : "0x";
  const idx = SEL[d.slice(0, 10)];
  if (idx) for (const i of idx) {
    const word = d.slice(10 + i * 64, 10 + (i + 1) * 64);
    if (word.length === 64 && /^0{24}/.test(word)) out.push("0x" + word.slice(24));
  }
  return [...new Set(out)];
}

/** İşlemin karşı taraflarından yaptırımlı olanlar (boş dizi = eşleşme yok). */
export function screenTx(tx, list = BUNDLED_OFAC) {
  return counterparties(tx).filter((a) => list.addresses.has(a)).map((a) => getAddress(a));
}

/**
 * x402 PaymentPolicy: alıcısı (payTo) yaptırım listesinde olan seçenekleri düşürür. Hiçbiri kalmazsa
 * @x402/fetch ödeme oluşturmaz; imza atılmaz. wrapFetchWithPaymentFromConfig({ policies: [...] }).
 */
export function sanctionsPolicy({ list = BUNDLED_OFAC, onReject } = {}) {
  return (_version, reqs) => reqs.filter((r) => {
    const n = norm(r.payTo);
    const bad = n && list.addresses.has(n);
    if (bad && onReject) onReject(`payTo ${r.payTo} is on the OFAC SDN list`, r);
    return !bad;
  });
}

// Real drand rounds for the tests.
import fs from "fs"; const G = 1727521075, K = "https://api.drand.sh/v2/beacons/evmnet/rounds/", al = async (r) => { for (let i = 0; i < 4; i++) try { const x = await fetch(K + r); if (x.ok) return x.json(); } catch {} throw new Error("round " + r); };
const now = Math.floor(Date.now() / 1000), last = Math.floor((now - G) / 3), secretTime = now - 3600, round = Math.floor((secretTime + 60 - G) / 3) + 2, sig = "0x" + (await al(round)).signature, rounds = [], sigs = [];
for (let i = 0; i < 40; i++) { const r = i < 4 ? i + 100 : 1000 + Math.floor(Math.random() * (last - 1000)); rounds.push(r); sigs.push("0x" + (await al(r)).signature); }
fs.writeFileSync(new URL("beacons.json", import.meta.url), JSON.stringify({ secretTime, round, sig, rounds, sigs })); console.log("rounds", rounds.length, "last", last);

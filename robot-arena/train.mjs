// Train a fight plan on your own machine: curl -o engine.mjs https://agichainai.com/assets/ring-engine.js && node train.mjs
import { planAl, dovus, ROBOTLAR } from "./engine.mjs";

const plan = {
  build: { power: 3, speed: 3, armor: 2, stamina: 2 },
  rules: [
    { if: { distance: { max: 1.45 }, rivalPhase: "recovery", myEnergy: { min: 35 } }, do: ["heavy", "punch"] },
    { if: { distance: { max: 1.38 }, rivalDoing: "block" }, do: ["shove", "heavy"] },
    { if: { distance: { max: 1.7 }, rivalPhase: "windup" }, do: "block", chance: 60 },
    { if: { distance: { max: 1.75 } }, do: "kick", chance: 45 },
    { if: { distance: { max: 1.45 } }, do: "punch", chance: 60 },
  ],
  otherwise: "approach",
};
const rate = (plan, bouts = 20) => {
  const mine = planAl(plan); // throws and says why if the plan is not valid
  let wins = 0, n = 0;
  for (const [name, r] of Object.entries(ROBOTLAR))
    for (let i = 0; i < bouts; i++, n++) {
      const right = i % 2; // fight from both corners
      const fight = right ? dovus(r.p, mine, name + i) : dovus(mine, r.p, name + i);
      if (fight.winner === right) wins++;
    }
  return wins / n;
};

// Change one number or one body point at a time, keep what wins more
let best = plan, score = rate(best);
console.log("start", score);
for (let i = 0; i < 300; i++) {
  const p = structuredClone(best), r = p.rules[Math.floor(Math.random() * p.rules.length)];
  if (Math.random() < 0.4) {
    const k = Object.keys(p.build).sort(() => Math.random() - 0.5);
    if (p.build[k[0]] < 5 && p.build[k[1]] > 0) { p.build[k[0]]++; p.build[k[1]]--; }
  } else if (Math.random() < 0.5) r.chance = 20 + Math.floor(Math.random() * 81);
  else r.if.distance.max = Math.round((1.2 + Math.random() * 0.7) * 100) / 100;
  const s = rate(p);
  if (s > score) { best = p; score = s; console.log(i, score.toFixed(2)); }
}
console.log(JSON.stringify(best));

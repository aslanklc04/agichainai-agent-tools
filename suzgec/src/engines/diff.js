// Line diff (Myers, O((N+M)D)) producing a compact unified-style hunk list. Used when a resource the agent already
// read has changed: the agent gets only the changed lines with line numbers instead of the whole file again.
export function lineDiff(a, b, { context = 2, maxD = 2000 } = {}) {
  const A = a.split("\n"), B = b.split("\n");
  const N = A.length, M = B.length, max = N + M, off = max;
  const V = new Int32Array(2 * max + 2); const trace = [];
  let D;
  outer: for (D = 0; D <= Math.min(max, maxD); D++) {
    trace.push(V.slice());
    for (let k = -D; k <= D; k += 2) {
      let x = k === -D || (k !== D && V[off + k - 1] < V[off + k + 1]) ? V[off + k + 1] : V[off + k - 1] + 1;
      let y = x - k;
      while (x < N && y < M && A[x] === B[y]) { x++; y++; }
      V[off + k] = x;
      if (x >= N && y >= M) break outer;
    }
  }
  if (D > Math.min(max, maxD)) return null; // too different: caller sends the full content
  // backtrack
  const ops = []; let x = N, y = M;
  for (let d = trace.length - 1; d > 0; d--) {
    const v = trace[d], k = x - y;
    const prevK = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? k + 1 : k - 1;
    const px = v[off + prevK], py = px - prevK;
    while (x > px && y > py) { ops.push({ t: "=", a: x - 1, b: y - 1 }); x--; y--; }
    if (x === px) ops.push({ t: "+", b: y - 1 }); else ops.push({ t: "-", a: x - 1 });
    x = px; y = py;
  }
  while (x > 0 && y > 0) { ops.push({ t: "=", a: x - 1, b: y - 1 }); x--; y--; }
  ops.reverse();
  // hunks with context
  const changed = ops.map((o, i) => (o.t !== "=" ? i : -1)).filter((i) => i >= 0);
  if (!changed.length) return { hunks: [], text: "", changes: 0 };
  const keep = new Set();
  for (const i of changed) for (let j = i - context; j <= i + context; j++) if (j >= 0 && j < ops.length) keep.add(j);
  const lines = []; let last = -2;
  for (let i = 0; i < ops.length; i++) {
    if (!keep.has(i)) continue;
    const o = ops[i];
    if (i !== last + 1) lines.push(`@@ new line ${(o.b ?? (ops.slice(0, i).filter((p) => p.t !== "-").length)) + 1} @@`);
    lines.push(o.t === "=" ? "  " + B[o.b] : o.t === "+" ? "+ " + B[o.b] : "- " + A[o.a]);
    last = i;
  }
  return { text: lines.join("\n"), changes: changed.length };
}

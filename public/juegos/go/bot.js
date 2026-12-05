// The machine for Go (only on this phone). Easy plays sensible-looking moves with plenty of slips;
// medium reads one move ahead (captures, saving stones in atari, not walking into atari, good shape);
// hard also plays out many random games from its best candidates and keeps the one that wins most often.
import * as G from "./engine.js";

function libsAfter(b, n, p, c) {
  const t = Int8Array.from(b); const cap = G.place(t, n, p, c);
  if (cap < 0) return null;
  return { t, cap, g: G.group(t, n, p) };
}
// a quick score for each legal move of colour c
function heur(s, c, rand) {
  const n = s.size, b = G.toArr(s.board), A = G.adj(n), o = 3 - c, out = [];
  const edge = (p) => { const [x, y] = G.xy(p, n); return Math.min(x, y, n - 1 - x, n - 1 - y); };
  const early = s.moves < n * n * 0.18, last = s.last && !s.last.pass ? s.last.p : -1;
  for (let p = 0; p < n * n; p++) {
    if (b[p]) continue;
    if (G.isEye(b, n, p, c)) continue;                       // never fill your own eye
    const r = libsAfter(b, n, p, c); if (!r) continue;
    if (!G.legal(s, p)) continue;
    let h = 0;
    h += r.cap * 10;
    // stones of mine next to p that were in atari and now breathe
    const seen = new Set();
    for (const q of A[p]) if (b[q] === c && !seen.has(q)) {
      const g = G.group(b, n, q); g.stones.forEach((x) => seen.add(x));
      if (g.libs.size === 1 && r.g.libs.size >= 2) h += 8 * g.stones.length;
      if (g.libs.size === 2 && r.g.libs.size >= 3) h += 1.5 * g.stones.length;
    }
    // putting enemy groups in atari
    const seenO = new Set();
    for (const q of A[p]) if (r.t[q] === o && !seenO.has(q)) {
      const g = G.group(r.t, n, q); g.stones.forEach((x) => seenO.add(x));
      if (g.libs.size === 1) h += 3 + 2 * g.stones.length;
      else if (g.libs.size === 2) h += 0.6 * g.stones.length;
    }
    // walking into atari
    if (r.g.libs.size === 1 && !r.cap) h -= r.g.stones.length > 1 ? 12 * r.g.stones.length : 4;
    if (r.g.libs.size === 2 && r.g.stones.length > 3) h -= 1;
    // where the stone sits
    const e = edge(p);
    if (early) h += e === 2 || e === 3 ? 2.5 : e === 0 ? -4 : e === 1 ? -2 : 0.8;
    else h += e === 0 ? -1.5 : 0;
    if (last >= 0) { const [x, y] = G.xy(p, n), [lx, ly] = G.xy(last, n), d = Math.abs(x - lx) + Math.abs(y - ly); if (d <= 2) h += 1; }
    // empty surroundings early on are worth taking
    let emp = 0; for (const q of A[p]) if (!b[q]) emp++;
    if (early) h += emp * 0.3;
    out.push({ p, h: h + rand() * 0.5 });
  }
  return out.sort((x, y) => y.h - x.h);
}
function winRate(s, c, p, rand, k) {
  const n = s.size, b = G.toArr(s.board); G.place(b, n, p, c); const ko = G.place.ko;
  let w = 0;
  for (let i = 0; i < k; i++) {
    const e = G.area(G.playout(b, n, 3 - c, rand, ko), n, []);
    if ((e.black > e.white) === (c === 1)) w++;
  }
  return w / k;
}
// is anything still worth fighting over? true when the board is settled
function settled(s, c, rand) {
  const n = s.size, own = G.ownership(G.toArr(s.board), n, c, rand, n === 9 ? 40 : 20);
  let open = 0; for (let i = 0; i < n * n; i++) if (Math.abs(own[i]) < 0.8) open++;
  return open <= Math.max(1, n * n * 0.02);
}

export function botMove(s, pi, lv, rand = Math.random) {
  if (s.phase !== "playing") return null;
  if (s.stage === "count") return s.ok[pi] ? null : { action: "accept" };
  if (s.stage !== "play" || s.turn !== pi) return null;
  const c = G.colorOf(s, pi), n = s.size;
  const cands = heur(s, c, rand);
  if (!cands.length) return { action: "pass" };
  const oppPassed = s.last && s.last.pass;
  // late in the game, stop when nothing is left to play for (and always answer a pass once the board is settled)
  if (s.moves > n * n * 0.45 && (oppPassed || cands[0].h < 1) && settled(s, c, rand)) return { action: "pass" };
  if (lv === 1) {
    if (rand() < 0.3) return { action: "play", p: cands[Math.floor(rand() * cands.length)].p };
    const top = cands.slice(0, 6); return { action: "play", p: top[Math.floor(rand() * top.length)].p };
  }
  if (lv === 2 || cands.length === 1) return { action: "play", p: cands[0].p };
  // hard: share the random games among the best few candidates, more to the promising ones
  const K = Math.min(cands.length, n === 9 ? 10 : 8), budget = n === 9 ? 800 : n === 13 ? 280 : 110;
  const pool = cands.slice(0, K).map((x) => ({ p: x.p, h: x.h, w: 0, k: 0 }));
  const step = n === 9 ? 10 : 6;
  for (const x of pool) { x.w += winRate(s, c, x.p, rand, step) * step; x.k += step; }
  let used = K * step;
  while (used < budget) {
    let best = null, bv = -1;
    for (const x of pool) { const v = x.w / x.k + Math.sqrt(2 * Math.log(used) / x.k); if (v > bv) { bv = v; best = x; } }
    best.w += winRate(s, c, best.p, rand, step) * step; best.k += step; used += step;
  }
  pool.sort((a, b) => (b.w / b.k + b.h * 0.004) - (a.w / a.k + a.h * 0.004));
  return { action: "play", p: pool[0].p };
}

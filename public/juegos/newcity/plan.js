/* New City: from the tiles on the table to a city plan, and the small map of one tile.
   The rules are Comarca's (same tiles, same scoring); only the drawing changes. Each tile is a square of TU
   city units. Its roads become avenues that run from the middle of a side to the middle of another (straight
   across, or turning around a corner); the river becomes the elevated highway; every tile side is a local street,
   so the city has a grid; cities become business districts (glass towers), fields become residential blocks,
   hermitages become parks, stars (Comarca's shields) a landmark tower. */
import { TILES } from "../comarca/rules.js?v=1795908770";

export const TU = 240;          // city units per tile
export const M = 40;            // margin around the board, in city units

const MID = [[50, 0], [100, 50], [50, 100], [0, 50]];
const rot = ([x, y], r) => { for (let i = 0; i < r; i++) [x, y] = [100 - y, x]; return [x, y]; };
// a point on the tile's edge, t in segments (0..12), clockwise from the top-left corner
function perim(t) {
  t = ((t % 12) + 12) % 12;
  const side = Math.floor(t / 3), u = (t - side * 3) / 3 * 100;
  return side === 0 ? [u, 0] : side === 1 ? [100, u] : side === 2 ? [100 - u, 100] : [0, 100 - u];
}
const quad = (a, c, b, n = 10) => Array.from({ length: n - 1 }, (_, i) => { const t = (i + 1) / n, s = 1 - t; return [s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]; });

// a city's shape on its tile (tile coordinates 0..100, not turned): its runs of edge, joined by curves that bow
// into the tile, deeper when the city holds fewer sides
const SHAPES = {};
export function cityShape(segs) {
  const key = segs.slice().sort((a, b) => a - b).join(",");
  if (SHAPES[key]) return SHAPES[key];
  const on = new Set(segs);
  if (on.size === 12) return (SHAPES[key] = [[0, 0], [100, 0], [100, 100], [0, 100]]);
  // runs: contiguous segments around the cycle, starting just after a gap
  let s0 = 0; while (on.has(s0) || !on.has((s0 + 1) % 12)) s0 = (s0 + 1) % 12;
  const runs = []; let cur = null;
  for (let i = 1; i <= 12; i++) {
    const s = (s0 + i) % 12;
    if (on.has(s)) { if (!cur) runs.push(cur = { a: s0 + i, b: s0 + i }); else cur.b = s0 + i; } else cur = null;
  }
  const pts = [];
  runs.forEach((run, i) => {
    for (let t = run.a; t <= run.b + 1; t++) pts.push(perim(t));
    const next = runs[(i + 1) % runs.length], gapA = run.b + 1, gapB = next.a + (i + 1 === runs.length ? 12 : 0), g = gapB - gapA;
    const gm = perim((gapA + gapB) / 2), k = g >= 9 ? 0.75 : g >= 6 ? 0.95 : 0.5;
    const c = [gm[0] + (50 - gm[0]) * k, gm[1] + (50 - gm[1]) * k];
    pts.push(...quad(perim(gapA), c, perim(gapB)));
  });
  return (SHAPES[key] = pts);
}
const sideOf = (s) => Math.floor(s / 3);
// the line of a road or the river on its tile (not turned): straight across, around a corner, or into the tile
function routes(def) {
  const out = [];
  const ends = def.f.filter((f) => f.t === "road").reduce((n, f) => n + f.s.length, 0);
  for (const [fi, f] of def.f.entries()) {
    if (f.t !== "road" && f.t !== "river") continue;
    const sides = f.s.map(sideOf);
    let pts;
    if (sides.length === 2 && (sides[0] + 2) % 4 === sides[1]) pts = [MID[sides[0]], [50, 50], MID[sides[1]]];
    else if (sides.length === 2) {
      // around the corner the two sides share, a quarter circle
      const [a, b] = sides, cs = [[0, 0], [100, 0], [100, 100], [0, 100]], corner = cs[(a + 1) % 4 === b ? b : a];
      const A = MID[a], B = MID[b], a0 = Math.atan2(A[1] - corner[1], A[0] - corner[0]), a1 = Math.atan2(B[1] - corner[1], B[0] - corner[0]);
      let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      pts = Array.from({ length: 9 }, (_, i) => [corner[0] + Math.cos(a0 + d * i / 8) * 50, corner[1] + Math.sin(a0 + d * i / 8) * 50]);
    } else {
      // one end: to the middle where roads meet, or a short way in (a park gate, a city gate)
      const m = MID[sides[0]], deep = f.t === "road" && ends >= 3 ? 1 : f.t === "river" ? 0.9 : def.f.some((q) => q.t === "cloister") ? 0.5 : 0.6;
      pts = [m, [m[0] + (50 - m[0]) * deep, m[1] + (50 - m[1]) * deep]];
    }
    out.push({ kind: f.t === "river" ? "hwy" : "av", pts, lake: f.t === "river" && sides.length === 1, fi });
  }
  return out;
}
// parks for the hermitages: the part of the tile they take (not turned)
const PARK = { A: [6, 6, 94, 66], B: [6, 6, 94, 94], RM: [66, 6, 94, 38] };

// the whole plan for the tiles on the table
export function tilesToPlan(tiles) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const t of tiles) { x0 = Math.min(x0, t.x); y0 = Math.min(y0, t.y); x1 = Math.max(x1, t.x); y1 = Math.max(y1, t.y); }
  // city coordinates are fixed to the table (tile x at x * TU), so a city that grows keeps every building,
  // car and lamp where it was: the dice of each are seeded by where they stand
  const W = (x1 - x0 + 1) * TU + 2 * M, H = (y1 - y0 + 1) * TU + 2 * M, ox = x0 * TU - M, oy = y0 * TU - M;
  const at = (t, p) => { const q = rot(p, t.r); return [t.x * TU + q[0] * TU / 100, t.y * TU + q[1] * TU / 100]; };
  const roads = [], land = [], cities = [], areas = [], civic = [], hitos = [];
  const has = new Set(tiles.map((t) => t.x + "," + t.y));
  for (const t of tiles) {
    const def = TILES[t.k];
    land.push([at(t, [0, 0]), at(t, [100, 0]), at(t, [100, 100]), at(t, [0, 100])].map((p, i, a) => p));
    for (const r of routes(def)) {
      const pts = r.pts.map((p) => at(t, p));
      if (r.lake) {
        // where the highway ends: it comes down to the street in two ramps
        const e = rot([50, 45], t.r);
        roads.push({ kind: "hwy", pts });
        const turned = (p) => at(t, p);
        roads.push({ kind: "ramp", pts: [[38, 40], [30, 58], [18, 74], [3, 82]].map(turned) });
        roads.push({ kind: "ramp", pts: [[62, 40], [70, 58], [82, 74], [97, 82]].map(turned) });
        continue;
      }
      roads.push({ kind: r.kind, pts });
    }
    for (const f of def.f) if (f.t === "city") {
      const shape = cityShape(f.s).map((p) => at(t, p));
      cities.push(shape);
      if (f.shield) { let cx = 0, cy = 0; for (const p of shape) { cx += p[0]; cy += p[1]; } hitos.push([cx / shape.length, cy / shape.length]); }
    }
    if (PARK[t.k]) {
      const a = at(t, PARK[t.k].slice(0, 2)), b = at(t, PARK[t.k].slice(2));
      areas.push({ kind: "park", r: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] });
    }
    // the stations: one in a corner block of every crossroads, police on the four-way ones, firemen on the others
    if (t.k === "X" || t.k === "W") civic.push({ kind: t.k === "X" || (t.x + t.y) % 2 ? "police" : "fire", p: at(t, [22, 22]) });
  }
  // the local streets: every side of every tile, joined into long straight streets
  const rows = new Map(), cols = new Map();
  const push = (m, k, a) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(a); };
  for (const t of tiles) {
    push(rows, t.y, t.x); push(rows, t.y + 1, t.x);
    push(cols, t.x, t.y); push(cols, t.x + 1, t.y);
  }
  const runs = (set) => { const xs = [...set].sort((a, b) => a - b), out = []; for (const x of xs) { const l = out[out.length - 1]; if (l && l[1] === x) l[1] = x + 1; else out.push([x, x + 1]); } return out; };
  const X = (x) => x * TU, Y = (y) => y * TU;
  for (const [y, set] of rows) for (const [a, b] of runs(set)) roads.push({ kind: "st", pts: [[X(a), Y(y)], [X(b), Y(y)]] });
  for (const [x, set] of cols) for (const [a, b] of runs(set)) roads.push({ kind: "st", pts: [[X(x), Y(a)], [X(x), Y(b)]] });
  const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const useAt = (c) => (cities.some((P) => inPoly(c, P)) ? "biz" : "res");
  const seed = tiles.length ? (tiles[0].x * 31 + tiles[0].y * 17 + 101) : 7;
  return { W, H, ox, oy, roads, land, areas, civic, hito: hitos, useAt, seed, circles: [], squares: [],
    frame: { x0, y0, x1, y1, W, H, ox, oy } };
}

/* ---------- the small map of one tile: in the hand, and on the board until the city is drawn ---------- */
export function tileMap(k, r = 0) {
  const def = TILES[k];
  const T = (p) => rot(p, r);
  const P = (ps) => ps.map((p) => T(p).map((v) => v.toFixed(1)).join(",")).join(" ");
  // the residential ground: small lit blocks
  let s = `<rect width="100" height="100" fill="#151a26"/>`;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) s += `<rect x="${i * 20 + 4}" y="${j * 20 + 4}" width="12" height="12" rx="1.5" fill="#2a2f3e"/><rect x="${i * 20 + 6}" y="${j * 20 + 6}" width="3" height="3" fill="#ffcf8a" opacity="${(i * 7 + j * 3) % 4 ? 0.25 : 0.7}"/>`;
  s += `<rect x="1" y="1" width="98" height="98" fill="none" stroke="#3a4560" stroke-width="2"/>`;
  for (const f of def.f) {
    if (f.t === "city") s += `<polygon points="${P(cityShape(f.s))}" fill="#1e4f7a" stroke="#5fc8ff" stroke-width="1.6" stroke-linejoin="round"/>` + (f.shield ? `<g transform="translate(${T(f.a).join(" ")})"><path d="M-6,-7 h12 v6 q0,7 -6,9 q-6,-2 -6,-9z" fill="#ffd27a" stroke="#3a2a10" stroke-width="1"/></g>` : "");
  }
  if (PARK[k]) { const a = T(PARK[k].slice(0, 2)), b = T(PARK[k].slice(2)); s += `<rect x="${Math.min(a[0], b[0]) + 4}" y="${Math.min(a[1], b[1]) + 4}" width="${Math.abs(b[0] - a[0]) - 8}" height="${Math.abs(b[1] - a[1]) - 8}" rx="6" fill="#1f5a34" stroke="#6fe39a" stroke-width="1.4"/><circle cx="${(a[0] + b[0]) / 2}" cy="${(a[1] + b[1]) / 2}" r="5" fill="#6fe39a"/>`; }
  for (const rt of routes(def)) {
    const d = "M" + rt.pts.map((p) => T(p).map((v) => v.toFixed(1)).join(",")).join(" L");
    s += rt.kind === "hwy" ? `<path d="${d}" stroke="#0b0d12" stroke-width="22" fill="none" stroke-linecap="${rt.lake ? "round" : "butt"}"/><path d="${d}" stroke="#8a8f9c" stroke-width="18" fill="none" stroke-linecap="${rt.lake ? "round" : "butt"}"/><path d="${d}" stroke="#ffd27a" stroke-width="1.4" stroke-dasharray="5 5" fill="none"/>`
      : `<path d="${d}" stroke="#0b0d12" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="#ffcf8a" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`;
  }
  return s;
}

/* ---------- the part of a tile a player holds: its shape, for showing what an agent owns ---------- */
// in tile coordinates (0..100), already turned: { poly } for a district, { line } for an avenue, { rect } for a
// park, { dots } for a residential area (the points of the tile closest to that area's edge)
const DOTS = {};
export function featureShape(k, r, fi) {
  const def = TILES[k], f = def.f[fi], T = (p) => rot(p, r);
  if (f.t === "city") return { poly: cityShape(f.s).map(T) };
  if (f.t === "road") { const rt = routes(def).find((x) => x.fi === fi); return rt ? { line: rt.pts.map(T) } : null; }
  if (f.t === "cloister") { const p = PARK[k] || [20, 20, 80, 80]; const a = T(p.slice(0, 2)), b = T(p.slice(2)); return { rect: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] }; }
  if (f.t !== "field") return null;
  const key = k + ":" + fi;
  if (!DOTS[key]) {
    const cities = def.f.filter((q) => q.t === "city").map((q) => cityShape(q.s));
    const lines = routes(def).map((x) => x.pts);
    const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
    const nearLine = (p) => lines.some((l) => l.some((q, i) => i && segDist(p, l[i - 1], q) < 9));
    const own = new Array(12); def.f.forEach((q, i) => q.s.forEach((sg) => (own[sg] = i)));
    const pts = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
      const p = [6 + i * 11, 6 + j * 11];
      if (cities.some((P) => inPoly(p, P)) || nearLine(p) || (PARK[k] && p[0] > PARK[k][0] && p[0] < PARK[k][2] && p[1] > PARK[k][1] && p[1] < PARK[k][3])) continue;
      // the field it belongs to: the one owning the nearest edge segment that a straight look reaches without crossing a road
      let best = -1, bd = 1e9;
      for (let sg = 0; sg < 12; sg++) {
        const g = def.f[own[sg]]; if (!g || g.t !== "field") continue;
        const e = perim(sg + 0.5), d = Math.hypot(e[0] - p[0], e[1] - p[1]);
        if (d < bd && !crosses(p, e, lines)) { bd = d; best = own[sg]; }
      }
      if (best === fi) pts.push(p);
    }
    DOTS[key] = pts;
  }
  return { dots: DOTS[key].map(T) };
}
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); }
function crosses(p, q, lines) {
  const X = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-9) return false; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den; return t > 0 && t < 1 && u > 0 && u < 1; };
  return lines.some((l) => l.some((b, i) => i && X(p, q, l[i - 1], b)));
}

/* ---------- the zoning map: the game's parts drawn the same way on the city and on the tile in your hand ---------- */
// districts in cyan (their outline only where they meet the rest of the tile, so districts across tiles read as one),
// avenues as a warm line, parks in green. strong: the tile you are placing
// neutral white, never a player's color: what nobody holds is dashed white; what someone holds is drawn in their color
export const ZONE = { city: "#eef2fb", road: "#eef2fb", park: "#eef2fb" };
export function zoneMap(k, r = 0, strong = false) {
  const def = TILES[k], T = (p) => rot(p, r), P = (p) => T(p).map((v) => v.toFixed(1)).join(",");
  const onEdge = (a, b) => (a[0] === b[0] && (a[0] === 0 || a[0] === 100)) || (a[1] === b[1] && (a[1] === 0 || a[1] === 100));
  let s = "";
  for (const f of def.f) if (f.t === "city") {
    const pts = cityShape(f.s);
    s += `<polygon points="${pts.map(P).join(" ")}" fill="${ZONE.city}" fill-opacity="${strong ? 0.22 : 0.05}"/>`;
    let d = "";
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if (!onEdge(a, b)) d += `M${P(a)}L${P(b)}`; }
    s += `<path d="${d}" stroke="${ZONE.city}" stroke-width="${strong ? 2.6 : 1.4}" stroke-opacity="${strong ? 1 : 0.6}" stroke-dasharray="${strong ? "none" : "4 3"}" fill="none" stroke-linecap="round"/>`;
    if (f.shield) s += `<g transform="translate(${T(f.a).join(" ")})"><path d="M0,-7 L2,-2 L7,-2 L3,1.5 L4.5,7 L0,3.8 L-4.5,7 L-3,1.5 L-7,-2 L-2,-2Z" fill="#ffd27a" stroke="#3a2a10" stroke-width=".8"/></g>`;
  }
  if (PARK[k]) { const a = T(PARK[k].slice(0, 2)), b = T(PARK[k].slice(2)); s += `<rect x="${Math.min(a[0], b[0]) + 3}" y="${Math.min(a[1], b[1]) + 3}" width="${Math.abs(b[0] - a[0]) - 6}" height="${Math.abs(b[1] - a[1]) - 6}" rx="6" fill="${ZONE.park}" fill-opacity="${strong ? 0.2 : 0.04}" stroke="${ZONE.park}" stroke-width="${strong ? 2.6 : 1.4}" stroke-opacity="${strong ? 1 : 0.6}" stroke-dasharray="${strong ? "none" : "4 3"}"/>`; const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; s += [[-9, 3], [0, -5], [9, 3]].map(([dx, dy]) => `<circle cx="${c[0] + dx}" cy="${c[1] + dy}" r="${strong ? 6 : 4}" fill="none" stroke="${ZONE.park}" stroke-width="1.4" stroke-opacity="${strong ? 1 : 0.6}"/>`).join(""); }
  for (const rt of routes(def)) {
    if (rt.kind === "hwy") continue;
    const d = "M" + rt.pts.map(P).join(" L");
    s += `<path d="${d}" stroke="${ZONE.road}" stroke-width="${strong ? 3.6 : 1.6}" stroke-opacity="${strong ? 1 : 0.55}" stroke-dasharray="${strong ? "none" : "3 4"}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return s;
}
// a tile that is not drawn yet (in your hand, or just placed): a dark lot with its streets, the highway, and the zoning
export function tileCard(k, r = 0, strong = true) {
  const def = TILES[k], T = (p) => rot(p, r), P = (p) => T(p).map((v) => v.toFixed(1)).join(",");
  let s = `<rect width="100" height="100" fill="#121726"/><g stroke="#2a3142" stroke-width="1">`;
  for (let i = 1; i < 4; i++) s += `<line x1="${i * 25}" y1="0" x2="${i * 25}" y2="100"/><line x1="0" y1="${i * 25}" x2="100" y2="${i * 25}"/>`;
  s += `</g><rect x="1.5" y="1.5" width="97" height="97" fill="none" stroke="#3a4560" stroke-width="3"/>`;
  for (const rt of routes(def)) if (rt.kind === "hwy") {
    const d = "M" + rt.pts.map(P).join(" L"), cap = rt.lake ? "round" : "butt";
    s += `<path d="${d}" stroke="#05070d" stroke-width="30" fill="none" stroke-linecap="${cap}"/><path d="${d}" stroke="#4a4e5a" stroke-width="26" fill="none" stroke-linecap="${cap}"/><path d="${d}" stroke="#e8e8ee" stroke-width="1" stroke-dasharray="4 4" fill="none" opacity=".6"/>`;
  }
  return s + zoneMap(k, r, strong);
}

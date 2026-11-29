/* New City: the street network drawn for the whole city at once, not tile by tile.
   A city plan is a list of roads (polylines with a kind). The renderer joins them into one surface with
   rounded kerbs, finds every crossing, keeps lane paint out of crossings, puts zebra crossings and stop lines
   on every arm, traffic lights where main roads meet, and turns the small left-over triangles into plazas.
   kinds: hwy (elevated urban highway), blvd (boulevard with a planted median), av (avenue), diag (diagonal
   avenue), st (local street), old (old-town lane), ramp (highway ramp), ring (roundabout) */
import { DEFS, car, parked, cityBlock, downtownBlock, splitBlock, drawBuildings, stadium, park, civicBlock } from "./art.js?v=1795910396";

const HALF = { hwy: 33, blvd: 26, av: 21, diag: 17, st: 11, old: 4.5, ramp: 7, ring: 15 };
const WALK = { hwy: 0, blvd: 8, av: 8, diag: 7, st: 7, old: 1.5, ramp: 3, ring: 7 };
const MAIN = new Set(["blvd", "av", "diag", "ring"]);
const f = (n) => Math.round(n * 10) / 10;
const pt = (p) => `${f(p[0])},${f(p[1])}`;
const poly = (ps) => ps.map(pt).join(" ");
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- Clipper helpers ---------- */
const CL = () => globalThis.ClipperLib, SC = 100;
const toP = (ps) => ps.map(([x, y]) => ({ X: Math.round(x * SC), Y: Math.round(y * SC) }));
const fromP = (p) => p.map((q) => [q.X / SC, q.Y / SC]);
function bool(type, subj, clips) {
  const L = CL(), c = new L.Clipper(), out = new L.Paths();
  c.AddPaths(subj.map(toP), L.PolyType.ptSubject, true);
  if (clips.length) c.AddPaths(clips.map(toP), L.PolyType.ptClip, true);
  c.Execute({ diff: L.ClipType.ctDifference, and: L.ClipType.ctIntersection, or: L.ClipType.ctUnion }[type], out, L.PolyFillType.pftNonZero, L.PolyFillType.pftNonZero);
  return out.map(fromP);
}
// open lines cut by polygons: keep what is inside ("and") or outside ("diff")
function cutLines(type, lines, polys) {
  if (type === "diff") return cutLines("and", lines, bool("diff", [[[-1e5, -1e5], [1e5, -1e5], [1e5, 1e5], [-1e5, 1e5]]], polys));
  const L = CL(), c = new L.Clipper();
  for (const l of lines) c.AddPath(toP(l), L.PolyType.ptSubject, false);
  c.AddPaths(polys.map(toP), L.PolyType.ptClip, true);
  const tree = new L.PolyTree();
  c.Execute(type === "and" ? L.ClipType.ctIntersection : L.ClipType.ctDifference, tree, L.PolyFillType.pftNonZero, L.PolyFillType.pftNonZero);
  return L.Clipper.OpenPathsFromPolyTree(tree).map(fromP);
}
function grow(polys, d, open, round = true) {
  const L = CL(), co = new L.ClipperOffset(2, 0.25 * SC), out = new L.Paths();
  for (const p of polys) co.AddPath(toP(p), round ? L.JoinType.jtRound : L.JoinType.jtMiter, open ? L.EndType.etOpenButt : L.EndType.etClosedPolygon);
  co.Execute(out, d * SC);
  return out.map(fromP);
}
function area(ps) { let a = 0; for (let i = 0; i < ps.length; i++) { const p = ps[i], q = ps[(i + 1) % ps.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function centroid(ps) { let x = 0, y = 0; for (const p of ps) { x += p[0]; y += p[1]; } return [x / ps.length, y / ps.length]; }
const circlePts = (c, r, n = 40) => Array.from({ length: n + 1 }, (_, i) => [c[0] + Math.cos(i / n * Math.PI * 2) * r, c[1] + Math.sin(i / n * Math.PI * 2) * r]);
const pathOf = (ps) => "M" + ps.map(pt).join(" L");
function lengthOf(ps) { let l = 0; for (let i = 1; i < ps.length; i++) l += Math.hypot(ps[i][0] - ps[i - 1][0], ps[i][1] - ps[i - 1][1]); return l; }
function along(ps, d) {
  for (let i = 1; i < ps.length; i++) {
    const a = ps[i - 1], b = ps[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || i === ps.length - 1) { const t = Math.min(1, Math.max(0, d / (l || 1))); return { p: lerp(a, b, t), dx: (b[0] - a[0]) / (l || 1), dy: (b[1] - a[1]) / (l || 1) }; }
    d -= l;
  }
  return { p: ps[ps.length - 1], dx: 1, dy: 0 };
}
// a line drawn parallel to a polyline, at a distance to its left (negative: to its right)
function parallel(ps, d) {
  return ps.map((p, i) => {
    const a = ps[Math.max(0, i - 1)], b = ps[Math.min(ps.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [p[0] - dy / l * d, p[1] + dx / l * d];
  });
}
function segNear(a, b, p, r) {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t) < r;
}
function segX(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= -0.001 && t <= 1.001 && u >= -0.001 && u <= 1.001 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
}

// places along a road fixed to the city, not to where the road starts: a road made longer keeps its lamps and
// cars where they were; each place has its own dice, seeded by where it is
function slots(ps, step, first = 0) {
  const a = ps[0], b = ps[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l;
  const proj = a[0] * dx + a[1] * dy, d0 = ((((first - proj) % step) + step) % step);
  const out = [], len = lengthOf(ps);
  for (let s = d0; s < len; s += step) { const q = along(ps, s); out.push({ s, a: q, R: rng(Math.round(q.p[0] * 3.1) * 7919 + Math.round(q.p[1] * 2.3) * 104729 + step) }); }
  return out;
}
/* ---------- drawing the city's network ---------- */
export function renderNetwork(svg, plan) {
  const { W, H } = plan, pad = 16, X0 = plan.ox || 0, Y0 = plan.oy || 0;
  svg.setAttribute("viewBox", `${X0 - pad} ${Y0 - pad} ${W + 2 * pad} ${H + 2 * pad}`);
  const R = rng(plan.seed || 7);
  const L = {}; const add = (k, s) => (L[k] = L[k] || []).push(s);
  const roads = plan.roads.filter((r) => r.pts.length > 1 && lengthOf(r.pts) > 4);
  const ground = roads.filter((r) => r.kind !== "hwy");

  // the road surface: every road widened, joined into one, kerbs rounded at the inside corners
  const asph = bool("or", ground.flatMap((r) => grow([r.pts], HALF[r.kind], true)), []);
  const rounded = grow(grow(asph, 5, false), -5, false);
  // sidewalks around it, each road with its own width
  const walks = bool("or", ground.flatMap((r) => grow([r.pts], HALF[r.kind] + WALK[r.kind], true)), []);
  const walksR = grow(grow(walks, 4, false), -4, false);
  const landU = plan.land ? bool("or", plan.land, []) : null;
  add("ground", landU ? `<path d="${landU.map((p) => "M" + p.map(pt).join("L") + "Z").join("")}" fill="#1b1d23"/>` : `<rect x="0" y="0" width="${W}" height="${H}" fill="#1b1d23"/>`);
  // the blocks: what is left; the small and narrow ones become paved plazas, with a few trees
  const hwyBand = roads.filter((r) => r.kind === "hwy").flatMap((r) => grow([r.pts], 36, true));
  const sqHoles = (plan.squares || []).map((q) => circlePts(q.p, (q.rx || q.r) + 3, 28).map(([x, y]) => [x, q.p[1] + (y - q.p[1]) * ((q.ry || q.r) + 3) / ((q.rx || q.r) + 3)]));
  const blocks = bool("diff", landU || [[[0, 0], [W, 0], [W, H], [0, H]]], walksR.concat(hwyBand, sqHoles)).filter((b) => Math.abs(area(b)) > 120);
  const plazas = [];
  // what gets built on each block follows the streets: glass towers where main roads meet in the business
  // districts, heights falling away from them, warehouses along the highway, the old town low and tiled
  const blds = [];
  const g = (k, s2) => add(k === "court" ? "block" : k, s2);
  const inside = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; } return c; };
  const hwyLines = roads.filter((r) => r.kind === "hwy").map((r) => r.pts);
  const distTo = (p, ps) => { let m = 1e9; for (let i = 1; i < ps.length; i++) { const a = ps[i - 1], b2 = ps[i], dx = b2[0] - a[0], dy = b2[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)); } return m; };
  // each star of a district goes to the district's block nearest to it
  const starOf = new Map();
  if (plan.useAt) for (const st of Array.isArray(plan.hito && plan.hito[0]) ? plan.hito : []) {
    let best = null, bd = 1e9;
    for (const b of blocks) { const c = centroid(b), d = Math.hypot(c[0] - st[0], c[1] - st[1]); if (d < bd && Math.abs(area(b)) > 2600 && plan.useAt(c) === "biz") { bd = d; best = b; } }
    if (best && bd < 200) starOf.set(best, st);
  }
  for (const b of blocks) {
    const A = Math.abs(area(b)), P = b.reduce((s, p, i) => s + Math.hypot(b[(i + 1) % b.length][0] - p[0], b[(i + 1) % b.length][1] - p[1]), 0);
    const thin = A / P < 9;
    const old = plan.oldTown && inside(centroid(b), plan.oldTown);
    if (old ? A < 260 : A < 2600 || thin) { plazas.push(b); add("block", `<polygon points="${poly(b)}" fill="url(#stone)"/>`); continue; }
    const c = centroid(b), Rb = rng(Math.round(c[0] * 7 + c[1] * 13));
    // the special places of the plan take their blocks: the stadium and the parks span several blocks (their
    // inner streets were left out of the plan), the stations and the landmark tower take one
    const xs = b.map((q) => q[0]), ys = b.map((q) => q[1]);
    const bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const hit = (p) => p[0] > bb[0] && p[0] < bb[2] && p[1] > bb[1] && p[1] < bb[3] && inside(p, b);
    // blocks inside a stadium or a park belong to it; it is drawn on its own below
    if ((plan.circles || []).some((q) => Math.hypot(c[0] - q.p[0], c[1] - q.p[1]) < q.r)) continue;
    if ((plan.areas || []).some((a) => c[0] > a.r[0] && c[0] < a.r[2] && c[1] > a.r[1] && c[1] < a.r[3])) continue;
    const cv = (plan.civic || []).find((v) => hit(v.p));
    if (cv) { civicBlock(blds, g, add, 0, 0, bb[0] + 1, bb[1] + 1, bb[2] - 1, bb[3] - 1, cv.kind, Rb); continue; }
    const hitos = Array.isArray(plan.hito && plan.hito[0]) ? plan.hito : plan.hito ? [plan.hito] : [];
    // a landmark: a small square with cool lamps and a tall tower with a spire, lit in cyan
    const landmark = (p) => {
      const xs2 = p.map((q) => q[0]), ys2 = p.map((q) => q[1]), m = centroid(p), sz = Math.min(Math.max(...xs2) - Math.min(...xs2), Math.max(...ys2) - Math.min(...ys2));
      add("block", `<polygon points="${poly(p)}" fill="url(#plaza)"/>`);
      for (let k = 0; k < 8; k++) { const an = k / 8 * Math.PI * 2; add("glowLow", `<circle cx="${f(m[0] + Math.cos(an) * sz * 0.4)}" cy="${f(m[1] + Math.sin(an) * sz * 0.4)}" r="12" fill="url(#lampcool)"/>`); }
      const tw = Math.min(40, sz * 0.5);
      blds.push({ pts: [[m[0] - tw / 2, m[1] - tw / 2], [m[0] + tw / 2, m[1] - tw / 2], [m[0] + tw / 2, m[1] + tw / 2], [m[0] - tw / 2, m[1] + tw / 2]], h: 320, down: true, tower: true, lc: "#ffd27a", spireH: 90, s: 7 });
      // the crown lit in gold, seen from anywhere in the city
      const top = [m[0] - 0.18 * 330, m[1] - 0.52 * 330];
      add("glow", `<circle cx="${f(top[0])}" cy="${f(top[1])}" r="46" fill="#ffd27a" opacity=".22"/><circle cx="${f(top[0])}" cy="${f(top[1])}" r="18" fill="#fff1c4" opacity=".35"/>`);
      add("glowLow", `<circle cx="${f(m[0])}" cy="${f(m[1])}" r="${f(sz * 0.55)}" fill="#ffd27a" opacity=".14"/>`);
    };
    if (!plan.useAt && hitos.some(hit)) { landmark(b); continue; }
    const node = Math.min(...(plan.business || []).map((n) => Math.hypot(n.p[0] - c[0], n.p[1] - c[1]) / n.r));
    const nearHwy = Math.min(...hwyLines.map((l) => distTo(c, l)));
    const use = plan.useAt ? plan.useAt(c) : null;
    if (use === "biz") { if (nearHwy < 60) for (const part of splitBlock(b, Rb, g)) cityBlock(blds, g, add, 0, 0, part, Rb, false, 1.7); else {
      // a district with a star keeps one of its blocks for its landmark tower: the one nearest the star
      const parts = splitBlock(b, Rb, g, plan.useAt ? 11000 : 5200), star = starOf.get(b);
      let li = -1;
      if (star) { let best = 1e9; parts.forEach((p, i) => { const q = centroid(p), d = Math.hypot(q[0] - star[0], q[1] - star[1]); if (d < best) { best = d; li = i; } }); }
      parts.forEach((part, i) => { if (i === li) landmark(part); else if (Rb() < 0.72) downtownBlock(blds, g, add, 0, 0, part, Rb); else cityBlock(blds, g, add, 0, 0, part, Rb, false, 2.2); });
    } }
    else if (use === "res") { if (nearHwy < 70) for (const part of splitBlock(b, Rb, g)) cityBlock(blds, g, add, 0, 0, part, Rb, false, 1, true); else for (const part of splitBlock(b, Rb, g)) cityBlock(blds, g, add, 0, 0, part, Rb, false, 0.8 + Rb() * 0.5); }
    else if (old) for (const part of splitBlock(b, Rb, g)) cityBlock(blds, g, add, 0, 0, part, Rb, true);
    else if (node < 1 && Rb() < 1.15 - node) downtownBlock(blds, g, add, 0, 0, b, Rb);
    else if (nearHwy < 110) for (const part of splitBlock(b, Rb, g)) cityBlock(blds, g, add, 0, 0, part, Rb, false, 1, true);
    else for (const part of splitBlock(b, Rb, g)) cityBlock(blds, g, add, 0, 0, part, Rb, false, node < 2 ? 1.6 - node * 0.3 : 0.85);
  }
  for (const p of plazas) {
    const c = centroid(p), A = Math.abs(area(p)), R = rng(Math.round(c[0]) * 31 + Math.round(c[1]) * 17);
    if (A > 500) {
      const n = Math.min(6, Math.floor(A / 400));
      for (let k = 0; k < n; k++) {
        const q = lerp(c, p[Math.floor(R() * p.length)], 0.25 + R() * 0.4);
        add("trees", `<ellipse cx="${f(q[0] + 2)}" cy="${f(q[1] + 3)}" rx="5" ry="4" fill="#000" opacity=".4"/><circle cx="${f(q[0] - 1)}" cy="${f(q[1] - 5)}" r="5" fill="url(#tree)"/>`);
      }
      add("glowLow", `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(Math.min(40, Math.sqrt(A) * 0.6))}" fill="url(#sodium)"/>`);
    }
  }
  // one path each, so the holes (a roundabout's island) stay open
  const asPath = (ps) => ps.map((p) => "M" + p.map(pt).join("L") + "Z").join("");
  add("walk", `<path d="${asPath(walksR)}" fill="url(#side)" fill-rule="nonzero"/>`);
  add("road", `<path d="${asPath(rounded)}" fill="url(#asph)" fill-rule="nonzero"/>`);
  // old-town lanes are paved in stone
  for (const r of ground.filter((r) => r.kind === "old")) add("road", `<path d="${pathOf(r.pts)}" stroke="#15130f" stroke-width="${2 * (HALF.old + WALK.old) + 1}" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="${pathOf(r.pts)}" stroke="#1d1a16" stroke-width="${2 * HALF.old}" fill="none" stroke-dasharray="1.2 1.8" stroke-linejoin="round"/>`);

  // every crossing between two roads: where they meet, how big the crossing is, which kinds meet there
  const xs = [];
  for (let i = 0; i < ground.length; i++) for (let j = i + 1; j < ground.length; j++) {
    const a = ground[i], b = ground[j];
    for (let s = 1; s < a.pts.length; s++) for (let t = 1; t < b.pts.length; t++) {
      const p = segX(a.pts[s - 1], a.pts[s], b.pts[t - 1], b.pts[t]);
      if (!p) continue;
      if (xs.some((x) => Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) < 6)) { const x = xs.find((x) => Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) < 6); x.roads.add(a); x.roads.add(b); continue; }
      xs.push({ p, roads: new Set([a, b]) });
    }
  }
  for (const x of xs) x.r = Math.max(...[...x.roads].map((r) => HALF[r.kind])) + 4;
  const zones = xs.map((x) => circlePts(x.p, x.r + 2, 16));

  // lane paint, kept out of the crossings
  for (const r of ground) {
    const k = r.kind;
    if (k === "old" || k === "ramp") continue;
    const xsr = r.pts.map((p) => p[0]), ysr = r.pts.map((p) => p[1]), bx = [Math.min(...xsr) - 40, Math.min(...ysr) - 40, Math.max(...xsr) + 40, Math.max(...ysr) + 40];
    const near = zones.filter((z, i) => xs[i].p[0] > bx[0] && xs[i].p[0] < bx[2] && xs[i].p[1] > bx[1] && xs[i].p[1] < bx[3]);
    const paint = (lines, attrs) => { for (const l of near.length ? cutLines("diff", lines, near) : lines) add("paint", `<path d="${pathOf(l)}" fill="none" ${attrs}/>`); };
    if (k === "av" || k === "blvd") {
      const med = k === "blvd" ? 5 : 2;
      paint([r.pts], `stroke="${k === "blvd" ? "#22382a" : "#3b3e48"}" stroke-width="${2 * med}"`);
      if (k === "av" && plan.useAt) paint([parallel(r.pts, 1.1), parallel(r.pts, -1.1)], `stroke="#ffc24a" stroke-width="1" opacity=".85"`);
      for (const o of [10.5, -10.5].map((v) => v + Math.sign(v) * (k === "blvd" ? 3 : 0))) paint([parallel(r.pts, o)], `stroke="#e8e8ee" stroke-width="1" stroke-dasharray="7 9" opacity=".5"`);
      if (k === "blvd") for (let d = 12; d < lengthOf(r.pts); d += 22) {
        const a = along(r.pts, d);
        if (xs.some((x) => Math.hypot(x.p[0] - a.p[0], x.p[1] - a.p[1]) < x.r + 6)) continue;
        add("trees", `<circle cx="${f(a.p[0] - 1)}" cy="${f(a.p[1] - 4)}" r="3.6" fill="url(#tree)"/>`);
      }
    } else if (k === "diag") {
      paint([parallel(r.pts, 0.9), parallel(r.pts, -0.9)], `stroke="#d9a93a" stroke-width=".8" opacity=".75"`);
      for (const o of [9, -9]) paint([parallel(r.pts, o)], `stroke="#e8e8ee" stroke-width="1" stroke-dasharray="7 9" opacity=".45"`);
    } else if (k === "st") {
      paint([r.pts], `stroke="#e0b24a" stroke-width="${plan.useAt ? 1.4 : 1}" stroke-dasharray="6 8" opacity="${plan.useAt ? 0.75 : 0.5}"`);
    } else if (k === "ring") {
      paint([r.pts], `stroke="#e8e8ee" stroke-width="1" stroke-dasharray="6 8" opacity=".45"`);
    }
  }

  // each arm of each crossing: zebra crossing and stop line; lights where main roads meet; stop signs where a
  // local street comes into a main road
  for (const x of xs) {
    const rs = [...x.roads];
    const mains = rs.filter((r) => MAIN.has(r.kind) && r.kind !== "ring").length;
    const atRing = rs.some((r) => r.kind === "ring");
    for (const r of rs) {
      if (r.kind === "old" || r.kind === "ramp" || r.kind === "ring") continue;
      // find the arms of this road at the crossing: points just outside the crossing, both ways
      let best = 0, at = 0;
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i];
        const t = Math.max(0, Math.min(1, ((x.p[0] - a[0]) * (b[0] - a[0]) + (x.p[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1)));
        const q = lerp(a, b, t), dd = Math.hypot(q[0] - x.p[0], q[1] - x.p[1]);
        if (i === 1 || dd < best) { best = dd; at = lengthOf(r.pts.slice(0, i)) + Math.hypot(q[0] - a[0], q[1] - a[1]); }
      }
      const total = lengthOf(r.pts), w = HALF[r.kind];
      for (const dir of [-1, 1]) {
        const d = at + dir * (x.r + 6);
        if (d < 2 || d > total - 2) continue;
        const a = along(r.pts, d), ang = Math.atan2(a.dy, a.dx) * 180 / Math.PI;
        if (mains || r.kind !== "st") {
          let z = "";
          for (let k = -w + 2.5; k <= w - 2.5; k += 4.5) z += `<rect x="-4" y="${f(k - 1.1)}" width="8" height="2.2" fill="#e9e9ee"/>`;
          add("paint", `<g transform="translate(${f(a.p[0])},${f(a.p[1])}) rotate(${f(ang)})" opacity=".34" filter="url(#worn)">${z}</g>`);
        }
        // the stop line on the right half of the incoming lane
        const s = along(r.pts, at + dir * (x.r + 12));
        add("paint", `<g transform="translate(${f(s.p[0])},${f(s.p[1])}) rotate(${f(ang)})"><rect x="-1" y="${dir > 0 ? -w + 1 : 1}" width="2" height="${f(w - 2)}" fill="#e9e9ee" opacity=".45"/></g>`);
        if (atRing) {
          // a give-way line of white triangles across the lanes coming into the roundabout
          let tri = "";
          for (let k = -w + 2; k <= w - 2; k += 3.6) tri += `<polygon points="-1.6,${f(k - 1.4)} -1.6,${f(k + 1.4)} 1.6,${f(k)}" fill="#e9e9ee"/>`;
          const e = along(r.pts, at + dir * (x.r + 3));
          add("paint", `<g transform="translate(${f(e.p[0])},${f(e.p[1])}) rotate(${f(ang + (dir > 0 ? 180 : 0))})" opacity=".55">${tri}</g>`);
          // a splitter island on the approach, between the lanes in and out
          const s1 = along(r.pts, at + dir * (x.r + 8)), s2 = along(r.pts, at + dir * (x.r + 34));
          const nx = -s1.dy, ny = s1.dx, half = Math.min(4, w * 0.25);
          add("road", `<polygon points="${pt([s1.p[0] + nx * half, s1.p[1] + ny * half])} ${pt([s2.p[0], s2.p[1]])} ${pt([s1.p[0] - nx * half, s1.p[1] - ny * half])}" fill="url(#side)" stroke="#9a9ea8" stroke-width=".6"/>`);
        } else if (mains >= 2 && MAIN.has(r.kind)) {
          const nx = -a.dy, ny = a.dx, side = dir > 0 ? -1 : 1, lx = a.p[0] + nx * side * (w + 3), ly = a.p[1] + ny * side * (w + 3);
          const cls = Math.abs(a.dx) > Math.abs(a.dy) ? "" : "2";
          add("props", `<rect x="${f(lx - 1.6)}" y="${f(ly - 3.2)}" width="3.2" height="6.4" rx=".9" fill="#0d0e12"/>`);
          add("cores", `<circle cx="${f(lx)}" cy="${f(ly - 1.6)}" r="1" class="tl-r${cls}"/><circle cx="${f(lx)}" cy="${f(ly + 1.6)}" r="1" class="tl-g${cls}"/>`);
          add("glowLow", `<circle cx="${f(lx)}" cy="${f(ly)}" r="7" class="tlg-r${cls}"/><circle cx="${f(lx)}" cy="${f(ly + 2)}" r="7" class="tlg-g${cls}"/>`);
        } else if (r.kind === "st" && mains >= 1) {
          const nx = -a.dy, ny = a.dx, side = dir > 0 ? -1 : 1, lx = a.p[0] + nx * side * (w + 4), ly = a.p[1] + ny * side * (w + 4);
          add("props", `<g transform="translate(${f(lx)},${f(ly)})"><polygon points="-1.3,-3.1 1.3,-3.1 3.1,-1.3 3.1,1.3 1.3,3.1 -1.3,3.1 -3.1,1.3 -3.1,-1.3" fill="#8e2226" stroke="#bbb" stroke-width=".4"/></g>`);
        }
      }
    }
  }

  // light: continuous glow along every street (sodium on small streets, white on main roads), lamps on the kerb
  for (const r of ground) {
    const main = MAIN.has(r.kind), d = pathOf(r.pts);
    add("glowLow", `<path d="${d}" stroke="${main ? "#ffe2b8" : r.kind === "old" ? "#ffae55" : "#ff9a3c"}" stroke-width="${main ? (plan.useAt ? 44 : 24) : r.kind === "old" ? 8 : 12}" fill="none" opacity="${main ? (plan.useAt ? 0.32 : 0.11) : r.kind === "old" ? 0.1 : plan.useAt ? 0.1 : 0.09}" stroke-linejoin="round"/>`);
    if (r.kind === "old") add("lines", `<path d="${d}" stroke="#ffbe5c" stroke-width="1.6" fill="none" opacity=".75" stroke-linejoin="round" stroke-linecap="round"/>`);
    const len = lengthOf(r.pts), step = main ? 70 : r.kind === "old" ? 1e9 : 90;
    for (const { a, R: Rs } of step < 1e8 ? slots(r.pts, step, step / 2) : []) {
      const side = Rs() < 0.5 ? 1 : -1, w = HALF[r.kind] + 2;
      const x = a.p[0] - a.dy * side * w, y = a.p[1] + a.dx * side * w;
      add("glowLow", `<circle cx="${f(x)}" cy="${f(y)}" r="${main ? 18 : 12}" fill="url(#${main ? "led" : "sodium"})"/>`);
      add("props", `<circle cx="${f(x)}" cy="${f(y)}" r=".8" fill="${main ? "#eaf4ff" : "#ffcf80"}"/>`);
    }
    // traffic: moving cars on main roads, parked cars on small streets
    if (main) for (const { a, s, R } of slots(r.pts, 42)) {
      if (s < 20 || s > len - 20 || R() < 0.45) continue;
      const lane = (R() < 0.5 ? 6.5 : 15) * (R() < 0.5 ? -1 : 1);
      if (xs.some((x) => Math.hypot(x.p[0] - a.p[0], x.p[1] - a.p[1]) < x.r + 4)) continue;
      const ang = Math.atan2(a.dy, a.dx) * 180 / Math.PI + (lane < 0 ? 180 : 0);
      add("cars", car(a.p[0] - a.dy * lane, a.p[1] + a.dx * lane, f(ang), R, R() < 0.1 ? "bus" : R() < 0.2 ? "taxi" : "car"));
    } else if (r.kind === "st") for (const { a, s, R } of slots(r.pts, 20)) {
      if (s < 10 || s > len - 10 || R() < 0.4) continue;
      const side = R() < 0.5 ? -1 : 1;
      if (xs.some((x) => Math.hypot(x.p[0] - a.p[0], x.p[1] - a.p[1]) < x.r + 8)) continue;
      add("cars", parked(a.p[0] - a.dy * side * 4.6, a.p[1] + a.dx * side * 4.6, f(Math.atan2(a.dy, a.dx) * 180 / Math.PI), R));
    }
  }

  // roundabouts: the island in the middle, with a monument
  for (const c of plan.circles || []) {
    const [cx, cy] = c.p, ri = c.r - HALF.ring - 1;
    add("paint", `<circle cx="${cx}" cy="${cy}" r="${c.r + 6.5}" fill="none" stroke="#e8e8ee" stroke-width=".8" opacity=".35"/><circle cx="${cx}" cy="${cy}" r="${c.r - 6.5}" fill="none" stroke="#e8e8ee" stroke-width=".8" opacity=".35"/>`);
    let isl = `<circle cx="${cx}" cy="${cy}" r="${ri}" fill="#8f9098"/><circle cx="${cx}" cy="${cy}" r="${ri - 1.5}" fill="url(#grass)"/>`;
    isl += `<circle cx="${cx}" cy="${cy}" r="${ri - 9}" fill="url(#stone)" stroke="#6f6a62" stroke-width="1"/>`;
    // four paths across the lawn to the plaza
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; isl += `<line x1="${f(cx + Math.cos(a) * (ri - 9))}" y1="${f(cy + Math.sin(a) * (ri - 9))}" x2="${f(cx + Math.cos(a) * (ri - 1))}" y2="${f(cy + Math.sin(a) * (ri - 1))}" stroke="#7a7570" stroke-width="4"/>`; }
    isl += `<circle cx="${cx}" cy="${cy}" r="11" fill="#7b7f88"/><circle cx="${cx}" cy="${cy}" r="9" fill="#1d6f98"/><circle cx="${cx}" cy="${cy}" r="3" fill="#c9f3ff" class="spray"/>`;
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.2, bx = cx + Math.cos(a) * (ri - 14), by = cy + Math.sin(a) * (ri - 14); isl += `<rect x="${f(bx - 3)}" y="${f(by - 0.8)}" width="6" height="1.6" fill="#7a5a3a" transform="rotate(${f(a * 180 / Math.PI + 90)} ${f(bx)} ${f(by)})"/>`; }
    add("block", isl);
    let tr = "";
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, tx = cx + Math.cos(a) * (ri - 5), ty = cy + Math.sin(a) * (ri - 5); if (k % 5 === 1) continue; tr += `<ellipse cx="${f(tx + 2)}" cy="${f(ty + 2.5)}" rx="4" ry="3" fill="#000" opacity=".4"/><circle cx="${f(tx - 1)}" cy="${f(ty - 4)}" r="4" fill="url(#tree)"/>`; }
    add("trees", tr);
    add("glowLow", `<circle cx="${cx}" cy="${cy}" r="18" fill="url(#cyanglow)"/>`);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; add("glowLow", `<circle cx="${f(cx + Math.cos(a) * (ri - 9))}" cy="${f(cy + Math.sin(a) * (ri - 9))}" r="10" fill="url(#sodium)"/>`); }
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; add("glowLow", `<circle cx="${f(cx + Math.cos(a) * (c.r + HALF.ring + 4))}" cy="${f(cy + Math.sin(a) * (c.r + HALF.ring + 4))}" r="16" fill="url(#led)"/>`); }
  }
  // old-town squares: fountain and warm light
  for (const q of plan.squares || []) {
    const [x, y] = q.p, rx = q.rx || q.r, ry = q.ry || q.r;
    add("road", `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#stone)"/><ellipse cx="${x}" cy="${y}" rx="${rx - 5}" ry="${ry - 5}" fill="none" stroke="#6f6a62" stroke-width=".8" stroke-dasharray="2 3"/>`);
    if (q.obelisk) add("trees", `<line x1="${x}" y1="${y}" x2="${f(x - 26 * 0.18)}" y2="${f(y - 26 * 0.52)}" stroke="#e2d6c2" stroke-width="2.6"/><circle cx="${f(x - 26 * 0.18)}" cy="${f(y - 26 * 0.52)}" r="1.2" fill="#f2e2c2"/>`);
    else add("road", `<circle cx="${x}" cy="${y}" r="8" fill="#7b7f88"/><circle cx="${x}" cy="${y}" r="6.5" fill="#1d6f98"/><circle cx="${x}" cy="${y}" r="2.4" fill="#c9f3ff" class="spray"/>`);
    add("glowLow", `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#ffc070" opacity=".12"/>`);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; add("props", `<circle cx="${f(x + Math.cos(a) * (rx - 3))}" cy="${f(y + Math.sin(a) * (ry - 3))}" r=".9" fill="#ffd28a"/>`); }
  }

  // the highway on its viaduct, with ramps drawn coming down
  for (const r of roads.filter((r) => r.kind === "hwy")) {
    const d = pathOf(r.pts), EX = -2.5, EY = -7.3, HD = 33;
    add("shade", `<path d="${d}" stroke="#111216" stroke-width="72" fill="none" stroke-linejoin="round"/><path d="${d}" transform="translate(5,8)" stroke="#000" stroke-width="${2 * HD}" fill="none" opacity=".45" stroke-linejoin="round"/>`);
    let deck = "";
    for (let k = 1; k <= 4; k++) deck += `<path d="${d}" transform="translate(${f(EX * k / 5)},${f(EY * k / 5)})" stroke="#2a2c33" stroke-width="${2 * HD}" fill="none" stroke-linejoin="round"/>`;
    deck += `<g transform="translate(${EX},${EY})" stroke-linejoin="round" fill="none"><path d="${d}" stroke="#7a7d86" stroke-width="${2 * HD}"/><path d="${d}" stroke="#17191f" stroke-width="${2 * HD - 4}"/>
      <path d="${d}" stroke="#d8dae0" stroke-width="43" stroke-dasharray="8 10" opacity=".5"/><path d="${d}" stroke="#17191f" stroke-width="41"/>
      <path d="${d}" stroke="#d8dae0" stroke-width="23" stroke-dasharray="8 10" opacity=".5"/><path d="${d}" stroke="#17191f" stroke-width="21"/><path d="${d}" stroke="#8a8d96" stroke-width="3"/></g>`;
    add("hwy", deck);
    const len = lengthOf(r.pts);
    for (let s = 60; s < len; s += 120) { const a = along(r.pts, s); add("glow", `<circle cx="${f(a.p[0] + EX)}" cy="${f(a.p[1] + EY)}" r="26" fill="url(#led)"/>`); }
    for (const { a, R } of slots(r.pts, 24)) {
      if (R() < 0.3) continue;
      const lane = [6, 16, 27][Math.floor(R() * 3)] * (R() < 0.5 ? -1 : 1);
      add("hwy", car(a.p[0] + EX - a.dy * lane, a.p[1] + EY + a.dx * lane, f(Math.atan2(a.dy, a.dx) * 180 / Math.PI + (lane < 0 ? 180 : 0)), R, R() < 0.2 ? "truck" : "car"));
    }
  }

  for (const a of plan.areas || []) {
    const m = 18, Ra = rng(Math.round(a.r[0] + a.r[1]));
    if (a.kind === "stadium") stadium(add, a.r[0] + m, a.r[1] + m, a.r[2] - a.r[0] - 2 * m, a.r[3] - a.r[1] - 2 * m, Ra);
    else park(add, 0, 0, [[a.r[0] + m, a.r[1] + m], [a.r[2] - m, a.r[1] + m], [a.r[2] - m, a.r[3] - m], [a.r[0] + m, a.r[3] - m]], Ra);
  }
  drawBuildings(blds, add);
  const order = ["ground", "block", "court", "walk", "road", "paint", "props", "cars"];
  const clipDef = landU ? `<defs><clipPath id="landclip"><path d="${grow(landU, 30, false).map((p) => "M" + p.map(pt).join("L") + "Z").join("")}"/></clipPath></defs>` : "";
  svg.innerHTML = DEFS + clipDef + (plan.clear ? "" : `<rect x="${X0 - pad}" y="${Y0 - pad}" width="${W + 2 * pad}" height="${H + 2 * pad}" fill="#070a12"/>`) +
    `<g filter="url(#soft)">${order.map((k) => `<g>${(L[k] || []).join("")}</g>`).join("")}</g>` +
    `<g>${(L.shade || []).join("")}</g>` +
    `<g${landU ? ' clip-path="url(#landclip)"' : ""}><rect x="${-pad}" y="${-pad}" width="${W + 2 * pad}" height="${H + 2 * pad}" filter="url(#fog)" opacity=".18"/></g>` +
    `<g style="mix-blend-mode:screen" filter="url(#bloom)">${(L.glowLow || []).join("")}</g>` +
    `<g>${(L.stad || []).join("")}</g><g>${(L.trees || []).join("")}</g><g>${(L.hwy || []).join("")}</g><g style="mix-blend-mode:screen" opacity=".7">${(L.lines || []).join("")}</g><g>${(L.bld || []).join("")}</g>` +
    `<g style="mix-blend-mode:screen" filter="url(#bloom)">${(L.glow || []).join("")}</g>` +
    `<g${landU ? ' clip-path="url(#landclip)"' : ""}><rect x="${-pad}" y="${-pad}" width="${W + 2 * pad}" height="${H + 2 * pad}" filter="url(#fog)" opacity=".16"/></g>` +
    `<g>${(L.cores || []).join("")}</g>` +
    (plan.land ? "" : `<rect x="${X0 - pad}" y="${Y0 - pad}" width="${W + 2 * pad}" height="${H + 2 * pad}" fill="url(#vig)" pointer-events="none"/>`);
}

/* ---------- a sample city plan ---------- */
// districts: a north-south grid in the west and centre, a grid turned 25 degrees in the east joined to it by a
// boulevard, an old town of crooked lanes in the south-west around its square, two diagonals that are each their
// own road (an old road bending through the grid, and a radial avenue from a roundabout), and the highway along
// the west and south edges with interchanges at the avenues
export function samplePlan() {
  const W = 1920, H = 1680, R = rng(11);
  const roads = [], circles = [], squares = [];
  const board = [[0, 0], [W, 0], [W, H], [0, H]];
  const seam = [[1215, -10], [1505, H + 10]];                     // the boulevard where the two grids meet
  const east = [[1215, -10], [W + 10, -10], [W + 10, H + 10], [1505, H + 10]];
    const west = bool("diff", [[[-10, -10], [W, -10], [W, H + 10], [-10, H + 10]]], [east]);
  const inWest = (lines) => cutLines("and", lines, west);

  // the grid of the west and centre: avenues north-south far apart, local streets between, cross streets close
  // the avenues stop where the old town begins
  for (const x of [300, 660, 1020]) for (const l of [[[x, -10], [x, H + 10]]]) roads.push({ kind: "av", pts: l });
  for (const x of [480, 840]) for (const l of inWest([[[x, -10], [x, H + 10]]])) roads.push({ kind: "st", pts: l });
  for (const x of [130]) for (const l of inWest([[[x, -10], [x, H + 10]]])) roads.push({ kind: "st", pts: l });
  for (let y = 40; y < H; y += 80) {
    if (y === 360 || y === 1000) continue;
    for (const l of inWest([[[-10, y], [1600, y]]])) roads.push({ kind: "st", pts: l });
  }
  // two wide cross-town avenues run through both districts
  for (const y of [360, 1000]) for (const l of [[[-10, y], [W + 10, y]]]) roads.push({ kind: "av", pts: l });

  // the boulevard and the turned grid of the east
  roads.push({ kind: "blvd", pts: seam });
  const ang = 25 * Math.PI / 180, u = [Math.cos(ang), Math.sin(ang)], v = [-Math.sin(ang), Math.cos(ang)], o = [1600, 800];
  const line = (p, d) => [[p[0] - d[0] * 2000, p[1] - d[1] * 2000], [p[0] + d[0] * 2000, p[1] + d[1] * 2000]];
  for (let k = -12; k <= 12; k++) {
    const p = [o[0] + v[0] * k * 90, o[1] + v[1] * k * 90];
    const kind = k % 4 === 0 ? "av" : "st";
    for (const l of cutLines("and", [line(p, u)], [east])) roads.push({ kind, pts: l });
  }
  for (let k = -8; k <= 8; k++) {
    const p = [o[0] + u[0] * k * 150, o[1] + u[1] * k * 150];
    for (const l of cutLines("and", [line(p, v)], [east])) roads.push({ kind: "st", pts: l });
  }

  // a roundabout on the middle avenue; an old road bends through it toward the old town; a radial avenue leaves
  // it toward the east district at its own angle
  const rp = [660, 520], rr = 66;
  roads.push({ kind: "ring", pts: circlePts(rp, rr) });
  circles.push({ p: rp, r: rr });
  roads.push({ kind: "diag", pts: [[790, -10], [742, 230], [700, 400], [672, 500]] });
  roads.push({ kind: "diag", pts: [[650, 540], [585, 720], [520, 900], [452, 1060], [390, 1210], [320, 1390], [210, H + 10]] });
  roads.push({ kind: "diag", pts: [[660, 520], [900, 640], [1100, 742], [1300, 845]] });
  // everything that reaches the roundabout stops at its ring
  for (let i = roads.length - 1; i >= 0; i--) {
    const r = roads[i];
    if (r.kind === "ring" || !r.pts.some((p, k) => k && segNear(r.pts[k - 1], p, rp, rr + 2))) continue;
    roads.splice(i, 1, ...cutLines("diff", [r.pts], [circlePts(rp, rr, 48)]).filter((p) => lengthOf(p) > 8).map((p) => ({ kind: r.kind, pts: p })));
  }

  // special places: a stadium of two by three blocks and a park of two by two (their inner streets are left out),
  // a fire station, a police station and the landmark tower
  const areas = [{ kind: "stadium", r: [660, 1080, 1020, 1320] }, { kind: "park", r: [300, 120, 660, 280] }];
  for (const a of areas) {
    const hole = [[a.r[0] + 9, a.r[1] + 9], [a.r[2] - 9, a.r[1] + 9], [a.r[2] - 9, a.r[3] - 9], [a.r[0] + 9, a.r[3] - 9]];
    for (let i = roads.length - 1; i >= 0; i--) {
      const r = roads[i];
      if (r.kind === "hwy" || r.kind === "ring") continue;
      const parts = cutLines("diff", [r.pts], [hole]);
      roads.splice(i, 1, ...parts.filter((p) => lengthOf(p) > 10).map((p) => ({ kind: r.kind, pts: p })));
    }
  }
  const civic = [{ kind: "fire", p: [1110, 580] }, { kind: "police", p: [215, 700] }];
  const hito = [1110, 280];

  // the urban expressway runs through the city on a viaduct, the way real ones do: it comes in from the north
  // along the seam between the two grids, bends west past the stadium, and leaves to the west; a branch
  // splits off toward the south-east. Ramps come down onto the avenues next to the stadium.
  const hwyMain = [[1255, -40], [1290, 300], [1300, 600], [1250, 820], [1120, 960], [900, 1035], [600, 1045], [300, 1030], [-40, 1020]];
  roads.push({ kind: "hwy", pts: hwyMain });
  roads.push({ kind: "hwy", pts: [[1300, 640], [1420, 900], [1600, 1180], [1780, 1460], [1960, 1740]] });
  const yAt = (x) => { for (let i = 1; i < hwyMain.length; i++) { const a = hwyMain[i - 1], b = hwyMain[i]; if ((x - a[0]) * (x - b[0]) <= 0) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 1040; };
  for (const x of [660, 1020]) for (const sd of [-1, 1]) {
    const y = yAt(x);
    roads.push({ kind: "ramp", pts: [[x + sd * 150, y + 30], [x + sd * 90, y + 40], [x + sd * 45, y + 62], [x + sd * (HALF.av + 1), y + 96]] });
  }
  const business = [{ p: [760, 440], r: 220 }, { p: [1660, 760], r: 260 }, { p: [1100, 900], r: 160 }, { p: [180, 420], r: 140 }];
  return { W, H, roads, circles, squares, seed: 5, business, oldTown: null, areas, civic, hito };
}

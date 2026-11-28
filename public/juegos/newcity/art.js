/* New City art: a night city drawn tile by tile in one SVG.
   Every street enters a tile at the middle of a side with a fixed width, and every tile has half a local street
   along each side, so tiles always fit. Inside the tile the streets meet wherever the tile's crossing point is,
   and run in curves and diagonals; what is left between them are blocks of any shape, cut with polygon
   clipping. Buildings stand along every edge of a block, facing its street, at whatever angle the street runs.
   tile spec: { x, y, avenues: [sides], locals: [sides] (default: the other sides), river: [sides] (the highway),
                block: [sides] (downtown), park, hito, civic: { q, kind }, ramp: quadrant, jx, jy (crossing offset), seed }
   areas: [{ kind: "stadium", x, y, w, h }] in tiles (h may be 1.5: two blocks by three) */
const T = 240, M = 120;
const AV = 21, AVW = 8;       // avenue: half asphalt (two lanes each way and a median), sidewalk
const LO = 8, LOW = 6;        // local street: half asphalt, sidewalk
const PED = 9;                // pedestrian walk between towers, half width
const RV = 30, RVB = 6;       // highway corridor, half
const SIDES = ["N", "E", "S", "W"];
const DIR = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const IN = { N: [0, 1], E: [-1, 0], S: [0, -1], W: [1, 0] };
const QUADS = { NW: ["N", "W"], NE: ["N", "E"], SE: ["S", "E"], SW: ["S", "W"] };
const OX = 0.18, OY = 0.52;   // how a height shows on screen: up and a little to the left

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f = (n) => Math.round(n * 10) / 10;
const pt = (p) => `${f(p[0])},${f(p[1])}`;
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const poly = (ps) => ps.map(pt).join(" ");
const mid = (s) => [M + DIR[s][0] * M, M + DIR[s][1] * M];

/* ---------- polygon clipping (Clipper, integer coordinates scaled by 100) ---------- */
const C = () => globalThis.ClipperLib;
const SC = 100;
const toP = (ps) => ps.map(([x, y]) => ({ X: Math.round(x * SC), Y: Math.round(y * SC) }));
const fromP = (p) => p.map((q) => [q.X / SC, q.Y / SC]);
function clip(type, subj, clips) {
  const L = C(), c = new L.Clipper(), out = new L.Paths();
  c.AddPaths(subj.map(toP), L.PolyType.ptSubject, true);
  if (clips.length) c.AddPaths(clips.map(toP), L.PolyType.ptClip, true);
  c.Execute(type === "diff" ? L.ClipType.ctDifference : type === "and" ? L.ClipType.ctIntersection : L.ClipType.ctUnion, out, L.PolyFillType.pftNonZero, L.PolyFillType.pftNonZero);
  return out.map(fromP);
}
function offset(ps, d, open) {
  const L = C(), co = new L.ClipperOffset(2, 0.25 * SC), out = new L.Paths();
  co.AddPath(toP(ps), L.JoinType.jtRound, open ? L.EndType.etOpenButt : L.EndType.etClosedPolygon);
  co.Execute(out, d * SC);
  return out.map(fromP);
}
function area(ps) { let a = 0; for (let i = 0; i < ps.length; i++) { const p = ps[i], q = ps[(i + 1) % ps.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function centroid(ps) { let x = 0, y = 0; for (const p of ps) { x += p[0]; y += p[1]; } return [x / ps.length, y / ps.length]; }
const circle = (c, r, n = 20) => Array.from({ length: n }, (_, i) => [c[0] + Math.cos(i / n * Math.PI * 2) * r, c[1] + Math.sin(i / n * Math.PI * 2) * r]);
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
function orientedRect(c, w, d, ang) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, y]) => [c[0] + x * ca - y * sa, c[1] + x * sa + y * ca]);
}

/* ---------- the streets of a tile, as polylines ---------- */
function cubic(p0, c1, c2, p3, n = 28) {
  const out = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, u = 1 - t;
    out.push([u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1]]);
  }
  return out;
}
const pathOf = (ps) => "M" + ps.map(pt).join(" L");
function lengthOf(ps) { let l = 0; for (let i = 1; i < ps.length; i++) l += Math.hypot(ps[i][0] - ps[i - 1][0], ps[i][1] - ps[i - 1][1]); return l; }
// the point at a distance along a polyline, with its direction
function along(ps, d) {
  for (let i = 1; i < ps.length; i++) {
    const a = ps[i - 1], b = ps[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || i === ps.length - 1) { const t = Math.min(1, d / (l || 1)); return { p: lerp(a, b, t), dx: (b[0] - a[0]) / (l || 1), dy: (b[1] - a[1]) / (l || 1) }; }
    d -= l;
  }
  return { p: ps[ps.length - 1], dx: 1, dy: 0 };
}
// the part of a polyline that stays farther than r from a point (to keep paint out of a crossing)
function trimNear(ps, c, r) { return ps.filter((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) > r); }

// which sides have an avenue, a local street, a pedestrian walk or the highway, and how they join
function skeleton(tile, R) {
  const down = new Set();
  for (const s of tile.block || []) for (const [q, v] of Object.entries(QUADS)) if (v.includes(s)) down.add(q);
  const kind = {};
  for (const s of SIDES) {
    if ((tile.avenues || []).includes(s)) kind[s] = "av";
    else if ((tile.river || []).includes(s)) kind[s] = "hwy";
    else if (tile.park || tile.hito === "none") kind[s] = null;
    else if (tile.locals ? tile.locals.includes(s) : true) {
      const qs = Object.entries(QUADS).filter(([, v]) => v.includes(s)).map(([q]) => q);
      kind[s] = qs.every((q) => down.has(q)) ? "ped" : "lo";
    } else kind[s] = null;
  }
  return { kind, down };
}
const halfW = (k) => (k === "av" ? AV + AVW : k === "lo" ? LO + LOW : k === "ped" ? PED : k === "hwy" ? RV + RVB : 0);

export function renderBoard(svg, tiles, areas = []) {
  if (!C()) throw new Error("ClipperLib not loaded");
  const b0 = tiles.reduce((m, t) => ({ x0: Math.min(m.x0, t.x), y0: Math.min(m.y0, t.y), x1: Math.max(m.x1, t.x), y1: Math.max(m.y1, t.y) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
  const W = (b0.x1 - b0.x0 + 1) * T, H = (b0.y1 - b0.y0 + 1) * T, pad = 16, top = 70;
  svg.setAttribute("viewBox", `${-pad} ${-pad - top} ${W + 2 * pad} ${H + 2 * pad + top}`);
  const L = {}; const add = (k, s) => (L[k] = L[k] || []).push(s);
  const blds = [];
  const AREAS = areas.map((a) => ({ ...a, X: (a.x - b0.x0) * T, Y: (a.y - b0.y0) * T, W: a.w * T, H: a.h * T }));
  const inArea = (x, y) => AREAS.some((a) => x > a.X + 1 && x < a.X + a.W - 1 && y > a.Y + 1 && y < a.Y + a.H - 1);

  // some streets between tiles are left out (decided per pair of tiles), so blocks run on across tiles
  const byKey = new Map(tiles.map((t) => [t.x + "," + t.y, t]));
  const plain = (t) => !t.block && !t.park && !t.civic && !t.hito && !t.river && !t.ramp;
  const armOn = (t, s) => (t.avenues || []).includes(s) || (t.locals ? t.locals.includes(s) : true);
  const OPP = { N: "S", S: "N", E: "W", W: "E" };
  function bandGone(t, s) {
    const n = byKey.get((t.x + DIR[s][0]) + "," + (t.y + DIR[s][1]));
    if (!n || !plain(t) || !plain(n)) return false;
    if ((t.avenues || []).includes(s) || (n.avenues || []).includes(OPP[s])) return false;
    if (s === "N" || s === "S") return false;
    if ((s === "E" || s === "W") && armOn(t, s) !== armOn(n, OPP[s])) return false;
    const ex = Math.min(t.x, n.x) * 2 + (s === "E" || s === "W" ? 1 : 0), ey = Math.min(t.y, n.y);
    const h = Math.sin(ex * 91.7 + ey * 47.3) * 9301.17;
    return h - Math.floor(h) < 0.55;
  }
  tiles.forEach((tile) => {
    const ox = (tile.x - b0.x0) * T, oy = (tile.y - b0.y0) * T;
    const R = rng(tile.seed || (tile.x * 73856093) ^ (tile.y * 19349663));
    const g = (k, s) => add(k, `<g transform="translate(${ox},${oy})">${s}</g>`);
    const { kind, down } = skeleton(tile, R);
    const inA = (p) => inArea(ox + p[0], oy + p[1]);
    // the crossing point: off the middle, except where something needs the middle
    const fixed = tile.hito || tile.civic || tile.river || tile.ramp;
    void fixed;
    const J = [M, M];
    for (const s of SIDES) if (kind[s] && (inA(mid(s)) || inA(J))) kind[s] = null;
    const avs = SIDES.filter((s) => kind[s] === "av");
    const hw = SIDES.filter((s) => kind[s] === "hwy");
    const streets = SIDES.filter((s) => kind[s] && kind[s] !== "hwy");

    g("ground", `<rect width="${T}" height="${T}" fill="#1b1d23"/>`);

    // half local streets along the sides; a plaza where downtown runs on; nothing inside a stadium
    const corridors = [];
    for (const s of SIDES) {
      const qs = Object.entries(QUADS).filter(([, v]) => v.includes(s)).map(([q]) => q);
      const ped = (tile.block || []).includes(s) && qs.every((q) => down.has(q));
      const w = ped ? 4 : LO + LOW;
      const r = s === "N" ? [0, 0, T, w] : s === "S" ? [0, T - w, T, w] : s === "W" ? [0, 0, w, T] : [T - w, 0, w, T];
      if (inA([r[0] + r[2] / 2, r[1] + r[3] / 2]) || bandGone(tile, s)) continue;
      corridors.push(rect(...r));
      if (ped) { g("walk", `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="url(#plaza)"/>`); continue; }
      const asp = s === "N" ? [0, 0, T, LO] : s === "S" ? [0, T - LO, T, LO] : s === "W" ? [0, 0, LO, T] : [T - LO, 0, LO, T];
      g("walk", `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="url(#side)"/>`);
      g("road", `<rect x="${asp[0]}" y="${asp[1]}" width="${asp[2]}" height="${asp[3]}" fill="url(#asph)"/>`);
      const line = s === "N" ? `M0,0.6 H${T}` : s === "S" ? `M0,${T - 0.6} H${T}` : s === "W" ? `M0.6,0 V${T}` : `M${T - 0.6},0 V${T}`;
      g("paint", `<path d="${line}" stroke="#d9a93a" stroke-width="1.1" stroke-dasharray="8 8" opacity=".6"/>`);
      add("glowLow", `<path d="${line}" transform="translate(${ox},${oy})" stroke="#ff9a3c" stroke-width="12" fill="none" opacity=".12"/>`);
      for (let k2 = 0; k2 < 3; k2++) if (R() < 0.45) {
        const t = 0.15 + k2 * 0.3 + R() * 0.08, horiz = s === "N" || s === "S";
        const x = horiz ? T * t : s === "W" ? 4.5 : T - 4.5, y = horiz ? (s === "N" ? 4.5 : T - 4.5) : T * t;
        if (Math.abs((horiz ? x : y) - M) < 30) continue;
        add("cars", parked(ox + x, oy + y, horiz ? 0 : 90, R));
      }
      {
        const t = s === "N" || s === "W" ? 0.22 : 0.78, horiz = s === "N" || s === "S";
        const x = horiz ? T * t : s === "W" ? LO + 2 : T - LO - 2, y = horiz ? (s === "N" ? LO + 2 : T - LO - 2) : T * t;
        add("glowLow", `<ellipse cx="${f(ox + x)}" cy="${f(oy + y)}" rx="18" ry="14" fill="url(#sodium)"/>`);
        add("props", `<circle cx="${f(ox + x)}" cy="${f(oy + y)}" r=".9" fill="#ffcf80"/>`);
        if (R() < 0.35) add("props", `<circle cx="${f(ox + x + (horiz ? 26 : 0))}" cy="${f(oy + y + (horiz ? 0 : 26))}" r="1.3" fill="#d23a2a"/>`);
      }
    }

    // the streets: two arms on their own become one street (a curve, a diagonal); more meet at the crossing point
    // straight streets, as in a grid city: two arms on their own are one street (straight through, or a diagonal
    // like Broadway when they are neighbouring sides of an avenue); more meet at the middle
    const links = [];
    const opp2 = streets.length === 2 && IN[streets[0]][0] === -IN[streets[1]][0] && IN[streets[0]][1] === -IN[streets[1]][1];
    const diag = streets.length === 2 && !opp2 && streets.every((s) => kind[s] === "av");
    if (opp2 || diag) {
      const [a, b] = streets;
      links.push({ ps: [mid(a), mid(b)], k: kind[a] === "av" || kind[b] === "av" ? "av" : kind[a], sides: [a, b] });
    } else for (const s of streets) links.push({ ps: [mid(s), J], k: kind[s], sides: [s] });
    // the cross streets of the grid: narrow local streets every quarter of the tile, running east to west
    const plainT = !tile.block && !tile.park && !tile.civic && !tile.hito && !tile.river && !tile.ramp;
    if (plainT && tile.cross !== false) for (const y of tile.cross || [60, 180]) {
      if (inA([M, y])) continue;
      links.unshift({ ps: [[0, y], [T, y]], k: "lo", sides: [], cross: true });
    }
    const hub = streets.length >= 3 || streets.length === 1 || (streets.length === 2 && !opp2 && !diag);
    const hubR = Math.max(0, ...links.map((l) => (l.k === "av" ? AV : l.k === "lo" ? LO : l.k === "ped" ? PED : 0)));
    const hubS = links.some((l) => l.k === "av") ? AVW : LOW;
    for (const l of links) corridors.push(...offset(l.ps, halfW(l.k), true));
    if (tile.piazza) {
      corridors.push(circle(J, 50, 32));
      g("walk", `<circle cx="${M}" cy="${M}" r="50" fill="url(#stone)"/><circle cx="${M}" cy="${M}" r="50" fill="none" stroke="#8a8278" stroke-width="1.5"/><circle cx="${M}" cy="${M}" r="34" fill="none" stroke="#6f6a62" stroke-width="1" stroke-dasharray="2 3"/>`);
      g("props", `<circle cx="${M}" cy="${M}" r="13" fill="#7b7f88"/><circle cx="${M}" cy="${M}" r="11" fill="#1d6f98"/><rect x="${M - 1.6}" y="${M - 1.6}" width="3.2" height="3.2" fill="#d8cfc0"/>`);
      add("trees", `<line x1="${ox + M}" y1="${oy + M}" x2="${f(ox + M - 30 * OX)}" y2="${f(oy + M - 30 * OY)}" stroke="#e2d6c2" stroke-width="3.2"/><circle cx="${f(ox + M - 30 * OX)}" cy="${f(oy + M - 30 * OY)}" r="1.4" fill="#f2e2c2"/>`);
      add("glowLow", `<circle cx="${ox + M}" cy="${oy + M}" r="16" fill="url(#cyanglow)"/><circle cx="${ox + M}" cy="${oy + M}" r="58" fill="#ffb35c" opacity=".18"/>`);
      for (let k = 0; k < 10; k++) { const an = k / 10 * Math.PI * 2, x = ox + M + Math.cos(an) * 44, y = oy + M + Math.sin(an) * 44; add("glowLow", `<circle cx="${f(x)}" cy="${f(y)}" r="12" fill="url(#sodium)"/>`); add("props", `<circle cx="${f(x)}" cy="${f(y)}" r="1" fill="#ffd28a"/>`); }
    } else if (hub && streets.length) corridors.push(rect(J[0] - hubR - hubS, J[1] - hubR - hubS, 2 * (hubR + hubS), 2 * (hubR + hubS)));

    for (const l of links) {
      const d = pathOf(l.ps);
      if (l.k === "ped") { g("walk", `<path d="${d}" stroke="url(#plaza)" stroke-width="${2 * PED}" fill="none"/>`); continue; }
      const hw2 = l.k === "av" ? AV : LO, sw = l.k === "av" ? AVW : LOW;
      g("walk", `<path d="${d}" stroke="url(#side)" stroke-width="${2 * (hw2 + sw)}" fill="none"/>`);
      g("road", `<path d="${d}" stroke="url(#asph)" stroke-width="${2 * hw2}" fill="none"/>`);
    }
    if (hub && streets.length > 1 && !tile.piazza) {
      g("walk", `<rect x="${f(J[0] - hubR - hubS)}" y="${f(J[1] - hubR - hubS)}" width="${2 * (hubR + hubS)}" height="${2 * (hubR + hubS)}" fill="url(#side)"/>`);
      g("road", `<rect x="${f(J[0] - hubR)}" y="${f(J[1] - hubR)}" width="${2 * hubR}" height="${2 * hubR}" fill="url(#asph)"/>`);
    }
    if (streets.length === 1) {
      // a dead end: a turning circle
      g("walk", `<circle cx="${f(J[0])}" cy="${f(J[1])}" r="${hubR + hubS}" fill="url(#side)"/>`);
      g("road", `<circle cx="${f(J[0])}" cy="${f(J[1])}" r="${hubR}" fill="url(#asph)"/><circle cx="${f(J[0])}" cy="${f(J[1])}" r="6" fill="#3b3e48"/>`);
    }
    // paint, lamps, traffic
    for (const l of links) {
      const dense = [];
      for (let i = 0; i < l.ps.length - 1; i++) for (let k = 0; k < 24; k++) dense.push(lerp(l.ps[i], l.ps[i + 1], k / 24));
      dense.push(l.ps[l.ps.length - 1]);
      const ps = hub && !l.cross ? trimNear(dense, J, hubR + 6) : dense;
      if (ps.length < 2) continue;
      const d = pathOf(ps), len = lengthOf(ps);
      add("glowLow", `<path d="${d}" transform="translate(${ox},${oy})" stroke="${l.k === "av" ? "#ffdcaa" : "#ff9a3c"}" stroke-width="${l.k === "av" ? 26 : 14}" fill="none" opacity="${l.k === "av" ? 0.2 : 0.16}"/>`);
      if (l.k === "av") {
        g("paint", `<path d="${d}" stroke="#e8e8ee" stroke-width="22" stroke-dasharray="7 9" fill="none" opacity=".5"/><path d="${d}" stroke="url(#asph)" stroke-width="20" fill="none"/><path d="${d}" stroke="#3b3e48" stroke-width="4" fill="none"/>`);
        for (let i = 0; i < 5; i++) { const a = along(ps, len * (i + 0.5) / 5); g("paint", `<circle cx="${f(a.p[0])}" cy="${f(a.p[1])}" r="2.4" fill="#1f3a2a"/>`); }
        for (let i = 0; i < 2; i++) {
          const a = along(ps, len * (0.3 + i * 0.4)), nx = -a.dy, ny = a.dx, sd = i ? 1 : -1;
          const x = a.p[0] + nx * sd * (AV + 3), y = a.p[1] + ny * sd * (AV + 3);
          add("glowLow", `<circle cx="${f(ox + x)}" cy="${f(oy + y)}" r="22" fill="url(#led)"/>`);
          add("glowLow", `<ellipse cx="${f(ox + a.p[0] + nx * sd * (AV - 7))}" cy="${f(oy + a.p[1] + ny * sd * (AV - 7) + 4)}" rx="3" ry="7" fill="#dfeeff" opacity=".2"/>`);
          add("props", `<circle cx="${f(ox + x)}" cy="${f(oy + y)}" r=".9" fill="#eaf4ff"/>`);
        }
        for (let c = 0; c < 4; c++) if (R() < 0.75) {
          const a = along(ps, len * (0.12 + c * 0.22 + R() * 0.06)), nx = -a.dy, ny = a.dx;
          const lane = (c < 2 ? 6.5 : 16) * (c % 2 ? -1 : 1), ang = Math.atan2(a.dy, a.dx) * 180 / Math.PI + (lane < 0 ? 180 : 0);
          const kd = R() < 0.12 ? "bus" : R() < 0.25 ? "taxi" : "car";
          add("cars", car(ox + a.p[0] + nx * lane, oy + a.p[1] + ny * lane, f(ang), R, kd));
        }
      } else if (l.k === "lo") {
        g("paint", `<path d="${d}" stroke="#d9a93a" stroke-width="1.1" stroke-dasharray="8 8" fill="none" opacity=".6"/>`);
        for (let i = 0; i < 3; i++) if (R() < 0.5) {
          const a = along(ps, len * (0.2 + i * 0.3)), nx = -a.dy, ny = a.dx, sd = i % 2 ? 1 : -1;
          add("cars", parked(ox + a.p[0] + nx * sd * 4.5, oy + a.p[1] + ny * sd * 4.5, f(Math.atan2(a.dy, a.dx) * 180 / Math.PI), R));
        }
      }
    }
    // zebra crossings on the arms of a crossing with an avenue; lights where avenues meet; a stop sign on a T
    if (hub && streets.length >= 3 && avs.length) for (const l of links) {
      if (l.k === "ped") continue;
      if (l.cross) continue;
      const rev = l.ps.slice().reverse(), a = along(rev, hubR + 7), w2 = l.k === "av" ? AV : LO;
      const ang = Math.atan2(a.dy, a.dx) * 180 / Math.PI;
      let z = "";
      for (let k = -w2 + 2.5; k <= w2 - 2.5; k += 4.5) z += `<rect x="-4.5" y="${f(k - 1.2)}" width="9" height="2.4" fill="#e9e9ee"/>`;
      g("paint", `<g transform="translate(${f(a.p[0])},${f(a.p[1])}) rotate(${f(ang)})" opacity=".34" filter="url(#worn)">${z}</g>`);
    }
    if (avs.length >= 3 && streets.length === 4) {
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], i) => {
        const x = ox + J[0] + sx * (hubR + 4), y = oy + J[1] + sy * (hubR + 4), ns = i % 2 === 0;
        add("props", `<rect x="${f(x - 1.8)}" y="${f(y - 3.6)}" width="3.6" height="7.2" rx="1" fill="#0d0e12"/>`);
        add("cores", `<circle cx="${f(x)}" cy="${f(y - 1.8)}" r="1.1" class="${ns ? "tl-r" : "tl-r2"}"/><circle cx="${f(x)}" cy="${f(y + 1.8)}" r="1.1" class="${ns ? "tl-g" : "tl-g2"}"/>`);
        add("glowLow", `<circle cx="${f(x)}" cy="${f(y - 1.8)}" r="8" class="${ns ? "tlg-r" : "tlg-r2"}"/><circle cx="${f(x)}" cy="${f(y + 1.8)}" r="8" class="${ns ? "tlg-g" : "tlg-g2"}"/>`);
      });
    } else if (hub && streets.length >= 3 && avs.length) {
      // stop signs on the smaller streets coming into the avenue
      for (const l of links) if (l.k === "lo" && !l.cross) {
        const rev = l.ps.slice().reverse(), a = along(rev, hubR + 14), nx = -a.dy, ny = a.dx;
        const x = ox + a.p[0] - nx * (LO + 4), y = oy + a.p[1] - ny * (LO + 4);
        add("props", `<g transform="translate(${f(x)},${f(y)})"><polygon points="-2.4,-5.6 2.4,-5.6 5.6,-2.4 5.6,2.4 2.4,5.6 -2.4,5.6 -5.6,2.4 -5.6,-2.4" fill="#b8262a" stroke="#ddd" stroke-width=".8"/><text y="1.5" font-size="3.4" font-weight="800" fill="#eee" text-anchor="middle" font-family="Sora,sans-serif">PARE</text></g>`);
        add("glowLow", `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="url(#redglow)"/>`);
      }
    }

    // the highway on its viaduct
    if (hw.length) corridors.push(...highway(g, add, tile, hw, ox, oy, R));
    for (const rq of [].concat(tile.ramp || [])) corridors.push(...offset(ramp(g, add, rq, ox, oy, hw.includes("N") && hw.includes("S")), 12, true));

    // the landmark tower on its plaza
    if (tile.hito && tile.hito !== "none") {
      corridors.push(rect(M - 46, M - 46, 92, 92));
      g("walk", `<rect x="${M - 46}" y="${M - 46}" width="92" height="92" fill="url(#plaza)"/>`);
      for (let k = 0; k < 8; k++) { const an = k / 8 * Math.PI * 2, x = ox + M + Math.cos(an) * 40, y = oy + M + Math.sin(an) * 40; add("glowLow", `<circle cx="${f(x)}" cy="${f(y)}" r="14" fill="url(#lampcool)"/>`); add("props", `<circle cx="${f(x)}" cy="${f(y)}" r="1.6" fill="#eaf6ff"/>`); }
      blds.push({ pts: rect(ox + M - 24, oy + M - 24, 48, 48), h: 150, down: true, tower: true, s: 7 });
    }

    // the blocks: what is left of the tile once the streets, the highway and any stadium are taken out
    const cut = corridors.slice();
    for (const a of AREAS) cut.push(rect(a.X - ox, a.Y - oy, a.W, a.H));
    const blocks = clip("diff", [rect(0, 0, T, T)], clip("union", cut, []))
      .filter((b) => Math.abs(area(b)) > 300);
    if (tile.park) {
      for (const b of blocks) park(add, ox, oy, b, R);
      return;
    }
    let civicDone = false;
    for (const b of blocks) {
      const c = centroid(b), q = (c[1] < M ? "N" : "S") + (c[0] < M ? "W" : "E");
      const Rb = rng((tile.seed || 1) * 131 + Math.round(c[0]) * 7 + Math.round(c[1]));
      if (tile.civic && tile.civic.q === q && !civicDone) {
        civicDone = true;
        const xs = b.map((p) => p[0]), ys = b.map((p) => p[1]);
        civicBlock(blds, g, add, ox, oy, Math.min(...xs) + 1, Math.min(...ys) + 1, Math.max(...xs) - 1, Math.max(...ys) - 1, tile.civic.kind, Rb);
        continue;
      }
      if (down.has(q) || tile.corp) downtownBlock(blds, g, add, ox, oy, b, Rb);
      else for (const part of splitBlock(b, Rb, g)) cityBlock(blds, g, add, ox, oy, part, Rb, tile.old);
    }
  });

  for (const a of AREAS) if (a.kind === "stadium") stadium(add, a.X + LO + LOW + 2, a.Y + LO + LOW + 2, a.W - 2 * (LO + LOW) - 4, a.H - 2 * (LO + LOW) - 6, rng(a.seed || 5));
  drawBuildings(blds, add);

  const order = ["ground", "court", "walk", "road", "paint", "shade", "props", "cars"];
  svg.innerHTML = DEFS + `<rect x="${-pad}" y="${-pad - top}" width="${W + 2 * pad}" height="${H + 2 * pad + top}" fill="#070a12"/>` +
    // the street level a touch soft, a low mist over it, light at street level under the buildings
    `<g filter="url(#soft)">${order.map((k) => `<g>${(L[k] || []).join("")}</g>`).join("")}</g>` +
    `<rect x="${-pad}" y="${-pad - top}" width="${W + 2 * pad}" height="${H + 2 * pad + top}" filter="url(#fog)" opacity=".22"/>` +
    `<g style="mix-blend-mode:screen" filter="url(#bloom)">${(L.glowLow || []).join("")}</g>` +
    `<g>${(L.stad || []).join("")}</g><g>${(L.trees || []).join("")}</g><g>${(L.hwy || []).join("")}</g>` +
    `<g>${(L.bld || []).join("")}</g>` +
    `<g style="mix-blend-mode:screen" filter="url(#bloom)">${(L.glow || []).join("")}</g>` +
    `<rect x="${-pad}" y="${-pad - top}" width="${W + 2 * pad}" height="${H + 2 * pad + top}" filter="url(#fog)" opacity=".2"/>` +
    `<g>${(L.cores || []).join("")}</g>` +
    `<rect x="${-pad}" y="${-pad - top}" width="${W + 2 * pad}" height="${H + 2 * pad + top}" fill="url(#vig)" pointer-events="none"/>`;
}

// the urban highway on a viaduct: dark ground and pillars under it, the deck raised, lamps and traffic on top.
// Returns the ground it takes.
function highway(g, add, tile, rs, ox, oy, R, own) {
  if (rs.length === 3) {
    const odd = rs.find((s) => !rs.includes({ N: "S", S: "N", E: "W", W: "E" }[s]));
    return highway(g, add, tile, [odd], ox, oy, R, [mid(odd), [M, M]]).concat(highway(g, add, tile, rs.filter((s) => s !== odd), ox, oy, R));
  }
  const pts = rs.map(mid);
  const straight = rs.length === 2 && IN[rs[0]][0] === -IN[rs[1]][0] && IN[rs[0]][1] === -IN[rs[1]][1];
  const ps = own || (straight ? [pts[0], pts[1]] : cubic(pts[0], [M, M], [M, M], pts[1], 32));
  const d = pathOf(ps), len = lengthOf(ps);
  const EX = -2.5, EY = -7.3, HD = 33;
  g("court", `<path d="${d}" stroke="#111216" stroke-width="${2 * (RV + RVB)}" fill="none"/>`);
  for (let k = 0; k <= 8; k++) {
    const a = along(ps, len * k / 8), nx = -a.dy, ny = a.dx;
    for (const sd of [-1, 1]) g("shade", `<rect x="${f(a.p[0] + nx * sd * 25 - 2.5)}" y="${f(a.p[1] + ny * sd * 25 - 2.5)}" width="5" height="5" fill="#45474f"/>`);
  }
  g("shade", `<path d="${d}" transform="translate(5,8)" stroke="#000" stroke-width="${2 * HD}" fill="none" opacity=".45"/>`);
  let deck = "";
  for (let k = 1; k <= 4; k++) deck += `<path d="${d}" transform="translate(${f(EX * k / 5)},${f(EY * k / 5)})" stroke="#2a2c33" stroke-width="${2 * HD}" fill="none"/>`;
  deck += `<g transform="translate(${EX},${EY})"><path d="${d}" stroke="#7a7d86" stroke-width="${2 * HD}" fill="none"/><path d="${d}" stroke="#17191f" stroke-width="${2 * HD - 4}" fill="none"/>
    <path d="${d}" stroke="#d8dae0" stroke-width="43" stroke-dasharray="8 10" fill="none" opacity=".5"/><path d="${d}" stroke="#17191f" stroke-width="41" fill="none"/>
    <path d="${d}" stroke="#d8dae0" stroke-width="23" stroke-dasharray="8 10" fill="none" opacity=".5"/><path d="${d}" stroke="#17191f" stroke-width="21" fill="none"/>
    <path d="${d}" stroke="#8a8d96" stroke-width="3" fill="none"/></g>`;
  g("hwy", deck);
  for (let k = 0; k < 3; k++) {
    const a = along(ps, len * (k + 0.5) / 3);
    add("glow", `<circle cx="${f(ox + a.p[0] + EX)}" cy="${f(oy + a.p[1] + EY)}" r="26" fill="url(#led)"/>`);
    g("hwy", `<circle cx="${f(a.p[0] + EX)}" cy="${f(a.p[1] + EY)}" r="1.2" fill="#eef6ff"/>`);
  }
  for (const lane of [6, 16, 27, -6, -16, -27]) for (let c = 0; c < 2; c++) if (R() < 0.5) {
    const a = along(ps, len * (0.1 + c * 0.45 + R() * 0.3)), nx = -a.dy, ny = a.dx;
    const ang = Math.atan2(a.dy, a.dx) * 180 / Math.PI + (lane < 0 ? 180 : 0);
    const kd = R() < 0.18 ? "truck" : R() < 0.1 ? "bus" : "car";
    add("hwy", car(ox + a.p[0] + EX + nx * lane, oy + a.p[1] + EY + ny * lane, f(ang), R, kd));
  }
  return offset(ps, RV + RVB, true);
}

// a big block is cut by a pedestrian passage across its longer side, again and again until each part is a
// block people can walk around
function splitBlock(b, R, g) {
  if (Math.abs(area(b)) < 5200) return [b];
  const xs = b.map((p) => p[0]), ys = b.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0;
  const strip = w > h ? rect((x0 + x1) / 2 + (R() - 0.5) * w * 0.25 - 4, y0 - 1, 8, h + 2) : rect(x0 - 1, (y0 + y1) / 2 + (R() - 0.5) * h * 0.25 - 4, w + 2, 8);
  for (const p of clip("and", [strip], [b])) g("walk", `<polygon points="${poly(p)}" fill="url(#plaza)"/>`);
  return clip("diff", [b], [strip]).filter((p) => Math.abs(area(p)) > 300).flatMap((p) => splitBlock(p, R, g));
}

// an ordinary block of any shape: buildings along every edge, each facing its street; a courtyard inside
function cityBlock(blds, g, add, ox, oy, b, R, old, hf = 1, ind = false) {
  g("court", `<polygon points="${poly(b)}" fill="#20222a"/>`);
  // a residential block is often a small condominium: one design repeated in even rows round a shared garden
  // with a pool and paths, behind a low wall
  const condo = !old && !ind && R() < 0.5;
  const cPal = Math.floor(R() * 6), cFloors = 3 + Math.floor(R() * 3), cLot = 20 + Math.floor(R() * 6);
  const A = area(b), dep = old ? 20 : condo ? 18 : 25;
  const court = offset(b, -dep).filter((p) => Math.abs(area(p)) > 120);
  if (condo) g("court", `<polygon points="${poly(b)}" fill="none" stroke="#8a8478" stroke-width="1.2" opacity=".6"/>`);
  for (const c of court) {
    if (condo) {
      // the shared garden: lawn, a path round it, a lit pool, a few trees
      const cc = centroid(c), inner = offset(c, -4).filter((p) => Math.abs(area(p)) > 60);
      g("court", `<polygon points="${poly(c)}" fill="#3a3a3e"/>` + inner.map((p) => `<polygon points="${poly(p)}" fill="url(#grass)"/>`).join(""));
      if (Math.abs(area(c)) > 700) {
        const pw = Math.min(26, Math.sqrt(Math.abs(area(c))) * 0.4), ph = pw * 0.5;
        g("court", `<rect x="${f(cc[0] - pw / 2 - 2)}" y="${f(cc[1] - ph / 2 - 2)}" width="${f(pw + 4)}" height="${f(ph + 4)}" fill="#9a9ca4"/><rect x="${f(cc[0] - pw / 2)}" y="${f(cc[1] - ph / 2)}" width="${f(pw)}" height="${f(ph)}" fill="#2ec7e6"/>`);
        add("glowLow", `<rect x="${f(ox + cc[0] - pw / 2)}" y="${f(oy + cc[1] - ph / 2)}" width="${f(pw)}" height="${f(ph)}" fill="#4fe3ff" opacity=".35"/>`);
      }
      for (const p of inner.slice(0, 1)) for (let k = 0; k < 4; k++) { const q = lerp(cc, p[Math.floor(R() * p.length)], 0.65); add("trees", `<circle cx="${f(ox + q[0] - 1)}" cy="${f(oy + q[1] - 4)}" r="3.4" fill="url(#tree)"/>`); }
      continue;
    }
    g("court", `<polygon points="${poly(c)}" fill="${old ? "#2a241f" : "#33353e"}"/>`);
    const cc = centroid(c);
    add("glowLow", `<circle cx="${f(ox + cc[0])}" cy="${f(oy + cc[1])}" r="${f(Math.min(30, Math.sqrt(Math.abs(area(c))) * 0.5))}" fill="url(#sodium)"/>`);
    if (Math.abs(area(c)) > 500) for (let k = 0; k < 4; k++) if (R() < 0.5) {
      const p = lerp(cc, c[Math.floor(R() * c.length)], 0.5);
      add("cars", parked(ox + p[0], oy + p[1], 90, R));
    }
  }
  // lots along the edges, longest edges first; each lot is cut to the block and to what is already built
  const edges = b.map((p, i) => [p, b[(i + 1) % b.length]]).filter(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 8);
  edges.sort((e1, e2) => Math.hypot(e2[1][0] - e2[0][0], e2[1][1] - e2[0][1]) - Math.hypot(e1[1][0] - e1[0][0], e1[1][1] - e1[0][1]));
  const P = b.reduce((acc, p, i) => acc + Math.hypot(b[(i + 1) % b.length][0] - p[0], b[(i + 1) % b.length][1] - p[1]), 0);
  const depth = court.length ? dep : Math.abs(A) / (P / 2) / 2 + (old ? 8 : 3);
  let sides = 0;
  let built = [];
  const lots = [];
  for (const [p, q] of edges) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]), ex = (q[0] - p[0]) / len, ey = (q[1] - p[1]) / len;
    const n = A > 0 ? [-ey, ex] : [ey, -ex];
    let s0 = 0;
    while (s0 < len - 6) {
      let lw = condo ? cLot : 15 + R() * 15; if (len - s0 - lw < 10) lw = len - s0;
      const a = [p[0] + ex * s0, p[1] + ey * s0], c = [p[0] + ex * (s0 + lw), p[1] + ey * (s0 + lw)];
      const quad = [a, c, [c[0] + n[0] * depth, c[1] + n[1] * depth], [a[0] + n[0] * depth, a[1] + n[1] * depth]];
      let piece = clip("and", [quad], [b]);
      if (built.length) piece = clip("diff", piece, built);
      piece = piece.filter((x) => Math.abs(area(x)) > 50).sort((x, y) => Math.abs(area(y)) - Math.abs(area(x)));
      if (piece.length) { lots.push({ pts: piece[0], n: [-n[0], -n[1]] }); built = clip("union", built.concat([piece[0]]), []); }
      s0 += lw;
    }
    if (!court.length && !old && ++sides >= 2) break;
  }
  lots.forEach((lot) => {
    const fp = offset(lot.pts, -0.8)[0]; if (!fp || fp.length < 3) return;
    const pts = fp.map((p) => [ox + p[0], oy + p[1]]);
    const facingSouth = lot.n[1] > 0.7;
    const floors = Math.max(1, Math.round((facingSouth && court.length ? 2 + Math.floor(R() * 3) : 3 + Math.floor(R() * 6)) * hf));
    // here and there a tower rises out of the row, as in any big city
    if (ind) blds.push({ pts, h: 7 + R() * 6, ind: true, front: lot.n, s: Math.floor(R() * 1e9) });
    else if (old) blds.push({ pts, h: (3 + Math.floor(R() * 3)) * 4.6, old: true, front: lot.n, s: Math.floor(R() * 1e9) });
    else if (condo) blds.push({ pts, h: cFloors * 4.4, down: false, front: lot.n, pal: cPal, plain: true, s: Math.floor(R() * 1e9) });
    else if (R() < 0.07 && Math.abs(area(fp)) > 250) blds.push({ pts, h: 55 + R() * 70, down: true, front: lot.n, s: Math.floor(R() * 1e9) });
    else blds.push({ pts, h: floors * 4.4, down: false, front: lot.n, s: Math.floor(R() * 1e9) });
  });
}

// a corporate block: a podium of shops over the block, and on it one to three glass towers of different shapes
// and heights (a slab, a square shaft, an octagon, a stepped tower, an L, a slender pair)
const GLASS = ["#1c3346", "#203a52", "#18283c", "#26344a", "#2a2840", "#1d3a44"];
const STRIP = ["#3ff0ff", "#eaf2ff", "#ffd27a", "#ff4fd8", "#7dff9a"];
function downtownBlock(blds, g, add, ox, oy, b, R) {
  g("court", `<polygon points="${poly(b)}" fill="url(#plaza)"/>`);
  const pod = offset(b, -5).filter((p) => Math.abs(area(p)) > 200);
  for (const p of pod) {
    const podY = oy + Math.max(...p.map((q) => q[1]));
    blds.push({ pts: p.map((q) => [ox + q[0], oy + q[1]]), h: 9, down: true, podium: true, s: Math.floor(R() * 1e9) });
    let best = 0, ang = 0;
    for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > best) { best = l; ang = Math.atan2(c[1] - a[1], c[0] - a[0]); } }
    const cc = centroid(p), size = Math.sqrt(Math.abs(area(p)));
    const n = size > 80 ? 1 + Math.floor(R() * 3) : size > 50 ? 1 + Math.floor(R() * 2) : 1;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const off = n > 1 ? (i - (n - 1) / 2) * best / n * 0.9 : 0;
      const c = [cc[0] + Math.cos(ang) * off, cc[1] + Math.sin(ang) * off];
      const room = Math.min(best / n * 0.8, size * 0.8);
      const shape = ["slab", "square", "octa", "stepped", "L", "slender"][Math.floor(R() * 6)];
      const glass = GLASS[Math.floor(R() * GLASS.length)], lc = STRIP[Math.floor(R() * STRIP.length)];
      const H = 100 + R() * 110;
      const put = (pts, z, h, extra = {}) => {
        const cl = clip("and", [pts], [p]).filter((x) => Math.abs(area(x)) > 60);
        if (!cl.length) return;
        blds.push({ pts: cl[0].map((q) => [ox + q[0], oy + q[1]]), z, h, down: true, tower: true, glass, lc, key: podY + 0.01 + (k++) * 0.001, s: Math.floor(R() * 1e9), ...extra });
      };
      const w = Math.max(18, room), d = Math.max(16, Math.min(40, size * 0.5));
      if (shape === "slab") put(orientedRect(c, w, d * 0.6, ang), 9, H, { spire: R() < 0.3 });
      else if (shape === "square") put(orientedRect(c, Math.min(w, d), Math.min(w, d), ang), 9, H * 1.1, { spire: R() < 0.3 });
      else if (shape === "octa") put(circle(c, Math.min(w, d) / 2, 8).map((q) => q), 9, H, { spire: R() < 0.6 });
      else if (shape === "slender") { put(orientedRect([c[0] - Math.cos(ang) * w * 0.22, c[1] - Math.sin(ang) * w * 0.22], w * 0.3, d * 0.5, ang), 9, H * 0.9, { spire: false }); put(orientedRect([c[0] + Math.cos(ang) * w * 0.22, c[1] + Math.sin(ang) * w * 0.22], w * 0.3, d * 0.5, ang), 9, H * 0.9, { spire: false }); }
      else if (shape === "L") {
        const Lp = clip("union", [orientedRect(c, w, d * 0.45, ang), orientedRect([c[0] + Math.cos(ang) * w * 0.3 - Math.sin(ang) * d * 0.2, c[1] + Math.sin(ang) * w * 0.3 + Math.cos(ang) * d * 0.2], w * 0.38, d, ang)], []);
        if (Lp.length) put(Lp[0], 9, H * 0.8, { spire: false });
      } else {
        // a stepped tower: each tier narrower and set back, standing on the one below
        let z = 9, ww = w, dd = d;
        const tiers = 2 + Math.floor(R() * 2);
        for (let t = 0; t < tiers; t++) {
          const th = H / tiers * (t === 0 ? 1.2 : 0.9);
          put(orientedRect(c, ww, dd, ang), z, th, { lower: t < tiers - 1, spire: t === tiers - 1 && R() < 0.6 });
          z += th; ww *= 0.72; dd *= 0.72;
        }
      }
    }
  }
}
// an exit ramp: it leaves the highway's outer lane, runs alongside it while it comes down, then turns and becomes
// an ordinary street running to the side street at the tile edge. Returns how far it reaches into the block.
function ramp(g, add, q, ox, oy, vertical) {
  const fx = q.includes("E") ? 1 : -1, fy = q.includes("S") ? 1 : -1;
  // along the highway, then out from it: for a highway running north-south the two are swapped
  const P = vertical ? (a, o) => [M + fx * o, M + fy * a] : (x, y) => [M + fx * x, M + fy * y];
  const c = [P(30, 26), P(78, 26), P(100, 32), P(100, 66)];
  const pts = [];
  for (let k = 0; k <= 40; k++) {
    const t = k / 40, u = 1 - t;
    pts.push([u * u * u * c[0][0] + 3 * u * u * t * c[1][0] + 3 * u * t * t * c[2][0] + t * t * t * c[3][0], u * u * u * c[0][1] + 3 * u * u * t * c[1][1] + 3 * u * t * t * c[2][1] + t * t * t * c[3][1]]);
  }
  const ground = [P(100, 66), P(100, 120)];
  const segs = [];
  for (let k = 0; k < 40; k++) segs.push([pts[k], pts[k + 1], 14 * Math.max(0, 1 - (k + 0.5) / 40)]);
  const line = (a, b, ex = 0) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return `M${f(a[0] - dx / l * ex)},${f(a[1] - dy / l * ex)} L${f(b[0] + dx / l * ex)},${f(b[1] + dy / l * ex)}`;
  };
  // the street at ground level, with its sidewalks, where the ramp has come down
  const gl = Math.hypot(ground[1][0] - ground[0][0], ground[1][1] - ground[0][1]);
  const gd = `M${f(ground[0][0] - (ground[1][0] - ground[0][0]) / gl * 6)},${f(ground[0][1] - (ground[1][1] - ground[0][1]) / gl * 6)} L${f(ground[1][0])},${f(ground[1][1])}`;
  g("walk", `<path d="${gd}" stroke="url(#side)" stroke-width="22" fill="none"/>`);
  g("road", `<path d="${gd}" stroke="url(#asph)" stroke-width="12" fill="none"/>`);
  if (!vertical) g("paint", `<path transform="translate(${f(ground[0][0])},${f(M + fy * 92)}) rotate(${fy > 0 ? 90 : 270})" d="M-6,0 H3 M3,-2.4 L6.5,0 L3,2.4 Z" stroke="#e8e8ee" stroke-width="1" fill="#e8e8ee" opacity=".5"/>`);
  // the ramp coming down: its side walls and shadow, then the deck at each step's height
  let walls = "", rail = "", deck = "", shade = "";
  for (const [a, b, e] of segs) {
    const d = line(a, b, 0.6);
    if (e > 0.5) shade += `<path d="${d}" transform="translate(${f(e * 0.35)},${f(e * 0.55)})" stroke="#000" stroke-width="14" fill="none" opacity=".35"/>`;
    for (let k = 1; k <= 3; k++) walls += `<path d="${d}" transform="translate(${f(-e * 0.18 * k / 4)},${f(-e * 0.52 * k / 4)})" stroke="#2a2c33" stroke-width="14" fill="none"/>`;
    rail += `<path d="${d}" transform="translate(${f(-e * 0.18)},${f(-e * 0.52)})" stroke="#7a7d86" stroke-width="14" fill="none"/>`;
    deck += `<path d="${d}" transform="translate(${f(-e * 0.18)},${f(-e * 0.52)})" stroke="#17191f" stroke-width="10" fill="none"/>`;
  }
  g("shade", shade);
  g("hwy", walls + rail + deck);
  // lamps along the ramp
  for (const k of [10, 28]) { const [x, y] = pts[k]; add("glowLow", `<circle cx="${f(ox + x)}" cy="${f(oy + y)}" r="16" fill="url(#led)"/>`); }
  // the green exit sign over the outer lane, before the ramp splits
  const [sx, sy] = P(4, 24);
  g("hwy", `<g transform="translate(${f(sx - 11 - 2.5)},${f(sy - 7.3 - 5)})"><rect width="22" height="9" rx="1.2" fill="#1f7a3c" stroke="#e8f2ea" stroke-width=".6"/><text x="11" y="6.3" font-size="5" font-weight="800" fill="#fff" text-anchor="middle" font-family="Sora,sans-serif">SALIDA</text></g>`);
  add("glow", `<rect x="${f(ox + sx - 14.5)}" y="${f(oy + sy - 13.3)}" width="24" height="11" rx="3" fill="#3fdc7a" opacity=".22"/>`);
  return pts.concat([ground[1]]);
}

// a fire station or a police station: one building for the whole block, its vehicles in front
function civicBlock(blds, g, add, ox, oy, x0, y0, x1, y1, kind, R) {
  const w = x1 - x0, h = y1 - y0;
  g("court", `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#side)"/>`);
  const bd = h * 0.58;
  blds.push({ pts: rect(ox + x0 + 4, oy + y0 + 4, w - 8, bd - 4), h: kind === "fire" ? 16 : 20, civic: kind, front: [0, 1], s: Math.floor(R() * 1e9) });
  // the apron or the car park in front, toward the street
  const ay = y0 + bd + 2, ah = h - bd - 4;
  g("court", `<rect x="${x0 + 2}" y="${ay}" width="${w - 4}" height="${ah}" fill="#3a3c44"/>`);
  if (kind === "fire") {
    for (let i = 0; i < 3; i++) {
      const cx = x0 + w * (0.2 + i * 0.3), cy = ay + ah / 2;
      g("court", `<rect x="${f(cx - 6)}" y="${ay}" width="12" height="${ah}" fill="#d9a93a" opacity=".18"/>`);
      if (i < 2) add("cars", `<g transform="translate(${f(ox + cx)},${f(oy + cy)}) rotate(90)"><rect x="-11" y="-4.2" width="22" height="8.4" rx="1.4" fill="#c4222a"/><rect x="-9" y="-3" width="13" height="6" fill="#e9e9ee" opacity=".85"/><rect x="5.5" y="-3.6" width="4.5" height="7.2" rx="1" fill="#8e1218"/></g>`);
    }
    add("cores", `<circle cx="${f(ox + x0 + w * 0.2)}" cy="${f(oy + ay + ah / 2 - 7)}" r="1.4" fill="#ff3030" class="blink"/>`);
    add("glowLow", `<rect x="${f(ox + x0 + 2)}" y="${f(oy + ay)}" width="${f(w - 4)}" height="${f(ah)}" fill="#ffb35c" opacity=".16"/>`);
  } else {
    for (let i = 0; i < 4; i++) {
      const cx = x0 + 10 + i * (w - 20) / 3, cy = ay + ah / 2;
      add("cars", `<g transform="translate(${f(ox + cx)},${f(oy + cy)}) rotate(90)"><rect x="-6.5" y="-3.2" width="13" height="6.4" rx="1.6" fill="#f0f2f6"/><rect x="-2.6" y="-3.2" width="5" height="6.4" fill="#1d3f8a"/><rect x="-1" y="-2.6" width="2" height="2.4" fill="#2e6bff"/><rect x="-1" y=".2" width="2" height="2.4" fill="#ff3030"/></g>`);
      if (i % 2 === 0) add("glow", `<circle cx="${f(ox + cx)}" cy="${f(oy + cy)}" r="9" fill="#3b6dff" class="blink" opacity=".5" style="animation-delay:${i * 0.4}s"/>`);
    }
    add("glowLow", `<rect x="${f(ox + x0 + 2)}" y="${f(oy + ay)}" width="${f(w - 4)}" height="${f(ah)}" fill="#cfe4ff" opacity=".12"/>`);
  }
}

// a city park the size of two by two blocks: stone paving, lawns inside low curbs, trees to scale,
// benches along the paths, warm lamps, a fountain and a small café
function park(add, ox, oy, b, R) {
  const xs = b.map((p) => p[0]), ys = b.map((p) => p[1]);
  const X = ox + Math.min(...xs), Y = oy + Math.min(...ys), W = Math.max(...xs) - Math.min(...xs), H = Math.max(...ys) - Math.min(...ys);
  add("court", `<rect x="${f(X)}" y="${f(Y)}" width="${f(W)}" height="${f(H)}" fill="url(#stone)"/>`);
  const cx = X + W / 2, cy = Y + H / 2, path = 9;
  const lawns = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const lw = W / 2 - path - 12, lh = H / 2 - path - 12;
    const lx = sx < 0 ? X + 10 : cx + path + 2, ly = sy < 0 ? Y + 10 : cy + path + 2;
    lawns.push([lx, ly, lw, lh]);
    add("court", `<path d="M${f(lx)},${f(ly + 8)} q0,-8 8,-8 h${f(lw - 16)} q8,0 8,8 v${f(lh - 16)} q0,8 -8,8 h${f(-(lw - 16))} q-8,0 -8,-8 z" fill="url(#grass)" stroke="#6b6e76" stroke-width="1.4"/>`);
  }
  add("court", `<circle cx="${f(cx)}" cy="${f(cy)}" r="22" fill="url(#stone)"/><circle cx="${f(cx)}" cy="${f(cy)}" r="15" fill="#7b7f88"/><circle cx="${f(cx)}" cy="${f(cy)}" r="12.5" fill="#1d6f98"/><circle cx="${f(cx)}" cy="${f(cy)}" r="4" fill="#c9f3ff" class="spray"/>`);
  add("glowLow", `<circle cx="${f(cx)}" cy="${f(cy)}" r="26" fill="url(#cyanglow)"/>`);
  for (const d of [-70, -42, 42, 70]) for (const sd of [-1, 1]) {
    add("props", `<rect x="${f(cx + d - 3.5)}" y="${f(cy + sd * (path - 1.5) - 0.9)}" width="7" height="1.8" rx=".6" fill="#7a5a3a"/>`);
    add("props", `<rect x="${f(cx + sd * (path - 1.5) - 0.9)}" y="${f(cy + d - 3.5)}" width="1.8" height="7" rx=".6" fill="#7a5a3a"/>`);
  }
  for (const d of [-85, -56, 56, 85]) for (const [x, y] of [[cx + d, cy - path + 2], [cx - path + 2, cy + d]]) {
    add("glowLow", `<circle cx="${f(x)}" cy="${f(y)}" r="13" fill="url(#sodium)"/>`);
    add("props", `<circle cx="${f(x)}" cy="${f(y)}" r=".8" fill="#ffd28a"/>`);
  }
  // trees: crowns about 7 m across (a building lot is 15 to 30), raised above their shadow
  const trees = [];
  for (const [lx, ly, lw, lh] of lawns) for (let k = 0; k < 4; k++) trees.push([lx + 8 + R() * (lw - 16), ly + 8 + R() * (lh - 16), 5 + R() * 2]);
  for (let t = 0.08; t < 1; t += 0.14) { trees.push([X + 4, Y + H * t, 4.5]); trees.push([X + W - 4, Y + H * t, 4.5]); trees.push([X + W * t, Y + 4, 4.5]); trees.push([X + W * t, Y + H - 4, 4.5]); }
  trees.sort((a, c) => a[1] - c[1]);
  let ts = "";
  for (const [x, y, r] of trees) {
    ts += `<ellipse cx="${f(x + 2)}" cy="${f(y + 3)}" rx="${f(r)}" ry="${f(r * 0.8)}" fill="#000" opacity=".4"/><line x1="${f(x)}" y1="${f(y)}" x2="${f(x - 1.1)}" y2="${f(y - 4)}" stroke="#3a2a1e" stroke-width="1.1"/>`;
    ts += `<circle cx="${f(x - 1.3)}" cy="${f(y - 6)}" r="${f(r)}" fill="url(#tree)"/>`;
  }
  add("trees", ts);
  add("props", `<rect x="${f(cx + 26)}" y="${f(cy - 40)}" width="14" height="10" fill="#3a3330"/><rect x="${f(cx + 25)}" y="${f(cy - 43)}" width="16" height="4" fill="#5d4a3e"/>`);
  add("glowLow", `<rect x="${f(cx + 24)}" y="${f(cy - 30)}" width="18" height="6" rx="3" fill="#ffc977" opacity=".35"/>`);
}

// the stadium: a rounded bowl under a translucent roof ring with its trusses, stands full of people,
// the pitch lit by lights along the roof edge, car parks at the corners
function stadium(add, X, Y, W, H, R) {
  add("court", `<rect x="${f(X)}" y="${f(Y)}" width="${f(W)}" height="${f(H)}" fill="url(#plaza)"/>`);
  for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const pw = W * 0.22, ph = H * 0.12, px = X + (cx ? W - pw - 3 : 3), py = Y + (cy ? H - ph - 3 : 3);
    add("court", `<rect x="${f(px)}" y="${f(py)}" width="${f(pw)}" height="${f(ph)}" fill="#2c2e36"/>`);
    for (let r = 0; r < 2; r++) for (let c = 0; c < Math.floor(pw / 8); c++) if (R() < 0.6) add("cars", parked(px + 5 + c * 8, py + 7 + r * (ph - 14), 90, R));
    add("glowLow", `<circle cx="${f(px + pw / 2)}" cy="${f(py + ph / 2)}" r="26" fill="url(#led)"/>`);
  }
  const cx = X + W / 2, cy = Y + H / 2 + 6, bw = W * 0.86, bh = H * 0.8, rr = 34, hgt = 30;
  const ex = -hgt * OX, ey = -hgt * OY;
  const rr2 = (x, y, w, h, r, extra = "") => `<rect x="${f(x - w / 2)}" y="${f(y - h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(r)}" ${extra}/>`;
  let s = rr2(cx + 7, cy + 10, bw, bh, rr, `fill="#000" opacity=".45"`);
  for (let k = 0; k <= 8; k++) s += rr2(cx + ex * k / 8, cy + ey * k / 8, bw, bh, rr, `fill="${k === 8 ? "#30333d" : "#23262e"}"`);
  s += rr2(cx + ex * 0.4, cy + ey * 0.4, bw, bh, rr, `fill="none" stroke="#ffcf8a" stroke-width="1.4" stroke-dasharray="2 7" opacity=".5"`);
  const tx = cx + ex, ty = cy + ey;
  const sw = bw - 8, sh = bh - 8;
  s += rr2(tx, ty, sw, sh, rr - 4, `fill="#3a2630"`);
  s += rr2(tx, ty, sw * 0.86, sh * 0.88, rr - 10, `fill="#2a2f44"`);
  let crowd = "";
  for (let i = 0; i < 520; i++) {
    const an = R() * Math.PI * 2, rad = 0.72 + R() * 0.27;
    const px = tx + Math.cos(an) * sw / 2 * rad, py = ty + Math.sin(an) * sh / 2 * rad;
    if (Math.abs(px - tx) < sw * 0.33 && Math.abs(py - ty) < sh * 0.37) continue;
    crowd += `<rect x="${f(px)}" y="${f(py)}" width=".9" height=".9" fill="${["#e8d6c0", "#c9363e", "#3d6bb9", "#f2f2f2", "#d9a93a"][Math.floor(R() * 5)]}" opacity=".7"/>`;
  }
  s += crowd;
  const pw = sw * 0.62, ph = sh * 0.7, px = tx - pw / 2, py = ty - ph / 2;
  s += `<rect x="${f(px - 5)}" y="${f(py - 5)}" width="${f(pw + 10)}" height="${f(ph + 10)}" fill="#2a5e33"/>`;
  for (let i = 0; i < 10; i++) s += `<rect x="${f(px)}" y="${f(py + i * ph / 10)}" width="${f(pw)}" height="${f(ph / 10 + 0.3)}" fill="${i % 2 ? "#2f6a38" : "#35753e"}"/>`;
  s += `<g stroke="#e6f2e6" stroke-width=".8" fill="none" opacity=".8"><rect x="${f(px)}" y="${f(py)}" width="${f(pw)}" height="${f(ph)}"/><line x1="${f(px)}" y1="${f(py + ph / 2)}" x2="${f(px + pw)}" y2="${f(py + ph / 2)}"/><circle cx="${f(px + pw / 2)}" cy="${f(py + ph / 2)}" r="${f(pw * 0.13)}"/>
    <rect x="${f(px + pw * 0.2)}" y="${f(py)}" width="${f(pw * 0.6)}" height="${f(ph * 0.15)}"/><rect x="${f(px + pw * 0.2)}" y="${f(py + ph * 0.85)}" width="${f(pw * 0.6)}" height="${f(ph * 0.15)}"/></g>`;
  const ow = bw, oh = bh, iw = sw * 0.7, ih = sh * 0.76;
  s += `<path d="M${f(tx - ow / 2 + rr)},${f(ty - oh / 2)} h${f(ow - 2 * rr)} a${rr},${rr} 0 0 1 ${rr},${rr} v${f(oh - 2 * rr)} a${rr},${rr} 0 0 1 ${-rr},${rr} h${f(-(ow - 2 * rr))} a${rr},${rr} 0 0 1 ${-rr},${-rr} v${f(-(oh - 2 * rr))} a${rr},${rr} 0 0 1 ${rr},${-rr} z
    M${f(tx - iw / 2 + 20)},${f(ty - ih / 2)} a20,20 0 0 0 -20,20 v${f(ih - 40)} a20,20 0 0 0 20,20 h${f(iw - 40)} a20,20 0 0 0 20,-20 v${f(-(ih - 40))} a20,20 0 0 0 -20,-20 z" fill="#aeb5c2" fill-rule="evenodd" opacity=".55"/>`;
  let truss = "";
  for (let i = 0; i < 36; i++) {
    const an = i / 36 * Math.PI * 2, c = Math.cos(an), sn = Math.sin(an);
    truss += `M${f(tx + c * iw / 2)},${f(ty + sn * ih / 2)} L${f(tx + c * ow / 2 * 0.98)},${f(ty + sn * oh / 2 * 0.98)} `;
  }
  s += `<path d="${truss}" stroke="#e3e7ee" stroke-width=".5" opacity=".35"/>`;
  s += rr2(tx, ty, iw, ih, 20, `fill="none" stroke="#e3e7ee" stroke-width="1.2" opacity=".6"`);
  add("stad", s);
  let lights = "";
  for (let i = 0; i < 28; i++) { const an = i / 28 * Math.PI * 2; lights += `<circle cx="${f(tx + Math.cos(an) * iw / 2)}" cy="${f(ty + Math.sin(an) * ih / 2)}" r=".9" fill="#ffffff"/>`; }
  add("cores", lights);
  add("glow", `<rect x="${f(px - 8)}" y="${f(py - 8)}" width="${f(pw + 16)}" height="${f(ph + 16)}" rx="20" fill="#eef8ea" opacity=".16"/>`);
}

// buildings of any footprint, seen from the south and a little to the east: the roof is the footprint lifted
// up and to the left; every wall that faces the viewer shows its floors of windows, shops lit on the street side
function drawBuildings(blds, add) {
  const pj = (p, h) => [p[0] - h * OX, p[1] - h * OY];
  for (const b of blds) b.k = b.key ?? Math.max(...b.pts.map((p) => p[1]));
  blds.sort((a, b) => a.k - b.k);
  const PAL = { down: ["#1f2a3d", "#22303f", "#262a3a", "#1d2b36", "#2b2738"], low: ["#5a3a32", "#4d4f57", "#2b3a4a", "#6a6560", "#553f36", "#3f454e"] };
  const MAT = ["brick", "concrete", "glass", "render", "brick", "concrete"];
  for (const b of blds) {
    const R = rng(b.s), pi0 = Math.floor(R() * (b.down ? 5 : 6)), pi = b.pal ?? pi0;
    const civ = b.civic, base = civ ? (civ === "fire" ? "#7a2a24" : "#2c3a52") : b.tower ? b.glass || "#1c3346" : (b.down ? PAL.down : PAL.low)[pi];

    const OLD = ["#5e4434", "#6b5440", "#56402f", "#73604a", "#604838"];
    const mat = b.down || civ || b.old || b.ind ? "" : MAT[pi];
    const baseOld = b.old ? OLD[Math.floor(R() * OLD.length)] : null;
    const wall = b.ind ? ["#4a4d55", "#55585f", "#3f454c"][pi % 3] : baseOld || base;
    // a tier of a stepped tower starts up in the air, on top of the one below
    const z = b.z || 0, A = area(b.pts), B = z ? b.pts.map((p) => pj(p, z)) : b.pts, Rf = b.pts.map((p) => pj(p, z + b.h));
    let s = "";
    const style = b.tower ? "tower" : b.podium ? "podium" : civ ? "civic" : b.down ? (R() < 0.45 ? "bands" : "grid") : "grid";
    const floorH = b.down ? 5 : 4.4;
    // the walls that face the viewer, darker the more they turn away from the south
    const faces = [];
    for (let i = 0; i < B.length; i++) {
      const j = (i + 1) % B.length, dx = B[j][0] - B[i][0], dy = B[j][1] - B[i][1], l = Math.hypot(dx, dy);
      if (l < 0.5) continue;
      const n = A > 0 ? [dy / l, -dx / l] : [-dy / l, dx / l];
      if (n[0] * OX + n[1] * OY <= 0.02) continue;
      faces.push({ i, j, n, l });
    }
    for (const { i, j, n, l } of faces) {
      const lum = (0.6 + 0.4 * Math.max(0, n[1])).toFixed(2);
      s += `<polygon points="${pt(B[i])} ${pt(B[j])} ${pt(Rf[j])} ${pt(Rf[i])}" fill="${wall}" style="filter:brightness(${lum})"/>`;
      const at = (u, v) => lerp(lerp(B[i], B[j], u), lerp(Rf[i], Rf[j], u), v);
      const quad = (u0, u1, v0, v1) => `M${pt(at(u0, v0))}L${pt(at(u1, v0))}L${pt(at(u1, v1))}L${pt(at(u0, v1))}Z`;
      if (mat === "brick" || mat === "render") {
        let ln = ""; const nn = Math.floor(b.h / 2.2);
        for (let r = 1; r < nn; r++) { const v = r / nn; ln += `M${pt(lerp(B[i], Rf[i], v))}L${pt(lerp(B[j], Rf[j], v))}`; }
        s += `<path d="${ln}" stroke="${mat === "brick" ? "#2a1a16" : "#00000022"}" stroke-width=".35" opacity=".5"/>`;
      }
      const front = b.front && n[0] * b.front[0] + n[1] * b.front[1] > 0.8;
      if (civ) {
        if (front && civ === "fire") for (let k = 0; k < 3; k++) { const u0 = 0.08 + k * 0.3; s += `<path d="${quad(u0, u0 + 0.24, 0, 0.62)}" fill="#ffd08a" opacity=".85"/>`; }
        else if (front) { s += `<path d="${quad(0.05, 0.95, 0.1, 0.45)}" fill="#cfe2ff" opacity=".7"/><path d="${quad(0.3, 0.7, 0.62, 0.85)}" fill="#2e6bff"/>`; add("glow", `<path d="${quad(0.28, 0.72, 0.58, 0.9)}" fill="#3b6dff" opacity=".5"/>`); }
        continue;
      }
      const floors = Math.max(1, Math.floor(b.h / floorH)), cols = Math.max(1, Math.floor(l / (b.down ? 4.5 : 5)));
      let warm = "", cool = "", dark = "", shop = "";
      for (let r = 0; r < floors; r++) {
        const v0 = (r + 0.26) / floors, v1 = (r + 0.74) / floors;
        if (r === 0 && !b.tower && (b.podium || front)) { shop += quad(0.06, 0.94, 0.1, 0.85 / floors); continue; }
        if (style === "tower") { for (let c = 0; c < 7; c++) { const q = quad((c + 0.35) / 7, (c + 0.65) / 7, v0, v1); if ((r + c) % 3) cool += q; else warm += q; } continue; }
        if (style === "bands") { const q = quad(0.04, 0.96, v0, v1); if (R() < 0.35) cool += q; else dark += q; continue; }
        if (style === "podium") continue;
        for (let c = 0; c < cols; c++) {
          const q = quad((c + 0.22) / cols, (c + 0.78) / cols, v0, v1), x = R();
          const lit = b.down ? 0.34 : b.ind ? 0.06 : b.old ? 0.32 : mat === "glass" ? 0.3 : 0.22;
          if (x < lit) warm += q; else if (x < lit + (b.down || mat === "glass" ? 0.12 : 0.04)) cool += q; else dark += q;
        }
      }
      if (dark) s += `<path d="${dark}" fill="#0b0e16" opacity=".75"/>`;
      if (warm) s += `<path d="${warm}" fill="#ffcf7a"/>`;
      if (cool) s += `<path d="${cool}" fill="${b.down ? "#9fdcff" : "#8fa6ff"}" opacity=".9"/>`;
      if (shop) s += `<path d="${shop}" fill="${["#ffd99a", "#ffe9c4", "#bfe9ff", "#ffb3d9"][Math.floor(R() * 4)]}" opacity=".85"/>`;
    }
    // shop light on the sidewalk in front
    if (!b.tower && !civ && b.front && R() < 0.6) {
      const col = ["#ffcf8a", "#ffe6c0", "#bfe6ff", "#ffb8dc"][Math.floor(R() * 4)];
      const c = centroid(B), e = [c[0] + b.front[0] * 14, c[1] + b.front[1] * 14];
      add("glowLow", `<circle cx="${f(e[0])}" cy="${f(e[1])}" r="7" fill="${col}" opacity=".2"/>`);
    }
    // the roof
    const c = centroid(Rf), inner = Rf.map((p) => lerp(p, c, 0.12));
    if (b.ind) {
      // a warehouse roof: corrugated metal with rows of skylights
      s += `<polygon points="${poly(Rf)}" fill="#5c6068"/>`;
      let sk = ""; for (let k = 1; k < 5; k++) { const a = lerp(Rf[0], Rf[Rf.length - 1], k / 5), b2 = lerp(Rf[1 % Rf.length], Rf[2 % Rf.length], k / 5); sk += `M${pt(lerp(a, b2, 0.1))}L${pt(lerp(a, b2, 0.9))}`; }
      s += `<path d="${sk}" stroke="#a9c6d6" stroke-width="1.4" opacity=".35"/>`;
      add("bld", s);
      continue;
    }
    if (b.old) {
      // a tiled roof in terracotta; one roof in many carries a dome
      const rc = ["#3a221b", "#43281f", "#33221d", "#3b322d", "#462c22", "#2f2724"][Math.floor(R() * 6)];
      s += `<polygon points="${poly(Rf)}" fill="${rc}"/><polygon points="${poly(inner)}" fill="url(#tiles)" opacity="${(0.15 + R() * 0.3).toFixed(2)}"/>`;
      if (R() < 0.07 && Math.abs(A) > 250) { const r = Math.max(9, Math.sqrt(Math.abs(A)) * 0.42); s += `<ellipse cx="${f(c[0])}" cy="${f(c[1] - r * 0.35)}" rx="${f(r)}" ry="${f(r * 0.9)}" fill="#6d6a63"/><ellipse cx="${f(c[0] - r * 0.25)}" cy="${f(c[1] - r * 0.6)}" rx="${f(r * 0.45)}" ry="${f(r * 0.35)}" fill="#8f8b82"/><circle cx="${f(c[0])}" cy="${f(c[1] - r * 1.2)}" r="${f(r * 0.18)}" fill="#c9bfa8"/>`; add("glow", `<ellipse cx="${f(c[0])}" cy="${f(c[1])}" rx="${f(r * 1.4)}" ry="${f(r * 1.2)}" fill="#ffcf8a" opacity=".2"/>`); }
      add("bld", s);
      continue;
    }
    s += `<polygon points="${poly(Rf)}" fill="${base}" style="filter:brightness(1.5)"/><polygon points="${poly(inner)}" fill="${base}" style="filter:brightness(1.18)"/>`;
    // the top edges of the walls you see, for light strips
    const topEdge = faces.length ? faces.map(({ i, j }) => `M${pt(Rf[i])}L${pt(Rf[j])}`).join("") : "";
    if (civ) {
      s += `<text x="${f(c[0])}" y="${f(c[1] + 2.5)}" font-size="7" font-weight="800" fill="#f2f2f2" opacity=".85" text-anchor="middle" font-family="Sora,sans-serif">${civ === "fire" ? "BOMBEROS" : "POLICÍA"}</text>`;
    } else if (b.tower) {
      // a glass tower: a light strip along its top edges; the top tier may carry a spire with a red beacon
      const lc = b.lc || "#3ff0ff";
      s += `<path d="${topEdge}" fill="none" stroke="${lc}" stroke-width="1.3"/>`;
      add("glow", `<path d="${topEdge}" fill="none" stroke="${lc}" stroke-width="2.4" opacity=".4"/>`);
      if (b.spire !== false && !b.lower) {
        const tp = pj(centroid(b.pts), z + b.h + (b.spireH || 40));
        s += `<line x1="${f(c[0])}" y1="${f(c[1])}" x2="${f(tp[0])}" y2="${f(tp[1])}" stroke="#d7dbe6" stroke-width="1.6"/>`;
        add("glow", `<circle cx="${f(tp[0])}" cy="${f(tp[1])}" r="8" fill="#ff2d2d" class="blink" opacity=".7"/>`);
        add("cores", `<circle cx="${f(tp[0])}" cy="${f(tp[1])}" r="2" fill="#ff4040" class="blink"/>`);
      }
    } else if (b.podium) {
      s += `<polygon points="${poly(inner)}" fill="url(#plaza)" opacity=".8"/>`;
    } else if (b.down) {
      const size = Math.sqrt(Math.abs(A));
      if (b.h > 100 && size > 30 && R() < 0.6) {
        s += `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="8" fill="#2e3444" stroke="#e9e9ef" stroke-width="1.1"/><text x="${f(c[0])}" y="${f(c[1] + 3)}" font-size="8" font-weight="800" fill="#e9e9ef" text-anchor="middle" font-family="Sora,sans-serif">H</text>`;
      } else {
        const tp = pj(lerp(centroid(B), B[1], 0.3), b.h + 22), a0 = lerp(c, Rf[1], 0.3);
        s += `<line x1="${f(a0[0])}" y1="${f(a0[1])}" x2="${f(tp[0])}" y2="${f(tp[1])}" stroke="#b9bcc6" stroke-width="1"/>`;
        add("cores", `<circle cx="${f(tp[0])}" cy="${f(tp[1])}" r="1.7" fill="#ff2d2d" class="blink" style="animation-delay:${(R() * 1.6).toFixed(2)}s"/>`);
      }
      if (R() < 0.2 && topEdge) {
        const cc = ["#3ff0ff", "#ff4fd8", "#ffd27a"][Math.floor(R() * 3)];
        s += `<path d="${topEdge}" fill="none" stroke="${cc}" stroke-width="1.1"/>`;
        add("glow", `<path d="${topEdge}" fill="none" stroke="${cc}" stroke-width="2.2" opacity=".4"/>`);
      }
    } else if (b.plain) {
      s += `<rect x="${f(c[0] - 2.5)}" y="${f(c[1] - 2)}" width="5" height="4" fill="#5f6570"/>`;
    } else if (R() < 0.3) {
      const kind = R(), q = inner.map((p) => lerp(p, c, 0.18));
      if (kind < 0.6) {
        s += `<polygon points="${poly(q)}" fill="#5b4636"/>`;
        for (let k = 0; k < 5; k++) { const p = lerp(q[0], q[1 % q.length], (k + 0.5) / 5); add("cores", `<circle cx="${f(p[0])}" cy="${f(p[1] + 1)}" r=".6" fill="#ffe2a0"/>`); }
        add("glow", `<polygon points="${poly(q)}" fill="#ffc977" opacity=".18"/>`);
      } else if (kind < 0.94) s += `<polygon points="${poly(q)}" fill="#22402c"/>`;
      else { const pq = q.map((p) => lerp(p, c, 0.25)); s += `<polygon points="${poly(q)}" fill="#8b8f98"/><polygon points="${poly(pq)}" fill="#2ec7e6"/>`; add("glow", `<polygon points="${poly(pq)}" fill="#4fe3ff" opacity=".45"/>`); }
    } else {
      for (let k = 0; k < 1 + Math.floor(R() * 2); k++) {
        const p = lerp(c, inner[Math.floor(R() * inner.length)], 0.2 + R() * 0.5);
        s += R() < 0.4 ? `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="2.4" fill="#6d5f55" stroke="#2a2422" stroke-width=".6"/>` : `<rect x="${f(p[0] - 2.2)}" y="${f(p[1] - 1.8)}" width="4.4" height="3.6" fill="#5f6570" stroke="#2a2d33" stroke-width=".5"/>`;
      }
    }
    // tall buildings stand into the mist
    if (z + b.h > 45 && faces.length) {
      const hz = faces.map(({ i, j }) => `<polygon points="${pt(B[i])} ${pt(B[j])} ${pt(Rf[j])} ${pt(Rf[i])}" fill="url(#mist)"/>`).join("") + `<polygon points="${poly(Rf)}" fill="#8a9ab6" opacity=".35"/>`;
      s += `<g opacity="${Math.min(0.75, (z + b.h - 30) / 160).toFixed(2)}">${hz}</g>`;
    }
    add("bld", s);
  }
}

function car(x, y, ang, R, kind) {
  if (kind === "truck") return `<g transform="translate(${f(x)},${f(y)}) rotate(${ang})"><path d="M12,-3 L38,-9 L38,9 L12,3 Z" fill="url(#beam)" style="mix-blend-mode:screen"/>
    <rect x="-12" y="-3.6" width="18" height="7.2" rx=".8" fill="#c9ccd3"/><rect x="6.5" y="-3.2" width="5.5" height="6.4" rx="1" fill="${["#b84040", "#3d6bb9", "#e0e0e6"][Math.floor(R() * 3)]}"/>
    <circle cx="12" cy="-2.4" r=".9" fill="#fffbe6"/><circle cx="12" cy="2.4" r=".9" fill="#fffbe6"/><circle cx="-13" cy="0" r="4" fill="url(#tail)"/></g>`;
  if (kind === "bus") return `<g transform="translate(${f(x)},${f(y)}) rotate(${ang})"><path d="M13,-3 L40,-9 L40,9 L13,3 Z" fill="url(#beam)" style="mix-blend-mode:screen"/>
    <rect x="-13" y="-3.8" width="26" height="7.6" rx="1.6" fill="#d8dde3"/><rect x="-11" y="-3.1" width="22" height="6.2" fill="#3a6ea8"/><rect x="-10" y="-2.4" width="20" height="4.8" fill="#fff1c9" opacity=".55"/>
    <circle cx="13" cy="-2.6" r=".9" fill="#fffbe6"/><circle cx="13" cy="2.6" r=".9" fill="#fffbe6"/><circle cx="-14" cy="0" r="4" fill="url(#tail)"/></g>`;
  const pal = kind === "taxi" ? "#f2c230" : ["#b84040", "#3d6bb9", "#d8d8de", "#2b2d36", "#5c6370", "#3f8a6a"][Math.floor(R() * 6)];
  return `<g transform="translate(${f(x)},${f(y)}) rotate(${ang})"><path d="M6,-2.6 L34,-8 L34,8 L6,2.6 Z" fill="url(#beam)" style="mix-blend-mode:screen"/>${kind === "taxi" ? `<rect x="-1" y="-1.2" width="2.4" height="2.4" fill="#fff7c0"/>` : ""}
    <rect x="-6.5" y="-3.2" width="13" height="6.4" rx="1.8" fill="${pal}"/><rect x="-2.4" y="-2.6" width="5.4" height="5.2" rx="1.2" fill="#0e1118" opacity=".75"/>
    <circle cx="6.2" cy="-2.1" r=".9" fill="#fffbe6"/><circle cx="6.2" cy="2.1" r=".9" fill="#fffbe6"/>
    <rect x="-6.9" y="-2.7" width="1" height="1.5" fill="#ff3b3b"/><rect x="-6.9" y="1.2" width="1" height="1.5" fill="#ff3b3b"/>
    <circle cx="-8" cy="0" r="4" fill="url(#tail)"/></g>`;
}
function parked(x, y, ang, R) {
  const pal = ["#7d3b3b", "#2f4f80", "#9a9aa3", "#26282f", "#8a6a2a", "#2f6a52"][Math.floor(R() * 6)];
  return `<g transform="translate(${f(x)},${f(y)}) rotate(${ang})"><rect x="-6" y="-3" width="12" height="6" rx="1.6" fill="${pal}"/><rect x="-2.2" y="-2.4" width="5" height="4.8" rx="1" fill="#0e1118" opacity=".7"/></g>`;
}

const DEFS = `<defs>
  <pattern id="asph" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#14161c"/><circle cx="2" cy="3" r=".5" fill="#1d2027"/><circle cx="6.5" cy="7" r=".45" fill="#1a1c22"/><circle cx="7" cy="1.5" r=".35" fill="#20232b"/></pattern>
  <radialGradient id="sodium"><stop offset="0" stop-color="#ffb24d" stop-opacity=".42"/><stop offset=".55" stop-color="#ff9a3c" stop-opacity=".12"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient>
  <radialGradient id="led"><stop offset="0" stop-color="#eef6ff" stop-opacity=".5"/><stop offset=".5" stop-color="#cfe4ff" stop-opacity=".14"/><stop offset="1" stop-color="#bcd8ff" stop-opacity="0"/></radialGradient>
  <linearGradient id="mist" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6f7f9c" stop-opacity="0"/><stop offset=".6" stop-color="#6f7f9c" stop-opacity=".25"/><stop offset="1" stop-color="#8a9ab6" stop-opacity=".5"/></linearGradient>
  <pattern id="grass" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#244a2e"/><circle cx="1.5" cy="2" r=".6" fill="#25472e"/><circle cx="4.5" cy="4.6" r=".5" fill="#18321f"/></pattern>
  <pattern id="stone" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#5d5953"/><path d="M0,0 H12 M0,6 H12 M0,0 V6 M6,6 V12" stroke="#67635c" stroke-width=".7"/></pattern>
  <radialGradient id="flood"><stop offset="0" stop-color="#ffffff" stop-opacity=".8"/><stop offset=".3" stop-color="#f2ffe0" stop-opacity=".25"/><stop offset="1" stop-color="#e0ffd0" stop-opacity="0"/></radialGradient>
  <radialGradient id="cyanglow"><stop offset="0" stop-color="#8ff0ff" stop-opacity=".55"/><stop offset="1" stop-color="#2bb8ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="tree" cx=".38" cy=".35"><stop offset="0" stop-color="#3d7a4d"/><stop offset=".7" stop-color="#1d4a2f"/><stop offset="1" stop-color="#11301e"/></radialGradient>
  <pattern id="tiles" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="3" fill="#6e3424"/><path d="M0,2.6 H4" stroke="#6e2d1f" stroke-width=".6"/><path d="M2,0 V2.6" stroke="#7d3424" stroke-width=".4"/></pattern>
  <radialGradient id="lamp"><stop offset="0" stop-color="#ffd89a" stop-opacity=".75"/><stop offset=".35" stop-color="#ffb35c" stop-opacity=".25"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
  <radialGradient id="lampcool"><stop offset="0" stop-color="#dff2ff" stop-opacity=".7"/><stop offset="1" stop-color="#8fd0ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="redglow"><stop offset="0" stop-color="#ff5050" stop-opacity=".6"/><stop offset="1" stop-color="#ff2020" stop-opacity="0"/></radialGradient>
  <radialGradient id="tail"><stop offset="0" stop-color="#ff3030" stop-opacity=".7"/><stop offset="1" stop-color="#ff0000" stop-opacity="0"/></radialGradient>
  <linearGradient id="beam" x1="0" x2="1"><stop offset="0" stop-color="#fff1c2" stop-opacity=".35"/><stop offset="1" stop-color="#fff1c2" stop-opacity="0"/></linearGradient>
  <pattern id="side" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#4b4e59"/><path d="M0,0 H6 M0,0 V6" stroke="#555864" stroke-width=".6"/></pattern>
  <pattern id="plaza" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#565a66"/><path d="M0,0 H10 M0,0 V10" stroke="#62666f" stroke-width=".7"/><circle cx="5" cy="5" r=".7" fill="#6c707b"/></pattern>
  <pattern id="patio" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#33353e"/></pattern>
  <filter id="bloom" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="soft"><feGaussianBlur stdDeviation=".55"/></filter>
  <filter id="worn"><feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.2 -.7" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/><feGaussianBlur stdDeviation=".35"/></filter>
  <filter id="fog" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".006" numOctaves="3" seed="8"/><feColorMatrix type="matrix" values="0 0 0 0 .3  0 0 0 0 .37  0 0 0 0 .52  0 0 0 1.2 -.45"/></filter>
  <radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
</defs>`;

export { DEFS, car, parked, cityBlock, downtownBlock, splitBlock, drawBuildings, stadium, park, civicBlock };

// Galaxia: a whole planet surface, generated. Big (4000 x 5000 map units, 25 times the first Aurora map),
// laid out on a grid of 20-unit cells that says what each place is (height, terrace level, biome, water,
// ramps) and where a machine can go. The ground is painted lazily in square tiles, only where the camera looks,
// so a phone never holds the whole planet in memory.
export const W = 4000, H = 5000, C = 20, GW = W / C, GH = H / C, T = 500;

/* ---------- noise ---------- */
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, o = 5) { let t = 0, amp = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += vnoise(x * f, y * f, s + i * 17) * amp; n += amp; amp *= 0.5; f *= 2.03; } return t / n; }
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// biomes
export const B = { ROCK: 0, DUNES: 1, VALLEY: 2, BASALT: 3, ICE: 4, LAVA: 5, HIGH: 6 };
const BCOL = [[118, 100, 80], [172, 134, 88], [52, 92, 58], [60, 55, 52], [196, 214, 222], [46, 32, 27], [138, 122, 102]];
export const WATER = 9, PEAK = 8;   // special levels

/* ---------- the planet ---------- */
export function makePlanet(seed = 11, base = { x: 2000, y: 2650 }) {
  const n = GW * GH, e = new Float32Array(n), m = new Float32Array(n), FL = new Float32Array(n);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = i * C + C / 2, y = j * C + C / 2, k = j * GW + i;
    e[k] = fbm(x / 1100, y / 1100, seed, 5) * 0.75 + fbm(x / 380, y / 380, seed + 50, 3) * 0.25;
    m[k] = fbm(x / 1500 + 9, y / 1500, seed + 99, 4);
    // a flat plateau for the landing zone
    const db = Math.hypot(x - base.x, (y - base.y) * 1.1); FL[k] = Math.max(0, Math.min(1, (480 - db) / 140));
  }
  // terrace thresholds from percentiles, so every planet has the same mix of water, low, high and peaks
  const sorted = Float32Array.from(e).sort(), pc = (p) => sorted[Math.floor(p * (n - 1))];
  const TH = [pc(0.07), pc(0.46), pc(0.74), pc(0.9), pc(0.975)];   // water | L0 | L1 | L2 | L3 | peak
  const mid1 = (TH[1] + TH[2]) / 2;
  for (let k = 0; k < n; k++) if (FL[k]) e[k] = e[k] * (1 - FL[k]) + mid1 * FL[k];
  const levelOf = (v) => v < TH[0] ? WATER : v < TH[1] ? 0 : v < TH[2] ? 1 : v < TH[3] ? 2 : v < TH[4] ? 3 : PEAK;
  const riverAt = (x, y) => Math.abs(fbm(x / 1700 + 3, y / 1700 - 7, seed + 7, 3) - 0.5) < 0.0085 && Math.hypot(x - base.x, y - base.y) > 360;
  const lv = new Uint8Array(n), bio = new Uint8Array(n), ramp = new Uint8Array(n), ford = new Uint8Array(n), river = new Uint8Array(n);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = j * GW + i, x = i * C + C / 2, y = j * C + C / 2;
    let L = levelOf(e[k]);
    if (L <= 1 && riverAt(x, y)) { L = WATER; river[k] = 1; if (vnoise(x / 90, y / 90, seed + 3) > 0.8) ford[k] = 1; }
    lv[k] = L;
    const lat = y / H + (vnoise(x / 400, y / 400, seed + 5) - 0.5) * 0.06;
    if (Math.hypot(x - base.x, y - base.y) < 440) { bio[k] = B.ROCK; continue; }
    bio[k] = lat < 0.13 ? B.ICE : lat > 0.87 ? B.LAVA : L >= 2 && L !== WATER ? (m[k] < 0.45 ? B.BASALT : B.HIGH) : m[k] > 0.6 ? B.VALLEY : m[k] < 0.42 ? B.DUNES : B.ROCK;
  }
  // ramps: patches along terrace edges where a machine can climb one level
  const at = (i, j) => (i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = j * GW + i, L = lv[k]; if (L === WATER || L === PEAK) continue;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = at(i + di, j + dj); if (q < 0) continue; const L2 = lv[q]; if (L2 !== WATER && L2 !== PEAK && Math.abs(L2 - L) === 1 && vnoise(i / 5, j / 5, seed + 11) > 0.74) { ramp[k] = 1; ramp[q] = 1; } }
  }
  // the landing plateau always has three ways down
  const bi = Math.floor(base.x / C), bj = Math.floor(base.y / C);
  for (const [dx, dy] of [[-1, 0.6], [1, 0.3], [0.2, -1]]) for (let r = 19; r < 32; r++) for (let w = -2; w <= 2; w++) { const i = Math.round(bi + dx * r - dy * w), j = Math.round(bj + dy * r + dx * w), q = at(i, j); if (q >= 0 && lv[q] !== WATER && lv[q] !== PEAK) ramp[q] = 1; }
  // per-cell ground colour, blended between cells when painted
  const col = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { const c = BCOL[bio[k]]; col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2]; }
  const P = { seed, e, m, lv, bio, ramp, ford, river, col, TH, levelOf, riverAt, base, at };
  P.passable = (k) => k >= 0 && (lv[k] !== WATER || ford[k]) && lv[k] !== PEAK;
  P.levelAt = (k) => (lv[k] === WATER ? (ford[k] ? 0 : -1) : lv[k]);
  P.step = (a, b) => { if (!P.passable(a) || !P.passable(b)) return false; const d = Math.abs(P.levelAt(a) - P.levelAt(b)); return d === 0 || (d === 1 && (ramp[a] || ramp[b])); };
  // what can be reached from the base
  const reach = new Uint8Array(n), q = [bj * GW + bi]; reach[q[0]] = 1;
  while (q.length) { const k = q.pop(), i = k % GW, j = (k / GW) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const z = at(i + di, j + dj); if (z >= 0 && !reach[z] && P.step(k, z)) { reach[z] = 1; q.push(z); } } }
  P.reach = reach;
  P.deposits = placeDeposits(P);
  P.nests = placeNests(P);
  return P;
}

/* ---------- deposits: small and close to start, rich and far to expand ---------- */
function placeDeposits(P) {
  const R = rng(P.seed + 300), { base, reach, lv, bio } = P, out = [];
  const cellsBy = (test) => { const r = []; for (let k = 0; k < reach.length; k++) if (reach[k] && test(k)) r.push(k); return r; };
  const xy = (k) => [(k % GW) * C + C / 2, ((k / GW) | 0) * C + C / 2];
  const dist = (k) => { const [x, y] = xy(k); return Math.hypot(x - base.x, y - base.y); };
  const far = (x, y, d) => out.every((o) => Math.hypot(o.x - x, o.y - y) > d);
  const put = (mat, n, dmin, dmax, test, extra = {}) => {
    const pool = cellsBy((k) => { const d = dist(k); return d > dmin && d < dmax && lv[k] !== 9 && test(k); });
    for (let t = 0, done = 0; t < 400 && done < n && pool.length; t++) {
      const k = pool[Math.floor(R() * pool.length)], [x, y] = xy(k);
      if (!far(x, y, extra.gap || 220)) continue;
      out.push({ mat, x, y, r: (extra.r || 34) * 1.25, deep: !!extra.deep, rich: !!extra.rich, pile: 0 }); done++;
    }
  };
  const any = () => true, notIce = (k) => bio[k] !== 4 && bio[k] !== 5;
  // starting ring
  put("hierro", 2, 300, 560, notIce, { gap: 220, r: 44 }); put("cobre", 1, 320, 620, notIce, { gap: 220, r: 38 });
  put("alimentos", 1, 420, 1100, (k) => bio[k] === 2, { r: 90, gap: 200 }); put("combustible", 1, 360, 800, notIce, { r: 18, gap: 200 });
  put("silicio", 1, 420, 900, notIce, { r: 40 });
  // the middle distance
  put("hierro", 3, 600, 1500, notIce); put("cobre", 2, 600, 1600, notIce); put("silicio", 2, 600, 1800, (k) => bio[k] === 1 || bio[k] === 0);
  put("titanio", 2, 500, 1600, (k) => lv[k] >= 2); put("combustible", 3, 500, 1800, any, { r: 16, gap: 160 }); put("alimentos", 2, 700, 2200, (k) => bio[k] === 2, { r: 90, gap: 400 });
  // far and rich: what makes expanding worth it
  put("iridio", 3, 900, 3000, (k) => lv[k] >= 2 || bio[k] === 4, { deep: true, r: 26 }); put("plasma", 3, 1200, 3500, (k) => bio[k] === 5 || bio[k] === 3, { deep: true, r: 24 });
  put("titanio", 2, 1500, 3500, (k) => lv[k] >= 2, { rich: true, r: 44 }); put("hierro", 3, 1600, 3800, notIce, { rich: true, r: 46 }); put("silicio", 2, 1600, 3800, any, { rich: true, r: 44 });
  return out;
}
function placeNests(P) {
  const R = rng(P.seed + 500), out = [];
  for (let t = 0; t < 2000 && out.length < 5; t++) {
    const x = 150 + R() * (W - 300), y = 150 + R() * (H - 300), k = P.at(Math.floor(x / C), Math.floor(y / C));
    if (!P.reach[k] || Math.hypot(x - P.base.x, y - P.base.y) < 1700 || out.some((o) => Math.hypot(o.x - x, o.y - y) < 1200)) continue;
    out.push({ x, y });
  }
  return out;
}

/* ---------- finding a way: A* over the cells ---------- */
export function findPath(P, x0, y0, x1, y1) {
  const s = P.at(Math.floor(x0 / C), Math.floor(y0 / C));
  let g = P.at(Math.floor(x1 / C), Math.floor(y1 / C));
  if (s < 0 || g < 0) return null;
  // a goal that can't be stood on: the nearest cell that can, around it
  if (!P.passable(g)) { let best = -1, bd = 1e9; const gi = g % GW, gj = (g / GW) | 0; for (let r = 1; r < 6 && best < 0; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const q = P.at(gi + di, gj + dj); if (q >= 0 && P.passable(q) && P.reach[q] === P.reach[s]) { const d = di * di + dj * dj; if (d < bd) { bd = d; best = q; } } } if (best < 0) return null; g = best; }
  const n = GW * GH, gs = new Float32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), closed = new Uint8Array(n);
  const gi = g % GW, gj = (g / GW) | 0, hz = (k) => { const dx = Math.abs(k % GW - gi), dy = Math.abs(((k / GW) | 0) - gj); return (dx + dy) + (1.414 - 2) * Math.min(dx, dy); };
  const heap = [], push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
  gs[s] = 0; push(s, hz(s));
  let it = 0;
  while (heap.length && it++ < 60000) {
    const k = pop(); if (k === g) break; if (closed[k]) continue; closed[k] = 1;
    const i = k % GW, j = (k / GW) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const q = P.at(i + di, j + dj); if (q < 0 || closed[q] || !P.step(k, q)) continue;
      if (di && dj && (!P.step(k, P.at(i + di, j)) || !P.step(k, P.at(i, j + dj)))) continue;
      const ng = gs[k] + (di && dj ? 1.414 : 1);
      if (ng < gs[q]) { gs[q] = ng; from[q] = k; push(q, ng + hz(q)); }
    }
  }
  if (from[g] < 0 && g !== s) return null;
  // walk back, then keep only the turns (a straight run is one segment)
  const cells = []; for (let k = g; k >= 0 && k !== s; k = from[k]) cells.push(k); cells.reverse();
  const pts = [], cx = (k) => (k % GW) * C + C / 2, cy = (k) => ((k / GW) | 0) * C + C / 2;
  let pd = null;
  for (let i = 0; i < cells.length; i++) { const k = cells[i], nx = cells[i + 1]; const d = nx !== undefined ? (nx - k) : null; if (d !== pd || nx === undefined) pts.push([cx(k), cy(k)]); pd = d; }
  if (pts.length) { const lastCell = cells[cells.length - 1]; if (lastCell === P.at(Math.floor(x1 / C), Math.floor(y1 / C))) pts[pts.length - 1] = [x1, y1]; }
  return pts;
}

/* ---------- painting a tile of ground ---------- */
let TEX = null;
function tex() { if (TEX) return TEX; const N = 256; TEX = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) TEX[j * N + i] = fbm(i / 18, j / 18, 77, 4); return TEX; }
const texAt = (x, y) => { const t = tex(), i = ((Math.floor(x) % 256) + 256) % 256, j = ((Math.floor(y) % 256) + 256) % 256; return t[j * 256 + i]; };

export function renderTile(P, tx, ty, ps) {
  const S = Math.round(T * ps), cv = document.createElement("canvas"); cv.width = S; cv.height = S;
  const ctx = cv.getContext("2d"), img = ctx.createImageData(S, S), D = img.data;
  const { e, col, lv, ramp, ford, TH, bio } = P;
  // bilinear sample of the height and ground colour between cell centres
  const samp = (x, y, out) => {
    const fx = x / C - 0.5, fy = y / C - 0.5, i = Math.max(0, Math.min(GW - 2, Math.floor(fx))), j = Math.max(0, Math.min(GH - 2, Math.floor(fy))), u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fy - j));
    const k = j * GW + i, a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, d = u * v;
    const h = e[k] * a + e[k + 1] * b + e[k + GW] * c + e[k + GW + 1] * d;
    if (out) for (let z = 0; z < 3; z++) out[z] = col[k * 3 + z] * a + col[(k + 1) * 3 + z] * b + col[(k + GW) * 3 + z] * c + col[(k + GW + 1) * 3 + z] * d;
    return h;
  };
  const LV = (h, x, y) => { const v = h + (texAt(x * 1.7, y * 1.7) - 0.5) * 0.012; return v < TH[0] ? -1 : v < TH[1] ? 0 : v < TH[2] ? 1 : v < TH[3] ? 2 : v < TH[4] ? 3 : 4; };
  const cellK = (x, y) => P.at(Math.floor(x / C), Math.floor(y / C));
  const rgb = [0, 0, 0], FH = 24;
  const x0 = tx * T, y0 = ty * T;
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const x = x0 + px / ps, y = y0 + py / ps, h = samp(x, y, rgb), L = LV(h, x, y), k = cellK(x, y);
    let r = rgb[0], g = rgb[1], b = rgb[2];
    const t = texAt(x, y), t2 = texAt(x * 3.1 + 40, y * 3.1);
    const isRiver = (L === 0 || L === 1) && P.riverAt(x, y);
    if (L === -1 || isRiver) {
      // water: deep in the middle, lighter at the edges; fords show their stones
      const deep = isRiver ? 0.55 : Math.max(0, Math.min(1, (TH[0] - h) * 40));
      r = 18 + 22 * (1 - deep); g = 52 + 50 * (1 - deep); b = 74 + 40 * (1 - deep);
      const wav = Math.sin((x * 0.6 + y * 0.3) * 0.12 + t * 9) * 0.5 + 0.5; r += wav * 10; g += wav * 14; b += wav * 16;
      if (k >= 0 && ford[k]) { r = r * 0.6 + 120 * 0.4; g = g * 0.6 + 110 * 0.4; b = b * 0.6 + 96 * 0.4; if (t2 > 0.58) { r += 26; g += 22; b += 18; } }
    } else {
      // terraces: higher is lighter; the light from the top left
      const shade = 0.72 + 0.12 * L + (samp(x - 8, y - 8) - samp(x + 8, y + 8)) * 16;
      r *= shade; g *= shade; b *= shade;
      // ground texture by biome
      const bi = k >= 0 ? bio[k] : 0;
      let n = (t - 0.5) * 34 + (t2 - 0.5) * 16;
      if (bi === B.DUNES) n += Math.sin((x * 0.8 + y * 0.45) * 0.09 + t * 7) * 12;
      if (bi === B.VALLEY) { n += (t2 > 0.6 ? 18 : t2 < 0.35 ? -14 : 0); g += 6; }
      if (bi === B.ICE) { n *= 0.5; if (Math.abs(texAt(x * 0.6, y * 0.6) - 0.5) < 0.012) { r -= 70; g -= 50; b -= 30; } }
      if (bi === B.LAVA && Math.abs(texAt(x * 0.5 + 9, y * 0.5) - 0.5) < 0.016) { r = 255; g = 110 + t * 60; b = 30; n = 0; }
      if (bi === B.BASALT && t2 > 0.62) n -= 18;
      r += n; g += n; b += n;
      // a cliff face below higher ground: strata, darker; a ramp is a lighter sloped road
      const Lu = LV(samp(x, y - FH), x, y - FH);
      if (Lu > L && Lu !== 4) {
        if (k >= 0 && ramp[k]) { r = r * 0.8 + 150 * 0.2 + (Math.floor(y / 3) % 2 ? 8 : -8); g = g * 0.8 + 132 * 0.2; b = b * 0.8 + 110 * 0.2; }
        else { const band = (Math.floor(y / 3.2) % 3) * 10, dk = (y % FH) / FH; r = (70 + band + t * 24) * (1 - dk * .35); g = (56 + band + t * 18) * (1 - dk * .35); b = (44 + band + t * 14) * (1 - dk * .35); }
      } else if (LV(samp(x, y - FH - 18), x, y - FH - 18) > L) { r *= 0.62; g *= 0.62; b *= 0.66; }
      // the rim of a terrace catches the light
      if (LV(samp(x, y + 3), x, y + 3) < L) { r += 55; g += 48; b += 36; }
      if (L === 4) { const sn = y < H * 0.2 ? 1 : 0; r = 70 + t * 50 + sn * 120; g = 64 + t * 46 + sn * 130; b = 60 + t * 40 + sn * 140; }
    }
    const o = (py * S + px) * 4; D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // rocks and plants, seeded by tile
  const R = rng(P.seed * 31 + tx * 977 + ty * 131);
  ctx.save(); ctx.scale(ps, ps); ctx.translate(-x0, -y0);
  for (let i = 0; i < 46; i++) {
    const x = x0 + R() * T, y = y0 + R() * T, k = cellK(x, y); if (k < 0 || !P.passable(k) || lv[k] === WATER) continue;
    const bi = bio[k];
    if (bi === B.VALLEY) {
      // a rosette of blade leaves
      const L = 3 + R() * 5; ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(x + 1.5, y + 1.5, L, L * 0.6, 0, 0, 7); ctx.fill();
      for (let q = 0; q < 7; q++) { const a = q / 7 * 6.283 + R(); ctx.fillStyle = Math.cos(a + 2.36) > 0 ? "#6ad08a" : "#1f5a3a"; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a + 0.3) * L * 0.7, y + Math.sin(a + 0.3) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L * 0.75); ctx.quadraticCurveTo(x + Math.cos(a - 0.3) * L * 0.7, y + Math.sin(a - 0.3) * L * 0.5, x, y); ctx.fill(); }
      continue;
    }
    // a rock: shadow, a dark side and a lit top
    const rr = 3 + R() * (bi === B.BASALT || bi === B.HIGH ? 9 : 6), pts = Array.from({ length: 7 }, (_, q) => { const a = q / 7 * 6.283 + R() * 0.5, kk = rr * (0.7 + R() * 0.5); return [x + Math.cos(a) * kk, y + Math.sin(a) * kk * 0.75]; });
    const top = bi === B.ICE ? ["#e8f4f8", "#9ab8c8"] : bi === B.LAVA || bi === B.BASALT ? ["#5a524c", "#2a2420"] : bi === B.DUNES ? ["#c8a878", "#7a5a38"] : ["#9a8a74", "#4e4438"];
    ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.beginPath(); ctx.ellipse(x + rr * 0.4, y + rr * 0.35, rr * 1.3, rr * 0.8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = top[1]; ctx.beginPath(); pts.forEach(([px, py], q) => q ? ctx.lineTo(px, py + rr * 0.4) : ctx.moveTo(px, py + rr * 0.4)); ctx.fill();
    ctx.fillStyle = top[0]; ctx.beginPath(); pts.forEach(([px, py], q) => q ? ctx.lineTo(px - rr * 0.1, py - rr * 0.2) : ctx.moveTo(px - rr * 0.1, py - rr * 0.2)); ctx.fill();
  }
  // the landing pad
  const { base } = P;
  if (base.x > x0 - 200 && base.x < x0 + T + 200 && base.y > y0 - 200 && base.y < y0 + T + 200) {
    const gr = ctx.createRadialGradient(base.x, base.y, 10, base.x, base.y, 190); gr.addColorStop(0, "#5a5044"); gr.addColorStop(0.8, "#4a4238"); gr.addColorStop(1, "rgba(42,36,30,0)");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(base.x, base.y, 190, 160, 0, 0, 7); ctx.fill();
    // the landing pad's edge: a recessed concrete band with a lit lip, and amber landing lights set into it
    ctx.strokeStyle = "rgba(20,17,14,.55)"; ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(base.x, base.y, 150, 125, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = "rgba(160,150,135,.35)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(base.x - 1, base.y - 1, 145, 120, 0, 0, 7); ctx.stroke();
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, lx = base.x + Math.cos(a) * 150, ly = base.y + Math.sin(a) * 125;
      const gl = ctx.createRadialGradient(lx, ly, 0, lx, ly, 7); gl.addColorStop(0, "rgba(255,214,140,1)"); gl.addColorStop(.25, "rgba(255,159,46,.85)"); gl.addColorStop(1, "rgba(255,120,20,0)");
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(lx, ly, 7, 0, 7); ctx.fill(); }
  }
  ctx.restore();
  return cv;
}

/* ---------- a small picture of the whole planet, for the minimap ---------- */
export function miniImage(P, w) {
  const h = Math.round(w * H / W), cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d"), img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = P.at(Math.floor(x / w * GW), Math.floor(y / h * GH)), o = (y * w + x) * 4, L = P.lv[k];
    let c = L === WATER ? [28, 80, 110] : L === PEAK ? [150, 146, 140] : BCOL[P.bio[k]].map((v) => v * (0.8 + 0.1 * L));
    img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); return cv;
}

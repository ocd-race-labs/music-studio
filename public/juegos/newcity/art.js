/* New City art: a night city drawn tile by tile in one SVG, so lights, streets and blocks run on across tiles.
   Every tile is 240 units. A street always meets the edge at its middle with the same width, a block always
   covers its whole edge, a river always meets the edge at its middle: that is what makes tiles fit seamlessly.
   tile spec: { x, y, streets: [[a, b]...] (a, b in N E S W C), block: [sides] (a whole side each), river: [a, b],
                hito: "stadium" | "tower", park: { fountain }, seed } */
const T = 240, M = 120, HW = 21, SW = 11, RW = 36;
const NS = "http://www.w3.org/2000/svg";
const P = { N: [M, 0], E: [T, M], S: [M, T], W: [0, M], C: [M, M] };
const IN = { N: [0, 1], E: [-1, 0], S: [0, -1], W: [1, 0] };

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f = (n) => Math.round(n * 10) / 10;

// the centre line of a street or river from side a to side b (or the middle C)
function pathD(a, b, stop) {
  const p = P[a], q = b === "C" && stop ? [M - IN[a][0] * (M - stop), M - IN[a][1] * (M - stop)] : P[b];
  if (a === "C" || b === "C" || (IN[a][0] === -IN[b][0] && IN[a][1] === -IN[b][1])) return `M${p[0]},${p[1]} L${q[0]},${q[1]}`;
  const k = 66, c1 = [p[0] + IN[a][0] * k, p[1] + IN[a][1] * k], c2 = [q[0] + IN[b][0] * k, q[1] + IN[b][1] * k];
  return `M${p[0]},${p[1]} C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${q[0]},${q[1]}`;
}
const pathLen = (a, b) => (a === "C" || b === "C" ? M : IN[a][0] === -IN[b][0] && IN[a][1] === -IN[b][1] ? T : 188.5);
function pointAt(a, b, t) {
  const p = P[a], q = P[b];
  if (a === "C" || b === "C" || (IN[a][0] === -IN[b][0] && IN[a][1] === -IN[b][1])) return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, dx: q[0] - p[0], dy: q[1] - p[1] };
  const k = 66, c1 = [p[0] + IN[a][0] * k, p[1] + IN[a][1] * k], c2 = [q[0] + IN[b][0] * k, q[1] + IN[b][1] * k], u = 1 - t;
  const x = u * u * u * p[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * q[0];
  const y = u * u * u * p[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * q[1];
  const dx = 3 * u * u * (c1[0] - p[0]) + 6 * u * t * (c2[0] - c1[0]) + 3 * t * t * (q[0] - c2[0]);
  const dy = 3 * u * u * (c1[1] - p[1]) + 6 * u * t * (c2[1] - c1[1]) + 3 * t * t * (q[1] - c2[1]);
  return { x, y, dx, dy };
}

// the ground a block takes: one strip per side, and the corner square when two neighbouring sides meet
const D = 92;
function blockRects(sides) {
  const r = [], has = (s) => sides.includes(s);
  if (sides.length === 4) return [[0, 0, T, T]];
  if (has("N")) r.push([0, 0, T, D]);
  if (has("S")) r.push([0, T - D, T, D]);
  if (has("W")) r.push([0, has("N") ? D : 0, D, T - (has("N") ? D : 0) - (has("S") ? D : 0)]);
  if (has("E")) r.push([T - D, has("N") ? D : 0, D, T - (has("N") ? D : 0) - (has("S") ? D : 0)]);
  // two neighbouring sides: fill the step between them so the block reads as one district
  const st = [["N", "E", [T - 2 * D + 30, D, D - 30, D - 30]], ["N", "W", [D, D, D - 30, D - 30]], ["S", "E", [T - 2 * D + 30, T - 2 * D + 30, D - 30, D - 30]], ["S", "W", [D, T - 2 * D + 30, D - 30, D - 30]]];
  for (const [a, b, q] of st) if (has(a) && has(b)) r.push(q);
  return r;
}

export function renderBoard(svg, tiles, opts = {}) {
  const t0 = tiles.reduce((m, t) => ({ x0: Math.min(m.x0, t.x), y0: Math.min(m.y0, t.y), x1: Math.max(m.x1, t.x), y1: Math.max(m.y1, t.y) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
  const W = (t0.x1 - t0.x0 + 1) * T, H = (t0.y1 - t0.y0 + 1) * T, pad = 24;
  svg.setAttribute("viewBox", `${-pad} ${-pad - 40} ${W + 2 * pad} ${H + 2 * pad + 40}`);
  const L = {}; const out = []; const add = (k, s) => (L[k] = L[k] || []).push(s);
  const tiny = opts.tiny;
  const blds = [];
  tiles.forEach((tile) => {
    const ox = (tile.x - t0.x0) * T, oy = (tile.y - t0.y0) * T, R = rng(tile.seed || (tile.x * 73856093) ^ (tile.y * 19349663));
    const g = (k, s) => add(k, `<g transform="translate(${ox},${oy})">${s}</g>`);
    // ground: dark lawn with a faint texture
    g("ground", `<rect width="${T}" height="${T}" fill="#1c1e24"/>`);
    // river with stone embankment and moving reflections
    if (tile.river) {
      const [a, b] = tile.river, d = pathD(a, b);
      g("water", `<path d="${d}" stroke="#2c2c35" stroke-width="${2 * RW + 14}" fill="none"/><path d="${d}" stroke="#454553" stroke-width="${2 * RW + 6}" fill="none" stroke-dasharray="3 5"/>
        <path d="${d}" stroke="#0d3156" stroke-width="${2 * RW}" fill="none"/><path d="${d}" stroke="#12406e" stroke-width="${RW}" fill="none" opacity=".7"/>
        <path d="${d}" stroke="#7fc6ff" stroke-opacity=".25" stroke-width="2" fill="none" stroke-dasharray="10 22" pathLength="240" class="ripple"/>
        <path d="${d}" stroke="#ffd58a" stroke-opacity=".18" stroke-width="${RW}" fill="none" stroke-dasharray="2 30" pathLength="240" class="ripple slow"/>`);
    }
    // sidewalks under the streets, then asphalt, then the paint
    const st = tile.streets || [];
    for (const [a, b] of st) {
      const d = pathD(a, b, tile.stopAt), bridge = tile.river && tile.bridge;
      g("walk", `<path d="${d}" stroke="#4a4d58" stroke-width="${2 * (HW + SW)}" fill="none" stroke-linecap="${b === "C" && !tile.hito ? "round" : "butt"}"/><path d="${d}" stroke="#5c606c" stroke-width="${2 * (HW + SW) - 2}" fill="none" stroke-dasharray="1 7" stroke-linecap="butt"/>`);
      g("road", `<path d="${d}" stroke="#16181f" stroke-width="${2 * HW}" fill="none" stroke-linecap="${b === "C" && !tile.hito ? "round" : "butt"}"/>`);
      if (bridge) g("road", `<path d="${d}" stroke="#c9ccd6" stroke-width="${2 * HW + 4}" fill="none" stroke-dasharray="0" opacity=".0"/>`);
    }
    if (tile.stopAt) for (const [a, b] of st) if (b === "C") {
      const ex = M - IN[a][0] * (M - tile.stopAt), ey = M - IN[a][1] * (M - tile.stopAt);
      g("walk", `<circle cx="${ex}" cy="${ey}" r="${HW + SW + 4}" fill="#4a4d58"/><circle cx="${ex}" cy="${ey}" r="${HW + 2}" fill="#16181f"/><circle cx="${ex}" cy="${ey}" r="10" fill="url(#tree)" stroke="#5c606c" stroke-width="2"/>`);
    }
    const ends = st.flatMap((e) => e).filter((s) => s !== "C");
    const hub = st.length >= 3 || (st.length >= 2 && st.every(([, b]) => b === "C"));
    if (hub) g("road", `<rect x="${M - HW}" y="${M - HW}" width="${2 * HW}" height="${2 * HW}" fill="#16181f"/>`);
    for (const [a, b] of st) {
      const d = pathD(a, b, tile.stopAt), len = pathLen(a, b) - (b === "C" && tile.stopAt ? tile.stopAt : 0);
      if (!hub) g("paint", `<path d="${d}" stroke="#f2c14e" stroke-width="1.6" fill="none" stroke-dasharray="12 12" pathLength="${len}" stroke-opacity=".85"/>`);
      else g("paint", `<path d="${d}" stroke="#f2c14e" stroke-width="1.6" fill="none" stroke-dasharray="12 12" pathLength="${len}" stroke-opacity=".85" mask="url(#nohub)"/>`);
      g("paint", `<path d="${d}" stroke="#e8e8ef" stroke-opacity=".25" stroke-width="${2 * HW - 4}" fill="none" stroke-dasharray="1 23" pathLength="${len}" mask="url(#lanesonly)"/>`);
    }
    // crosswalks where streets meet
    if (hub) for (const s of ends) {
      const [ix, iy] = IN[s], cx = M - ix * (HW + 9), cy = M - iy * (HW + 9);
      let z = "";
      for (let k = -HW + 4; k <= HW - 4; k += 6) z += ix ? `<rect x="${cx - 6}" y="${cy + k - 1.6}" width="12" height="3.2" fill="#e9e9ee"/>` : `<rect x="${cx + k - 1.6}" y="${cy - 6}" width="3.2" height="12" fill="#e9e9ee"/>`;
      g("paint", `<g opacity=".8">${z}</g>`);
    }
    // street lights along the sidewalks, and cars in their lanes (they drive on the right)
    for (const [a, b] of st) {
      const len = pathLen(a, b), n = Math.max(1, Math.round(len / 70));
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n) * (b === "C" && tile.stopAt ? 1 - tile.stopAt / M : 1), p = pointAt(a, b, t), l = Math.hypot(p.dx, p.dy) || 1, nx = -p.dy / l, ny = p.dx / l, side = i % 2 ? 1 : -1;
        if (hub && Math.hypot(p.x - M, p.y - M) < HW + 22) continue;
        const lx = ox + p.x + nx * side * (HW + SW - 4), ly = oy + p.y + ny * side * (HW + SW - 4);
        add("glow", `<circle cx="${f(lx)}" cy="${f(ly)}" r="34" fill="url(#lamp)"/>`);
        add("cores", `<circle cx="${f(lx)}" cy="${f(ly)}" r="2.6" fill="#fff4d6"/><circle cx="${f(lx)}" cy="${f(ly)}" r="4.5" fill="none" stroke="#2a2b33" stroke-width="1.2"/>`);
      }
      const cars = tiny ? 0 : (R() < 0.85 ? 1 : 0) + (len > 150 && R() < 0.6 ? 1 : 0);
      for (let c = 0; c < cars; c++) {
        const dir = c % 2 ? 1 : -1;
        const pal = ["#d94f4f", "#3d7bd9", "#e6e6ea", "#2b2d36", "#f0b43c", "#3fa37a"][Math.floor(R() * 6)];
        const anim = !tiny && R() < 0.7;
        const dur = (len / 22).toFixed(1);
        const car = `<g transform="scale(.78)"><path d="M11,-4.5 L52,-13 L52,13 L11,4.5 Z" fill="url(#beam)" style="mix-blend-mode:screen"/>
            <rect x="-11" y="-5.5" width="22" height="11" rx="3.2" fill="${pal}"/><rect x="-4" y="-4.4" width="9" height="8.8" rx="2" fill="#0e1118" opacity=".75"/>
            <circle cx="10.5" cy="-3.6" r="1.4" fill="#fffbe6"/><circle cx="10.5" cy="3.6" r="1.4" fill="#fffbe6"/>
            <rect x="-11.5" y="-4.6" width="1.6" height="2.4" fill="#ff3b3b"/><rect x="-11.5" y="2.2" width="1.6" height="2.4" fill="#ff3b3b"/>
            <circle cx="-13" cy="-3.4" r="5" fill="url(#tail)"/><circle cx="-13" cy="3.4" r="5" fill="url(#tail)"/></g>`;
        // the lane: offset 12 to the right of the direction of travel
        const from = dir > 0 ? a : b, to = dir > 0 ? b : a;
        if ((to === "C" || from === "C") && (tile.hito || tile.stopAt)) continue;
        const pd = pathD(from, to);
        const lane = `<g transform="translate(${ox},${oy})"><g style="transform-box:fill-box">`;
        if (anim) add("cars", `${lane}<g><animateMotion dur="${dur}s" repeatCount="indefinite" rotate="auto" path="${pd}" begin="-${(R() * +dur).toFixed(1)}s"/><g transform="translate(0,10)">${car}</g><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.08;.92;1" dur="${dur}s" repeatCount="indefinite"/></g></g></g>`);
        else {
          const tt = 0.25 + R() * 0.5, p = pointAt(from, to, tt), ang = Math.atan2(p.dy, p.dx) * 180 / Math.PI;
          add("cars", `<g transform="translate(${f(ox + p.x)},${f(oy + p.y)}) rotate(${f(ang)}) translate(0,10)">${car}</g>`);
        }
      }
    }
    // traffic lights at a crossing of four, a stop sign on the side street of a T
    if (st.length === 4) {
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      corners.forEach(([sx, sy], i) => {
        const x = ox + M + sx * (HW + 6), y = oy + M + sy * (HW + 6), ns = i % 2 === 0;
        add("props", `<rect x="${x - 3.5}" y="${y - 7}" width="7" height="14" rx="2" fill="#111" stroke="#333" stroke-width=".8"/>`);
        add("cores", `<circle cx="${x}" cy="${y - 3.5}" r="2.2" class="${ns ? "tl-r" : "tl-r2"}"/><circle cx="${x}" cy="${y + 3.5}" r="2.2" class="${ns ? "tl-g" : "tl-g2"}"/>`);
        add("glow", `<circle cx="${x}" cy="${y - 3.5}" r="14" class="${ns ? "tlg-r" : "tlg-r2"}"/><circle cx="${x}" cy="${y + 3.5}" r="14" class="${ns ? "tlg-g" : "tlg-g2"}"/>`);
      });
    }
    if (st.length === 3 && tile.stop) {
      const all = ["N", "E", "S", "W"], miss = all.find((s) => !ends.includes(s));
      const stem = { N: "S", S: "N", E: "W", W: "E" }[miss];
      const [ix, iy] = IN[stem], x = ox + M - ix * (HW + 22) + iy * (HW + SW - 3) * -1, y = oy + M - iy * (HW + 22) + ix * (HW + SW - 3);
      add("props", `<g transform="translate(${f(x)},${f(y)})"><polygon points="-3,-7 3,-7 7,-3 7,3 3,7 -3,7 -7,3 -7,-3" fill="#d42a2a" stroke="#fff" stroke-width="1.2"/><text y="2" font-size="4.3" font-weight="800" fill="#fff" text-anchor="middle" font-family="Sora,sans-serif">PARE</text></g>`);
      add("glow", `<circle cx="${f(x)}" cy="${f(y)}" r="14" fill="url(#redglow)"/>`);
      // a stop line across the side street
      const lx = M - ix * (HW + 4), ly = M - iy * (HW + 4);
      add("paint", `<g transform="translate(${ox},${oy})">${ix ? `<rect x="${lx - 1.5}" y="${M}" width="3" height="${HW - 2}" fill="#eee" opacity=".8" transform="translate(0,${-ix * 0})"/>` : `<rect x="${M - (HW - 2)}" y="${ly - 1.5}" width="${HW - 2}" height="3" fill="#eee" opacity=".8"/>`}</g>`);
    }
    // a bridge where the street crosses the river: deck, railings and lamps
    if (tile.river && tile.bridge && st.length) {
      const [a, b] = st[0], horiz = (a === "E" || a === "W");
      const bx = horiz ? 54 : M - HW - 8, by = horiz ? M - HW - 8 : 54, bw = horiz ? 132 : 2 * HW + 16, bh = horiz ? 2 * HW + 16 : 132;
      g("bridge", `<rect x="${bx + 4}" y="${by + 6}" width="${bw}" height="${bh}" fill="#000" opacity=".45" rx="3"/><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#585c68" rx="3"/>
        <rect x="${bx + (horiz ? 0 : 6)}" y="${by + (horiz ? 6 : 0)}" width="${horiz ? bw : bw - 12}" height="${horiz ? bh - 12 : bh}" fill="#16181f"/>
        <path d="${horiz ? `M${bx},${M} L${bx + bw},${M}` : `M${M},${by} L${M},${by + bh}`}" stroke="#f2c14e" stroke-width="1.6" stroke-dasharray="12 12" opacity=".85"/>`);
      for (let k = 0; k < 4; k++) {
        const t = 0.12 + k * 0.25, x = horiz ? bx + bw * t : (k % 2 ? bx + 2 : bx + bw - 2), y = horiz ? (k % 2 ? by + 2 : by + bh - 2) : by + bh * t;
        add("glow", `<circle cx="${ox + x}" cy="${oy + y}" r="18" fill="url(#lampcool)"/>`);
        add("cores", `<circle cx="${ox + x}" cy="${oy + y}" r="2.4" fill="#eaf6ff"/>`);
      }
    }
    // every bit of ground that is not street, river or landmark is built on: a grid of lots, joined into bigger footprints
    {
      const CELL = 40, N8 = T / CELL, down = new Set();
      for (const [x, y, w, h] of blockRects(tile.block || [])) for (let i = 0; i < N8; i++) for (let j = 0; j < N8; j++) {
        const cx = (i + 0.5) * CELL, cy = (j + 0.5) * CELL; if (cx > x && cx < x + w && cy > y && cy < y + h) down.add(i + "," + j);
      }
      const samples = [];
      for (const [a, b] of st) { const k = b === "C" && tile.stopAt ? 1 - tile.stopAt / M : 1; for (let i = 0; i <= 30; i++) samples.push([pointAt(a, b, (i / 30) * k), HW + SW + 2]); }
      if (tile.stopAt) for (const [a, b] of st) if (b === "C") samples.push([{ x: M - IN[a][0] * (M - tile.stopAt), y: M - IN[a][1] * (M - tile.stopAt) }, HW + SW + 6]);
      if (hub) samples.push([{ x: M, y: M }, HW + SW + 8]);
      if (tile.river) for (let i = 0; i <= 30; i++) samples.push([pointAt(tile.river[0], tile.river[1], i / 30), RW + 9]);
      const blocked = (x, y) => {
        if (tile.hito && Math.hypot(x - M, y - M) < 60) return true;
        for (const [p, r] of samples) if (Math.hypot(p.x - x, p.y - y) < r) return true;
        return false;
      };
      const free = [];
      for (let i = 0; i < N8; i++) { free[i] = []; for (let j = 0; j < N8; j++) {
        const x0 = i * CELL + 3, y0 = j * CELL + 3, x1 = x0 + CELL - 6, y1 = y0 + CELL - 6;
        free[i][j] = ![[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2], [(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1], [x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]].some(([x, y]) => blocked(x, y));
      } }
      const used = new Set();
      const ok = (i, j, w, h, dt) => { for (let a = i; a < i + w; a++) for (let b = j; b < j + h; b++) if (a >= N8 || b >= N8 || !free[a][b] || used.has(a + "," + b) || down.has(a + "," + b) !== dt) return false; return true; };
      for (let j = 0; j < N8; j++) for (let i = 0; i < N8; i++) {
        if (!free[i][j] || used.has(i + "," + j)) continue;
        const dt = down.has(i + "," + j);
        const sizes = dt ? [[3, 2], [2, 3], [2, 2], [2, 1], [1, 2], [1, 1]] : [[2, 2], [2, 1], [1, 2], [1, 1]];
        let pick = [1, 1];
        for (const [w, h] of sizes) if ((w * h === 1 || R() < (dt ? 0.6 : 0.45)) && ok(i, j, w, h, dt)) { pick = [w, h]; break; }
        for (let a = i; a < i + pick[0]; a++) for (let b = j; b < j + pick[1]; b++) used.add(a + "," + b);
        const gap = 3, area = pick[0] * pick[1];
        const h = dt ? 48 + R() * (38 + area * 14) : 12 + R() * 26 + (area > 1 ? R() * 14 : 0);
        blds.push({ x: ox + i * CELL + gap, y: oy + j * CELL + gap, w: pick[0] * CELL - 2 * gap, d: pick[1] * CELL - 2 * gap, h, down: dt, s: Math.floor(R() * 1e9) });
      }
      // leftover corners along curves get small buildings too, so no lot stays empty
      const H2 = CELL / 2;
      for (let i = 0; i < N8 * 2; i++) for (let j = 0; j < N8 * 2; j++) {
        const I = Math.floor(i / 2), J = Math.floor(j / 2);
        if (free[I][J]) continue;
        const x0 = i * H2 + 2, y0 = j * H2 + 2, x1 = x0 + H2 - 4, y1 = y0 + H2 - 4;
        if ([[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]].some(([x, y]) => blocked(x, y))) continue;
        blds.push({ x: ox + x0, y: oy + y0, w: H2 - 4, d: H2 - 4, h: 8 + R() * 16, down: false, small: true, s: Math.floor(R() * 1e9) });
      }
      g("plaza", `<rect width="${T}" height="${T}" fill="url(#lot)"/>`);
    }
    // landmark in the middle: a lit stadium with four floodlights
    if (tile.hito) {
      // the landmark: the city's tallest tower on its own lit plaza
      g("hito", `<circle cx="${M}" cy="${M}" r="56" fill="url(#pave)"/><circle cx="${M}" cy="${M}" r="56" fill="none" stroke="#5c606c" stroke-width="2"/><circle cx="${M}" cy="${M}" r="44" fill="none" stroke="#3a3d47" stroke-width="1" stroke-dasharray="3 4"/>`);
      for (let k = 0; k < 8; k++) { const an = k / 8 * Math.PI * 2, x = ox + M + Math.cos(an) * 50, y = oy + M + Math.sin(an) * 50; add("glow", `<circle cx="${f(x)}" cy="${f(y)}" r="16" fill="url(#lampcool)"/>`); add("cores", `<circle cx="${f(x)}" cy="${f(y)}" r="1.8" fill="#eaf6ff"/>`); }
      blds.push({ x: ox + M - 28, y: oy + M - 28, w: 56, d: 56, h: 170, down: true, tower: true, s: 7 });
    }
  });

  // buildings in perspective from a camera above the middle of the board: walls that face the camera show,
  // with their floors of windows, and roofs grow with height; drawn from the farthest to the nearest
  // seen from the south and a little to the east: the roof sits up and to the left of the footprint
  const OX = 0.2, OY = 0.6;
  const pj = (x, y, h) => [x - h * OX, y - h * OY];
  const pt = (p) => `${f(p[0])},${f(p[1])}`;
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  blds.sort((a, b) => a.y + a.d - (b.y + b.d) || a.x - b.x);
  const PAL = { down: ["#1f2a3d", "#22303f", "#262a3a", "#1d2b36", "#2b2738"], low: ["#3a3436", "#38363c", "#40383a", "#33373d", "#3b3a35"] };
  for (const b of blds) {
    const R = rng(b.s), base = (b.down ? PAL.down : PAL.low)[Math.floor(R() * 5)];
    const B = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.d], [b.x, b.y + b.d]];
    const Rf = B.map(([x, y]) => pj(x, y, b.h));
    const faces = [[1, 2, [1, 0], 0.62], [2, 3, [0, 1], 1]];
    let s = "";
    const style = b.tower ? "tower" : b.down ? (R() < 0.45 ? "bands" : "grid") : "grid";
    const warmC = "#ffcf7a", coolC = "#9fdcff", tvC = "#7f9cff";
    const floorH = b.down ? 6 : 6.5;
    for (const [i, j, n, lum] of faces) {
      const mid = [(B[i][0] + B[j][0]) / 2, (B[i][1] + B[j][1]) / 2];
      if (n[0] * OX + n[1] * OY <= 0) continue;
      s += `<polygon points="${pt(B[i])} ${pt(B[j])} ${pt(Rf[j])} ${pt(Rf[i])}" fill="${base}" style="filter:brightness(${lum})"/>`;
      // floors of windows on the wall, placed between the bottom edge and the roof edge
      const len = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]);
      const floors = Math.max(1, Math.floor(b.h / floorH)), cols = Math.max(1, Math.floor(len / (b.down ? 5 : 6)));
      const at = (u, v) => lerp(lerp(B[i], B[j], u), lerp(Rf[i], Rf[j], u), v);
      const quad = (u0, u1, v0, v1) => `M${pt(at(u0, v0))}L${pt(at(u1, v0))}L${pt(at(u1, v1))}L${pt(at(u0, v1))}Z`;
      let warm = "", cool = "", dark = "";
      for (let r = 0; r < floors; r++) {
        const v0 = (r + 0.28) / floors, v1 = (r + 0.72) / floors;
        if (style === "tower") {
          for (let c = 0; c < 6; c++) { const q = quad((c + 0.4) / 6, (c + 0.6) / 6, v0, v1); if ((r + c) % 3) cool += q; else warm += q; }
          continue;
        }
        if (style === "bands") {
          const q = quad(0.04, 0.96, v0, v1);
          if (R() < 0.35) cool += q; else dark += q;
          continue;
        }
        for (let c = 0; c < cols; c++) {
          const u0 = (c + 0.22) / cols, u1 = (c + 0.78) / cols, q = quad(u0, u1, v0, v1), x = R();
          if (x < (b.down ? 0.34 : 0.3)) warm += q; else if (x < (b.down ? 0.46 : 0.36)) cool += q; else if (x < 0.39 && !b.down) cool += q; else dark += q;
        }
      }
      if (dark) s += `<path d="${dark}" fill="#0b0e16" opacity=".75"/>`;
      if (warm) s += `<path d="${warm}" fill="${warmC}"/>`;
      if (cool) s += `<path d="${cool}" fill="${b.down ? coolC : tvC}" opacity=".9"/>`;
      // a soft wash of light at the foot of the wall from the street
      s += `<polygon points="${pt(B[i])} ${pt(B[j])} ${pt(lerp(B[j], Rf[j], 0.18))} ${pt(lerp(B[i], Rf[i], 0.18))}" fill="#ffb86b" opacity=".12"/>`;
    }
    // the roof: parapet, then what sits on it
    const c = [(Rf[0][0] + Rf[2][0]) / 2, (Rf[0][1] + Rf[2][1]) / 2], inner = Rf.map((p) => lerp(p, c, 0.1));
    s += `<polygon points="${Rf.map(pt).join(" ")}" fill="${base}" style="filter:brightness(1.55)"/><polygon points="${inner.map(pt).join(" ")}" fill="${base}" style="filter:brightness(1.2)"/>`;
    const rw = Math.hypot(Rf[1][0] - Rf[0][0], Rf[1][1] - Rf[0][1]), rd = Math.hypot(Rf[3][0] - Rf[0][0], Rf[3][1] - Rf[0][1]);
    if (b.tower) {
      const top = pj(b.x + b.w / 2, b.y + b.d / 2, b.h + 60);
      s += `<polygon points="${Rf.map(pt).join(" ")}" fill="none" stroke="#3ff0ff" stroke-width="2"/><line x1="${f(c[0])}" y1="${f(c[1])}" x2="${f(top[0])}" y2="${f(top[1])}" stroke="#d7dbe6" stroke-width="2.4"/>`;
      add("glow", `<polygon points="${Rf.map(pt).join(" ")}" fill="#3ff0ff" opacity=".35"/><circle cx="${f(top[0])}" cy="${f(top[1])}" r="12" fill="#ff2d2d" class="blink" opacity=".7"/>`);
      add("cores", `<circle cx="${f(top[0])}" cy="${f(top[1])}" r="3" fill="#ff4040" class="blink"/>`);
    } else if (b.down && b.h > 110 && rw > 34 && rd > 34 && R() < 0.55) {
      s += `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="10" fill="#2e3444" stroke="#e9e9ef" stroke-width="1.3"/><text x="${f(c[0])}" y="${f(c[1] + 3.6)}" font-size="10" font-weight="800" fill="#e9e9ef" text-anchor="middle" font-family="Sora,sans-serif">H</text>`;
      for (const k of [0, 1, 2, 3]) { const p = lerp(inner[k], c, 0.15); add("cores", `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="1.1" fill="#7cff9a" class="blink" style="animation-delay:${k * 0.3}s"/>`); }
    } else if (b.down && R() < 0.7) {
      // an antenna with a red light, seen leaning like the building
      const a0 = lerp(c, inner[1], 0.3), top = pj(b.x + b.w * 0.6, b.y + b.d * 0.4, b.h + 28);
      s += `<line x1="${f(a0[0])}" y1="${f(a0[1])}" x2="${f(top[0])}" y2="${f(top[1])}" stroke="#b9bcc6" stroke-width="1.2"/>`;
      add("cores", `<circle cx="${f(top[0])}" cy="${f(top[1])}" r="2" fill="#ff2d2d" class="blink" style="animation-delay:${(R() * 1.6).toFixed(2)}s"/>`);
      add("glow", `<circle cx="${f(top[0])}" cy="${f(top[1])}" r="5" fill="#ff2d2d" class="blink" opacity=".6" style="animation-delay:${(R() * 1.6).toFixed(2)}s"/>`);
    }
    if (b.down && R() < 0.15) {
      // a lit crown along the top edge
      const cc = ["#3ff0ff", "#ff4fd8", "#ffd27a", "#7dff6b"][Math.floor(R() * 4)];
      s += `<polygon points="${Rf.map(pt).join(" ")}" fill="none" stroke="${cc}" stroke-width="1.4"/>`;
      add("glow", `<polygon points="${Rf.map(pt).join(" ")}" fill="none" stroke="${cc}" stroke-width="6" opacity=".55"/>`);
    }
    if (!b.down) {
      for (let k = 0; k < 1 + Math.floor(R() * 3); k++) {
        const p = lerp(lerp(inner[0], inner[1], 0.15 + R() * 0.6), lerp(inner[3], inner[2], 0.15 + R() * 0.6), 0.15 + R() * 0.6);
        s += R() < 0.4 ? `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="3.2" fill="#6d5f55" stroke="#2a2422"/>` : `<rect x="${f(p[0] - 3)}" y="${f(p[1] - 2.5)}" width="6" height="5" fill="#5f6570" stroke="#2a2d33" stroke-width=".6"/>`;
      }
      if (R() < 0.18) { // a neon sign on the roof edge facing the street
        const cc = ["#ff4fd8", "#3ff0ff", "#ffcc33"][Math.floor(R() * 3)], p0 = lerp(Rf[3], Rf[2], 0.2), p1 = lerp(Rf[3], Rf[2], 0.8);
        s += `<line x1="${pt(p0).split(",")[0]}" y1="${pt(p0).split(",")[1]}" x2="${pt(p1).split(",")[0]}" y2="${pt(p1).split(",")[1]}" stroke="${cc}" stroke-width="2.4" stroke-linecap="round"/>`;
        add("glow", `<line x1="${f(p0[0])}" y1="${f(p0[1])}" x2="${f(p1[0])}" y2="${f(p1[1])}" stroke="${cc}" stroke-width="10" stroke-linecap="round" opacity=".5"/>`);
      }
    }
    add("bld", s);
  }
  // seams between tiles, very faint
  let seams = "";
  tiles.forEach((tile) => { const ox = (tile.x - t0.x0) * T, oy = (tile.y - t0.y0) * T; seams += `<rect x="${ox}" y="${oy}" width="${T}" height="${T}" fill="none" stroke="#fff" stroke-opacity=".05"/>`; });

  const defs = `<defs>
    <radialGradient id="lamp"><stop offset="0" stop-color="#ffd89a" stop-opacity=".75"/><stop offset=".35" stop-color="#ffb35c" stop-opacity=".25"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
    <radialGradient id="lampcool"><stop offset="0" stop-color="#dff2ff" stop-opacity=".7"/><stop offset="1" stop-color="#8fd0ff" stop-opacity="0"/></radialGradient>
    <radialGradient id="flood"><stop offset="0" stop-color="#ffffff" stop-opacity=".85"/><stop offset=".3" stop-color="#f2ffe0" stop-opacity=".3"/><stop offset="1" stop-color="#e0ffd0" stop-opacity="0"/></radialGradient>
    <radialGradient id="cyanglow"><stop offset="0" stop-color="#8ff0ff" stop-opacity=".7"/><stop offset="1" stop-color="#2bb8ff" stop-opacity="0"/></radialGradient>
    <radialGradient id="redglow"><stop offset="0" stop-color="#ff5050" stop-opacity=".6"/><stop offset="1" stop-color="#ff2020" stop-opacity="0"/></radialGradient>
    <radialGradient id="tail"><stop offset="0" stop-color="#ff3030" stop-opacity=".8"/><stop offset="1" stop-color="#ff0000" stop-opacity="0"/></radialGradient>
    <linearGradient id="beam" x1="0" x2="1"><stop offset="0" stop-color="#fff1c2" stop-opacity=".32"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></linearGradient>
    <radialGradient id="tree" cx=".38" cy=".35"><stop offset="0" stop-color="#2f6b45"/><stop offset=".7" stop-color="#16402a"/><stop offset="1" stop-color="#0c2a1b"/></radialGradient>
    <radialGradient id="pool"><stop offset="0" stop-color="#9ff3ff"/><stop offset="1" stop-color="#1b7fb8"/></radialGradient>
    <radialGradient id="stands" cx=".5" cy=".5"><stop offset=".7" stop-color="#3b3f4d"/><stop offset="1" stop-color="#262934"/></radialGradient>
    <linearGradient id="pitch" x1="0" x2="1"><stop offset="0" stop-color="#3fae4f"/><stop offset=".5" stop-color="#4fc25e"/><stop offset="1" stop-color="#3fae4f"/></linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b2747"/><stop offset=".5" stop-color="#0f3a63"/><stop offset="1" stop-color="#0b2747"/></linearGradient>
    <pattern id="lawn" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="#0f241b"/><circle cx="5" cy="7" r="1" fill="#183527"/><circle cx="17" cy="15" r="1" fill="#183527"/><circle cx="11" cy="21" r=".8" fill="#14301f"/></pattern>
    <pattern id="lot" width="15" height="15" patternUnits="userSpaceOnUse"><rect width="15" height="15" fill="#1a1c22"/><path d="M0,0 H15 M0,0 V15" stroke="#22252c" stroke-width=".8"/></pattern>
    <pattern id="pave" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#2a2a33"/><path d="M0,0 H10 M0,0 V10" stroke="#33333d" stroke-width="1"/></pattern>
    <mask id="nohub"><rect x="-9999" y="-9999" width="99999" height="99999" fill="#fff"/><rect x="${M - HW - 18}" y="${M - HW - 18}" width="${2 * HW + 36}" height="${2 * HW + 36}" fill="#000"/></mask>
    <mask id="lanesonly"><rect x="-9999" y="-9999" width="99999" height="99999" fill="#000"/></mask>
    <filter id="bloom" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
    <radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  </defs>`;
  const order = ["ground", "plaza", "water", "walk", "road", "paint", "bridge", "hito", "props", "cars", "bld"];
  svg.innerHTML = defs + `<rect x="${-pad}" y="${-pad - 40}" width="${W + 2 * pad}" height="${H + 2 * pad + 40}" fill="#070a12"/>` +
    order.map((k) => `<g class="L-${k}">${(L[k] || []).join("")}</g>`).join("") +
    `<g class="L-glow" style="mix-blend-mode:screen" filter="url(#bloom)">${(L.glow || []).join("")}</g>` +
    `<g class="L-cores">${(L.cores || []).join("")}</g>` + `<g>${seams}</g>` +
    `<rect x="${-pad}" y="${-pad - 40}" width="${W + 2 * pad}" height="${H + 2 * pad + 40}" fill="url(#vig)" pointer-events="none"/>`;
}

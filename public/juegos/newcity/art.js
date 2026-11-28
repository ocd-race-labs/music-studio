/* New City art: a night city drawn tile by tile in one SVG, so lights, streets and blocks run on across tiles.
   Every tile is 240 units. A street always meets the edge at its middle with the same width, a block always
   covers its whole edge, a river always meets the edge at its middle: that is what makes tiles fit seamlessly.
   tile spec: { x, y, streets: [[a, b]...] (a, b in N E S W C), block: [sides] (a whole side each), river: [a, b],
                hito: "stadium" | "tower", park: { fountain }, seed } */
const T = 240, M = 120, HW = 25, SW = 13, RW = 36;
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
    g("ground", `<rect width="${T}" height="${T}" fill="url(#lawn)"/>`);
    // river with stone embankment and moving reflections
    if (tile.river) {
      const [a, b] = tile.river, d = pathD(a, b);
      g("water", `<path d="${d}" stroke="#2c2c35" stroke-width="${2 * RW + 14}" fill="none"/><path d="${d}" stroke="#454553" stroke-width="${2 * RW + 6}" fill="none" stroke-dasharray="3 5"/>
        <path d="${d}" stroke="#0d3156" stroke-width="${2 * RW}" fill="none"/><path d="${d}" stroke="#12406e" stroke-width="${RW}" fill="none" opacity=".7"/>
        <path d="${d}" stroke="#7fc6ff" stroke-opacity=".25" stroke-width="2" fill="none" stroke-dasharray="10 22" pathLength="240" class="ripple"/>
        <path d="${d}" stroke="#ffd58a" stroke-opacity=".18" stroke-width="${RW}" fill="none" stroke-dasharray="2 30" pathLength="240" class="ripple slow"/>`);
    }
    // block ground: paved plaza with a lit curb, then the buildings
    if (tile.block && tile.block.length) {
      for (const [x, y, w, h] of blockRects(tile.block)) {
        g("plaza", `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#pave)"/>`);
        // buildings in rows inside the rectangle, a gap at tile edges so neighbours read as separate buildings
        const inset = 6;
        let yy = y + inset;
        const rows = Math.max(1, Math.round((h - inset) / 64));
        const rowH = (h - inset * 2) / rows;
        for (let r = 0; r < rows; r++) {
          let xx = x + inset;
          while (xx < x + w - inset - 22) {
            const bw = Math.min(x + w - inset - xx, 26 + R() * 34);
            if (bw < 20) break;
            const bd = rowH - 8 - R() * 8;
            const tall = R() < 0.28;
            const hgt = tall ? 46 + R() * 34 : 10 + R() * 22;
            blds.push({ x: ox + xx, y: oy + yy + (rowH - bd) / 2, w: bw, d: bd, h: hgt, R: R(), tall, s: R() * 1e6 });
            xx += bw + 4 + R() * 6;
          }
          yy += rowH;
        }
      }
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
        const car = `<g><path d="M11,-4.5 L52,-13 L52,13 L11,4.5 Z" fill="url(#beam)" style="mix-blend-mode:screen"/>
            <rect x="-11" y="-5.5" width="22" height="11" rx="3.2" fill="${pal}"/><rect x="-4" y="-4.4" width="9" height="8.8" rx="2" fill="#0e1118" opacity=".75"/>
            <circle cx="10.5" cy="-3.6" r="1.4" fill="#fffbe6"/><circle cx="10.5" cy="3.6" r="1.4" fill="#fffbe6"/>
            <rect x="-11.5" y="-4.6" width="1.6" height="2.4" fill="#ff3b3b"/><rect x="-11.5" y="2.2" width="1.6" height="2.4" fill="#ff3b3b"/>
            <circle cx="-13" cy="-3.4" r="5" fill="url(#tail)"/><circle cx="-13" cy="3.4" r="5" fill="url(#tail)"/></g>`;
        // the lane: offset 12 to the right of the direction of travel
        const from = dir > 0 ? a : b, to = dir > 0 ? b : a;
        if ((to === "C" || from === "C") && (tile.hito || tile.stopAt)) continue;
        const pd = pathD(from, to);
        const lane = `<g transform="translate(${ox},${oy})"><g style="transform-box:fill-box">`;
        if (anim) add("cars", `${lane}<g><animateMotion dur="${dur}s" repeatCount="indefinite" rotate="auto" path="${pd}" begin="-${(R() * +dur).toFixed(1)}s"/><g transform="translate(0,12)">${car}</g><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.08;.92;1" dur="${dur}s" repeatCount="indefinite"/></g></g></g>`);
        else {
          const tt = 0.25 + R() * 0.5, p = pointAt(from, to, tt), ang = Math.atan2(p.dy, p.dx) * 180 / Math.PI;
          add("cars", `<g transform="translate(${f(ox + p.x)},${f(oy + p.y)}) rotate(${f(ang)}) translate(0,12)">${car}</g>`);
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
    // the park: trees with string lights, lamp-lit paths and a lit fountain
    if (tile.park) {
      const free = (x, y, r) => {
        for (const [a, b] of st) for (let i = 0; i <= 10; i++) { const p = pointAt(a, b, i / 10); if (Math.hypot(p.x - x, p.y - y) < HW + SW + r + 4) return false; }
        if (tile.river) for (let i = 0; i <= 10; i++) { const p = pointAt(tile.river[0], tile.river[1], i / 10); if (Math.hypot(p.x - x, p.y - y) < RW + 8 + r) return false; }
        for (const [bx, by, bw, bh] of blockRects(tile.block || [])) if (x > bx - r && x < bx + bw + r && y > by - r && y < by + bh + r) return false;
        return x > r && y > r && x < T - r && y < T - r;
      };
      if (tile.park.fountain) {
        const fx = tile.park.fx || 160, fy = tile.park.fy || 170;
        g("plaza", `<circle cx="${fx}" cy="${fy}" r="34" fill="url(#pave)"/><circle cx="${fx}" cy="${fy}" r="34" fill="none" stroke="#6b6f7c" stroke-width="1.5"/>`);
        g("props", `<circle cx="${fx}" cy="${fy}" r="20" fill="#0d3b5c" stroke="#9aa0ad" stroke-width="2"/><circle cx="${fx}" cy="${fy}" r="15" fill="url(#pool)"/>
          <circle cx="${fx}" cy="${fy}" r="6" fill="#d9f4ff" class="spray"/><circle cx="${fx}" cy="${fy}" r="10" fill="none" stroke="#bfeaff" stroke-width="1" class="ring"/>`);
        add("glow", `<circle cx="${ox + fx}" cy="${oy + fy}" r="40" fill="url(#cyanglow)"/>`);
      }
      for (let k = 0; k < 40; k++) {
        const r = 7 + R() * 9, x = R() * T, y = R() * T;
        if (!free(x, y, r)) continue;
        if (tile.park.fountain && Math.hypot(x - (tile.park.fx || 160), y - (tile.park.fy || 170)) < 40 + r) continue;
        g("trees", `<circle cx="${f(x + 2)}" cy="${f(y + 3)}" r="${f(r)}" fill="#000" opacity=".35"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#tree)"/>`);
        if (R() < 0.35) for (let j = 0; j < 6; j++) {
          const an = j / 6 * Math.PI * 2 + R(), px = x + Math.cos(an) * r * 0.75, py = y + Math.sin(an) * r * 0.75;
          add("cores", `<circle cx="${f(ox + px)}" cy="${f(oy + py)}" r=".9" fill="#ffe9a8" class="twinkle" style="animation-delay:${(R() * 3).toFixed(2)}s"/>`);
          add("glow", `<circle cx="${f(ox + px)}" cy="${f(oy + py)}" r="4" fill="#ffd36b" opacity=".35"/>`);
        }
      }
    }
    // landmark in the middle: a lit stadium with four floodlights
    if (tile.hito === "stadium") {
      g("hito", `<ellipse cx="${M + 4}" cy="${M + 7}" rx="70" ry="54" fill="#000" opacity=".5"/>
        <ellipse cx="${M}" cy="${M}" rx="70" ry="54" fill="url(#stands)" stroke="#2b2e38" stroke-width="2"/>
        <ellipse cx="${M}" cy="${M}" rx="58" ry="43" fill="none" stroke="#8c3a46" stroke-width="5" stroke-dasharray="2 2" opacity=".7"/>
        <rect x="${M - 40}" y="${M - 26}" width="80" height="52" rx="6" fill="url(#pitch)"/>
        <g stroke="#e8ffe8" stroke-width="1" fill="none" opacity=".85"><rect x="${M - 36}" y="${M - 22}" width="72" height="44"/><line x1="${M}" y1="${M - 22}" x2="${M}" y2="${M + 22}"/><circle cx="${M}" cy="${M}" r="8"/>
        <rect x="${M - 36}" y="${M - 10}" width="9" height="20"/><rect x="${M + 27}" y="${M - 10}" width="9" height="20"/></g>`);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = ox + M + sx * 60, y = oy + M + sy * 46;
        add("props", `<rect x="${x - 5}" y="${y - 3}" width="10" height="6" fill="#20232c" stroke="#8a8f9c" stroke-width=".8"/>`);
        add("cores", `<rect x="${x - 4}" y="${y - 2}" width="8" height="4" fill="#fffbe9"/>`);
        add("glow", `<circle cx="${x}" cy="${y}" r="58" fill="url(#flood)"/>`);
      }
      add("glow", `<ellipse cx="${ox + M}" cy="${oy + M}" rx="44" ry="30" fill="#e9ffd9" opacity=".25"/>`);
    }
  });

  // buildings back to front, with a lit facade toward the viewer and details on the roof
  blds.sort((a, b) => a.y + a.d - (b.y + b.d));
  for (const b of blds) {
    const R = rng(b.s), lift = b.h * 0.62, sx = b.h * 0.12;
    const roofX = b.x + sx, roofY = b.y - lift;
    const hue = ["#2a2f45", "#33293f", "#263a44", "#3a3340", "#2c3340"][Math.floor(R() * 5)];
    let s = `<polygon points="${f(b.x)},${f(b.y + b.d)} ${f(b.x + b.w)},${f(b.y + b.d)} ${f(b.x + b.w + 6)},${f(b.y + b.d + 5)} ${f(b.x + 4)},${f(b.y + b.d + 5)}" fill="#000" opacity=".35"/>`;
    // east side face
    s += `<polygon points="${f(b.x + b.w)},${f(b.y)} ${f(roofX + b.w)},${f(roofY)} ${f(roofX + b.w)},${f(roofY + b.d)} ${f(b.x + b.w)},${f(b.y + b.d)}" fill="${hue}" style="filter:brightness(.6)"/>`;
    // front (south) face with windows
    s += `<polygon points="${f(b.x)},${f(b.y + b.d)} ${f(b.x + b.w)},${f(b.y + b.d)} ${f(roofX + b.w)},${f(roofY + b.d)} ${f(roofX)},${f(roofY + b.d)}" fill="${hue}"/>`;
    const floors = Math.max(1, Math.floor(lift / 5.2)), cols = Math.max(2, Math.floor(b.w / 6));
    let win = "";
    for (let r = 0; r < floors; r++) for (let c = 0; c < cols; c++) {
      if (R() > (b.tall ? 0.55 : 0.42)) continue;
      const t = (r + 0.5) / floors, x = b.x + sx * (1 - t) + (c + 0.3) * (b.w / cols), y = b.y + b.d - lift * (1 - t) - 2;
      const warm = R() < 0.78;
      win += `<rect x="${f(x)}" y="${f(y)}" width="${f(b.w / cols * 0.45)}" height="2.6" fill="${warm ? "#ffd27a" : "#a8e1ff"}" opacity="${(0.65 + R() * 0.35).toFixed(2)}"/>`;
    }
    s += win;
    // the roof
    s += `<rect x="${f(roofX)}" y="${f(roofY)}" width="${f(b.w)}" height="${f(b.d)}" fill="${hue}" style="filter:brightness(1.35)"/><rect x="${f(roofX + 1.5)}" y="${f(roofY + 1.5)}" width="${f(b.w - 3)}" height="${f(b.d - 3)}" fill="none" stroke="#000" stroke-opacity=".35"/>`;
    if (b.tall && b.w > 28 && b.d > 26 && R() < 0.6) {
      const cx = roofX + b.w / 2, cy = roofY + b.d / 2;
      s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="9" fill="none" stroke="#e8e8ee" stroke-width="1.2" opacity=".7"/><text x="${f(cx)}" y="${f(cy + 3.5)}" font-size="10" font-weight="800" fill="#e8e8ee" opacity=".75" text-anchor="middle" font-family="Sora,sans-serif">H</text>`;
      add("cores", `<circle cx="${f(cx - 8)}" cy="${f(cy - 8)}" r="1.2" fill="#7cff9a"/><circle cx="${f(cx + 8)}" cy="${f(cy + 8)}" r="1.2" fill="#7cff9a"/>`);
    } else if (b.tall) {
      const cx = roofX + b.w * 0.7, cy = roofY + b.d * 0.35;
      s += `<line x1="${f(cx)}" y1="${f(cy)}" x2="${f(cx + 3)}" y2="${f(cy - 14)}" stroke="#aaa" stroke-width="1"/>`;
      add("cores", `<circle cx="${f(cx + 3)}" cy="${f(cy - 14)}" r="1.8" fill="#ff2d2d" class="blink"/>`);
      add("glow", `<circle cx="${f(cx + 3)}" cy="${f(cy - 14)}" r="9" fill="#ff2d2d" class="blink" opacity=".6"/>`);
    } else {
      for (let k = 0; k < 2; k++) s += `<rect x="${f(roofX + 3 + R() * (b.w - 10))}" y="${f(roofY + 3 + R() * (b.d - 10))}" width="5" height="4" fill="#59606e"/>`;
    }
    // a neon sign on some low buildings, glow at the lobby of the tall ones
    if (!b.tall && R() < 0.3) {
      const c = ["#ff4fd8", "#3ff0ff", "#ffcc33", "#7dff6b"][Math.floor(R() * 4)];
      const nx = b.x + b.w * 0.2, ny = b.y + b.d - lift * 0.55;
      s += `<rect x="${f(nx)}" y="${f(ny)}" width="${f(b.w * 0.6)}" height="3.2" rx="1.6" fill="${c}"/>`;
      add("glow", `<rect x="${f(nx - 6)}" y="${f(ny - 6)}" width="${f(b.w * 0.6 + 12)}" height="15" rx="7" fill="${c}" opacity=".45"/>`);
    }
    if (b.tall) add("glow", `<ellipse cx="${f(b.x + b.w / 2)}" cy="${f(b.y + b.d + 3)}" rx="${f(b.w * 0.6)}" ry="7" fill="#ffd27a" opacity=".3"/>`);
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
    <pattern id="pave" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#2a2a33"/><path d="M0,0 H10 M0,0 V10" stroke="#33333d" stroke-width="1"/></pattern>
    <mask id="nohub"><rect x="-9999" y="-9999" width="99999" height="99999" fill="#fff"/><rect x="${M - HW - 18}" y="${M - HW - 18}" width="${2 * HW + 36}" height="${2 * HW + 36}" fill="#000"/></mask>
    <mask id="lanesonly"><rect x="-9999" y="-9999" width="99999" height="99999" fill="#000"/></mask>
    <filter id="bloom" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
    <radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  </defs>`;
  const order = ["ground", "water", "plaza", "walk", "road", "paint", "bridge", "trees", "hito", "bld", "props", "cars"];
  svg.innerHTML = defs + `<rect x="${-pad}" y="${-pad - 40}" width="${W + 2 * pad}" height="${H + 2 * pad + 40}" fill="#070a12"/>` +
    order.map((k) => `<g class="L-${k}">${(L[k] || []).join("")}</g>`).join("") +
    `<g class="L-glow" style="mix-blend-mode:screen" filter="url(#bloom)">${(L.glow || []).join("")}</g>` +
    `<g class="L-cores">${(L.cores || []).join("")}</g>` + `<g>${seams}</g>` +
    `<rect x="${-pad}" y="${-pad - 40}" width="${W + 2 * pad}" height="${H + 2 * pad + 40}" fill="url(#vig)" pointer-events="none"/>`;
}

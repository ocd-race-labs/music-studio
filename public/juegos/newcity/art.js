/* New City art: a night city drawn tile by tile in one SVG.
   A tile is 240 units with four arms from its middle to the middle of each side. An arm is an avenue (the game's
   street), a local street, a pedestrian walk (between downtown towers) or a river. The arms split the tile into
   four city blocks; every building stands on the edge of its block, facing a sidewalk.
   Each tile also has half a local street along every side, so two tiles side by side make one whole street,
   except along a side where downtown continues: there it is a pedestrian plaza.
   tile spec: { x, y, avenues: [sides], river: [sides], block: [sides] (downtown), hito: "tower",
                stop: true (a T of avenues), endAt: units (an avenue that ends before the middle), seed } */
const T = 240, M = 120;
const AV = 21, AVW = 8;       // avenue: half asphalt (two lanes each way and a median), sidewalk
const LO = 8, LOW = 6;        // local street: half asphalt (one lane each way), sidewalk
const PED = 9;                // pedestrian walk between towers, half width
const RV = 30, RVB = 6;       // river: half water, stone embankment
const SIDES = ["N", "E", "S", "W"];
const DIR = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const QUADS = { NW: ["N", "W"], NE: ["N", "E"], SE: ["S", "E"], SW: ["S", "W"] };

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f = (n) => Math.round(n * 10) / 10;

// what each arm of a tile is, and which of its four blocks are downtown
function arms(tile) {
  const down = new Set();
  for (const s of tile.block || []) for (const [q, v] of Object.entries(QUADS)) if (v.includes(s)) down.add(q);
  const a = {};
  for (const s of SIDES) {
    if ((tile.avenues || []).includes(s)) a[s] = "av";
    else if ((tile.river || []).includes(s)) a[s] = "river";
    else {
      const qs = Object.entries(QUADS).filter(([, v]) => v.includes(s)).map(([q]) => q);
      a[s] = qs.every((q) => down.has(q)) ? "ped" : "lo";
    }
  }
  return { a, down };
}
const half = (k) => (k === "av" ? AV + AVW : k === "lo" ? LO + LOW : k === "ped" ? PED : k === "river" ? RV + RVB : 0);
// the band along each side of the tile: half a local street, or a plaza where downtown runs on
function band(tile, down, s) {
  const qs = Object.entries(QUADS).filter(([, v]) => v.includes(s)).map(([q]) => q);
  return (tile.block || []).includes(s) && qs.every((q) => down.has(q)) ? "ped" : "lo";
}
const bandW = (k) => (k === "ped" ? 4 : k === "none" ? 0 : LO + LOW);

export function renderBoard(svg, tiles, areas = []) {
  const b0 = tiles.reduce((m, t) => ({ x0: Math.min(m.x0, t.x), y0: Math.min(m.y0, t.y), x1: Math.max(m.x1, t.x), y1: Math.max(m.y1, t.y) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
  const W = (b0.x1 - b0.x0 + 1) * T, H = (b0.y1 - b0.y0 + 1) * T, pad = 16, top = 70;
  svg.setAttribute("viewBox", `${-pad} ${-pad - top} ${W + 2 * pad} ${H + 2 * pad + top}`);
  const L = {}; const add = (k, s) => (L[k] = L[k] || []).push(s);
  const blds = [];

  tiles.forEach((tile) => {
    const ox = (tile.x - b0.x0) * T, oy = (tile.y - b0.y0) * T;
    const R = rng(tile.seed || (tile.x * 73856093) ^ (tile.y * 19349663));
    const g = (k, s) => add(k, `<g transform="translate(${ox},${oy})">${s}</g>`);
    const { a, down } = arms(tile);
    const avs = SIDES.filter((s) => a[s] === "av");
    const rs = SIDES.filter((s) => a[s] === "river");
    // a tile inside a stadium or a park: only the streets around the whole area, nothing inside
    const area = areas.find((ar) => tile.x >= ar.x && tile.x < ar.x + ar.w && tile.y >= ar.y && tile.y < ar.y + ar.h);
    const inArea = (x, y) => area && x >= area.x && x < area.x + area.w && y >= area.y && y < area.y + area.h;
    const bands = Object.fromEntries(SIDES.map((s) => [s, area ? (inArea(tile.x + DIR[s][0], tile.y + DIR[s][1]) ? "none" : "lo") : band(tile, down, s)]));

    g("ground", `<rect width="${T}" height="${T}" fill="#1b1d23"/>`);

    // the half local streets along the sides, with their sidewalks and parked cars
    for (const s of SIDES) {
      const k = bands[s], w = bandW(k);
      if (k === "none") continue;
      const r = s === "N" ? [0, 0, T, w] : s === "S" ? [0, T - w, T, w] : s === "W" ? [0, 0, w, T] : [T - w, 0, w, T];
      if (k === "ped") { g("walk", `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="url(#plaza)"/>`); continue; }
      const asp = s === "N" ? [0, 0, T, LO] : s === "S" ? [0, T - LO, T, LO] : s === "W" ? [0, 0, LO, T] : [T - LO, 0, LO, T];
      g("walk", `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="url(#side)"/>`);
      g("road", `<rect x="${asp[0]}" y="${asp[1]}" width="${asp[2]}" height="${asp[3]}" fill="url(#asph)"/>`);
      const line = s === "N" ? `M0,0.6 H${T}` : s === "S" ? `M0,${T - 0.6} H${T}` : s === "W" ? `M0.6,0 V${T}` : `M${T - 0.6},0 V${T}`;
      g("paint", `<path d="${line}" stroke="#d9a93a" stroke-width="1.1" stroke-dasharray="8 8" opacity=".7"/>`);
      for (let k2 = 0; k2 < 3; k2++) if (R() < 0.45) {
        const t = 0.15 + k2 * 0.3 + R() * 0.08, horiz = s === "N" || s === "S";
        const x = horiz ? T * t : s === "W" ? 4.5 : T - 4.5, y = horiz ? (s === "N" ? 4.5 : T - 4.5) : T * t;
        if (Math.abs((horiz ? x : y) - M) < 44) continue;
        add("cars", parked(ox + x, oy + y, horiz ? 0 : 90, R));
      }
      // street lamps on the sidewalk
      {
        const t = s === "N" || s === "W" ? 0.22 : 0.78;
        const horiz = s === "N" || s === "S", x = horiz ? T * t : s === "W" ? LO + 2 : T - LO - 2, y = horiz ? (s === "N" ? LO + 2 : T - LO - 2) : T * t;
        add("glowLow", `<ellipse cx="${f(ox + x)}" cy="${f(oy + y)}" rx="18" ry="14" fill="url(#sodium)"/>`);
        add("props", `<circle cx="${f(ox + x)}" cy="${f(oy + y)}" r=".9" fill="#ffcf80"/>`);
        // a red fire hydrant now and then
        if (R() < 0.35) add("props", `<circle cx="${f(ox + x + (horiz ? 26 : 0))}" cy="${f(oy + y + (horiz ? 0 : 26))}" r="1.3" fill="#d23a2a"/>`);
      }
    }

    if (area) return;
    // the urban highway on a viaduct along its arms: dark ground and pillars under it, the deck raised above
    if (rs.length) {
      const pts = rs.map((s) => [M + DIR[s][0] * M, M + DIR[s][1] * M]);
      const straight = rs.length === 2 && DIR[rs[0]][0] === -DIR[rs[1]][0] && DIR[rs[0]][1] === -DIR[rs[1]][1];
      const d = straight ? `M${pts[0][0]},${pts[0][1]} L${pts[1][0]},${pts[1][1]}` : `M${pts[0][0]},${pts[0][1]} Q${M},${M} ${pts[1][0]},${pts[1][1]}`;
      const at = (t) => {
        const [p0, p1] = pts, u = 1 - t;
        if (straight) return { x: p0[0] + (p1[0] - p0[0]) * t, y: p0[1] + (p1[1] - p0[1]) * t, dx: p1[0] - p0[0], dy: p1[1] - p0[1] };
        return { x: u * u * p0[0] + 2 * u * t * M + t * t * p1[0], y: u * u * p0[1] + 2 * u * t * M + t * t * p1[1], dx: 2 * u * (M - p0[0]) + 2 * t * (p1[0] - M), dy: 2 * u * (M - p0[1]) + 2 * t * (p1[1] - M) };
      };
      const EX = -2.5, EY = -7.3, HD = 33;
      g("court", `<path d="${d}" stroke="#111216" stroke-width="${2 * (RV + RVB)}" fill="none"/>`);
      for (let k = 0; k <= 8; k++) {
        const p = at(k / 8), l = Math.hypot(p.dx, p.dy) || 1, nx = -p.dy / l, ny = p.dx / l;
        for (const sd of [-1, 1]) g("shade", `<rect x="${f(p.x + nx * sd * 25 - 2.5)}" y="${f(p.y + ny * sd * 25 - 2.5)}" width="5" height="5" fill="#45474f"/><rect x="${f(p.x + nx * sd * 25 - 2.5)}" y="${f(p.y + ny * sd * 25 + 1.5)}" width="5" height="1.2" fill="#2b2c32"/>`);
      }
      g("shade", `<path d="${d}" transform="translate(5,8)" stroke="#000" stroke-width="${2 * HD}" fill="none" opacity=".45"/>`);
      let deck = "";
      // the sides of the deck, rising from the ground to the road surface
      for (let k = 1; k <= 4; k++) deck += `<path d="${d}" transform="translate(${f(EX * k / 5)},${f(EY * k / 5)})" stroke="#2a2c33" stroke-width="${2 * HD}" fill="none"/>`;
      // the deck: concrete barriers, three lanes each way, a median barrier
      deck += `<g transform="translate(${EX},${EY})"><path d="${d}" stroke="#7a7d86" stroke-width="${2 * HD}" fill="none"/><path d="${d}" stroke="#17191f" stroke-width="${2 * HD - 4}" fill="none"/>
        <path d="${d}" stroke="#d8dae0" stroke-width="${2 * 21 + 1}" stroke-dasharray="8 10" fill="none" opacity=".55"/><path d="${d}" stroke="#17191f" stroke-width="${2 * 21 - 1}" fill="none"/>
        <path d="${d}" stroke="#d8dae0" stroke-width="${2 * 11 + 1}" stroke-dasharray="8 10" fill="none" opacity=".55"/><path d="${d}" stroke="#17191f" stroke-width="${2 * 11 - 1}" fill="none"/>
        <path d="${d}" stroke="#8a8d96" stroke-width="3" fill="none"/></g>`;
      g("hwy", deck);
      // tall lamps on the median, and the traffic: cars, trucks, intercity buses
      for (let k = 0; k < 3; k++) {
        const p = at((k + 0.5) / 3);
        add("glow", `<circle cx="${f(ox + p.x + EX)}" cy="${f(oy + p.y + EY)}" r="26" fill="url(#led)"/>`);
        g("hwy", `<circle cx="${f(p.x + EX)}" cy="${f(p.y + EY)}" r="1.2" fill="#eef6ff"/>`);
      }
      for (const lane of [6, 16, 27, -6, -16, -27]) for (let c = 0; c < 2; c++) if (R() < 0.5) {
        const t = 0.1 + c * 0.45 + R() * 0.3, p = at(t), l = Math.hypot(p.dx, p.dy) || 1, nx = -p.dy / l, ny = p.dx / l;
        const ang = Math.atan2(p.dy, p.dx) * 180 / Math.PI + (lane < 0 ? 180 : 0);
        // driving on the right: the right of the direction of travel
        const kind = R() < 0.18 ? "truck" : R() < 0.1 ? "bus" : "car";
        add("hwy", car(ox + p.x + EX + nx * lane, oy + p.y + EY + ny * lane, f(ang), R, kind));
      }
    }

    // the arms: avenues with a median and four lanes, local streets, pedestrian walks
    for (const s of SIDES) {
      const k = a[s]; if (k === "river") continue;
      const [dx, dy] = DIR[s], end = k === "av" && tile.endAt ? tile.endAt : 0;
      // the arm runs from the middle (or from where a short avenue ends) to the side
      const rect = (hw) => {
        const from = end || 0;
        if (dx) { const x0 = dx < 0 ? 0 : M + from, w = M - from; return [dx < 0 ? x0 : x0, M - hw, w, 2 * hw].map((v, i) => (i === 0 && dx < 0 ? 0 : v)); }
        const y0 = dy < 0 ? 0 : M + from, h = M - from; return [M - hw, y0, 2 * hw, h];
      };
      if (k === "ped") { const [x, y, w, h] = rect(PED); g("walk", `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#plaza)"/>`); continue; }
      const hw = k === "av" ? AV : LO, sw = k === "av" ? AVW : LOW;
      let [x, y, w, h] = rect(hw + sw);
      if (dy < 0 && end) h = M - end; if (dx < 0 && end) w = M - end;
      g("walk", `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#side)"/>`);
      [x, y, w, h] = rect(hw);
      if (dy < 0 && end) h = M - end; if (dx < 0 && end) w = M - end;
      g("road", `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#asph)"/>`);
      const horiz = !!dx;
      if (k === "av") {
        // median with lamps, white lane lines
        g("paint", `<rect x="${horiz ? x : M - 2}" y="${horiz ? M - 2 : y}" width="${horiz ? w : 4}" height="${horiz ? 4 : h}" fill="#3b3e48"/>`);
        for (const off of [-10.5, 10.5]) g("paint", `<path d="${horiz ? `M${x},${M + off} h${w}` : `M${M + off},${y} v${h}`}" stroke="#e8e8ee" stroke-width="1" stroke-dasharray="7 9" opacity=".55"/>`);
        const along = (t, off) => (horiz ? [x + w * t, M + off] : [M + off, y + h * t]);
        const nearMid = (p) => Math.abs((horiz ? p[0] : p[1]) - M) < AV + 16;
        for (let i = 0; i < 6; i++) { const p = along((i + 0.5) / 6, 0); if (!nearMid(p)) g("paint", `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="2.6" fill="#1f3a2a"/><circle cx="${f(p[0] - .6)}" cy="${f(p[1] - .6)}" r="1.4" fill="#2d5238"/>`); }
        for (let i = 0; i < 2; i++) {
          const side = i ? 1 : -1, p = along(0.28 + i * 0.44, side * (AV + 3));
          if (nearMid(p)) continue;
          add("glowLow", `<ellipse cx="${f(ox + p[0])}" cy="${f(oy + p[1])}" rx="${horiz ? 24 : 18}" ry="${horiz ? 18 : 24}" fill="url(#led)"/>`);
          // its reflection on the wet asphalt, stretched toward the viewer
          const q = along(0.28 + i * 0.44, side * (AV - 6));
          add("glowLow", `<ellipse cx="${f(ox + q[0])}" cy="${f(oy + q[1] + 4)}" rx="${horiz ? 2.2 : 4}" ry="${horiz ? 7 : 2.5}" fill="#dfeeff" opacity=".22"/>`);
          add("props", `<circle cx="${f(ox + p[0])}" cy="${f(oy + p[1])}" r=".9" fill="#eaf4ff"/>`);
        }
        // turn arrows painted in the lanes before the crossing
        if (!end) for (const off of [6.5, 16]) {
          const p = along(dx < 0 || dy < 0 ? 0.62 : 0.38, (dx > 0 || dy < 0 ? 1 : -1) * -off);
          const ang = dx > 0 ? 180 : dx < 0 ? 0 : dy > 0 ? 270 : 90;
          g("paint", `<path transform="translate(${f(p[0])},${f(p[1])}) rotate(${ang})" d="M-5,0 H2 M2,-2.2 L5,0 L2,2.2 Z" stroke="#e8e8ee" stroke-width="1" fill="#e8e8ee" opacity=".55"/>`);
        }
        // traffic, driving on the right: cars, taxis, now and then a bus
        for (let c = 0; c < 4; c++) if (R() < 0.75) {
          const sign = c % 2 ? -1 : 1, lane = (c < 2 ? 6.5 : 16) * sign, t = 0.12 + (c / 4) * 0.7 + R() * 0.1;
          const kind = R() < 0.12 ? "bus" : R() < 0.25 ? "taxi" : "car";
          if (horiz) add("cars", car(ox + x + w * t, oy + M + lane, lane > 0 ? 0 : 180, R, kind));
          else add("cars", car(ox + M - lane, oy + y + h * t, lane > 0 ? 270 : 90, R, kind));
        }
      } else {
        if (R() < 0.4) {
          const p = horiz ? [x + w * 0.5, M] : [M, y + h * 0.5], ang = horiz ? (R() < 0.5 ? 0 : 180) : (R() < 0.5 ? 90 : 270);
          g("paint", `<path transform="translate(${f(p[0])},${f(p[1])}) rotate(${ang})" d="M-6,0 H3 M3,-2.4 L6.5,0 L3,2.4 Z" stroke="#e8e8ee" stroke-width="1" fill="#e8e8ee" opacity=".5"/>`);
        } else g("paint", `<path d="${horiz ? `M${x},${M} h${w}` : `M${M},${y} v${h}`}" stroke="#d9a93a" stroke-width="1.1" stroke-dasharray="8 8" opacity=".6"/>`);
        for (let i = 0; i < 3; i++) if (R() < 0.55) {
          const t = 0.2 + i * 0.3, p = horiz ? [x + w * t, M + (i % 2 ? 4.5 : -4.5)] : [M + (i % 2 ? 4.5 : -4.5), y + h * t];
          add("cars", parked(ox + p[0], oy + p[1], horiz ? 0 : 90, R));
        }
      }
      if (end) {
        // where a short avenue ends: a turning circle with a lookout
        const ex = M + dx * end, ey = M + dy * end;
        g("road", `<circle cx="${ex}" cy="${ey}" r="${AV + AVW}" fill="url(#side)"/><circle cx="${ex}" cy="${ey}" r="${AV}" fill="url(#asph)"/><circle cx="${ex}" cy="${ey}" r="8" fill="#3b3e48"/>`);
        add("glowLow", `<circle cx="${ox + ex}" cy="${oy + ey}" r="22" fill="url(#led)"/>`);
      }
    }
    // the crossing in the middle, with zebra crossings on the arms
    const live = SIDES.filter((s) => a[s] !== "river" && a[s] !== "ped" && !(a[s] === "av" && tile.endAt));
    const cw = live.length ? Math.max(...live.map((s) => (a[s] === "av" ? AV : LO))) : 0;
    const cs = avs.length && !tile.endAt ? AVW : LOW;
    if (!tile.hito && cw && live.length >= 2) {
      g("road", `<rect x="${M - cw - cs}" y="${M - cw - cs}" width="${2 * (cw + cs)}" height="${2 * (cw + cs)}" fill="url(#side)"/><rect x="${M - cw}" y="${M - cw}" width="${2 * cw}" height="${2 * cw}" fill="url(#asph)"/>`);
      if (avs.length) for (const s of live) {
        const hw = a[s] === "av" ? AV : LO, [dx, dy] = DIR[s], cx = M + dx * (cw + 6), cy = M + dy * (cw + 6);
        let z = "";
        for (let k = -hw + 2.5; k <= hw - 2.5; k += 4.5) z += dx ? `<rect x="${cx - 4.5}" y="${cy + k - 1.2}" width="9" height="2.4" fill="#e9e9ee"/>` : `<rect x="${cx + k - 1.2}" y="${cy - 4.5}" width="2.4" height="9" fill="#e9e9ee"/>`;
        g("paint", `<g opacity=".34" filter="url(#worn)">${z}</g>`);
      }
    }
    // traffic lights where four avenues cross; a stop sign on the side avenue of a T
    if (avs.length === 4) {
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], i) => {
        const x = ox + M + sx * (AV + 3), y = oy + M + sy * (AV + 3), ns = i % 2 === 0;
        add("props", `<rect x="${x - 1.8}" y="${y - 3.6}" width="3.6" height="7.2" rx="1" fill="#0d0e12"/>`);
        add("cores", `<circle cx="${x}" cy="${y - 1.8}" r="1.1" class="${ns ? "tl-r" : "tl-r2"}"/><circle cx="${x}" cy="${y + 1.8}" r="1.1" class="${ns ? "tl-g" : "tl-g2"}"/>`);
        add("glowLow", `<circle cx="${x}" cy="${y - 1.8}" r="8" class="${ns ? "tlg-r" : "tlg-r2"}"/><circle cx="${x}" cy="${y + 1.8}" r="8" class="${ns ? "tlg-g" : "tlg-g2"}"/>`);
        add("glowLow", `<ellipse cx="${x - sx * 8}" cy="${y + 10}" rx="3" ry="9" class="${ns ? "tlg-r" : "tlg-r2"}" style="opacity:.25"/><ellipse cx="${x - sx * 8 + 3}" cy="${y + 12}" rx="3" ry="9" class="${ns ? "tlg-g" : "tlg-g2"}" style="opacity:.25"/>`);
      });
    }
    if (avs.length === 3 && tile.stop) {
      const miss = SIDES.find((s) => !avs.includes(s)), stem = { N: "S", S: "N", E: "W", W: "E" }[miss];
      const [dx, dy] = DIR[stem];
      // on the sidewalk to the right of a car coming up the stem toward the crossing
      const x = ox + M + dx * (AV + 14) + (dy ? -dy * (AV + 4) : 0), y = oy + M + dy * (AV + 14) + (dx ? dx * (AV + 4) : 0);
      add("props", `<g transform="translate(${f(x)},${f(y)})"><polygon points="-2.6,-6.2 2.6,-6.2 6.2,-2.6 6.2,2.6 2.6,6.2 -2.6,6.2 -6.2,2.6 -6.2,-2.6" fill="#d42a2a" stroke="#fff" stroke-width="1"/><text y="1.7" font-size="3.8" font-weight="800" fill="#fff" text-anchor="middle" font-family="Sora,sans-serif">PARE</text></g>`);
      add("glowLow", `<circle cx="${f(x)}" cy="${f(y)}" r="12" fill="url(#redglow)"/>`);
      const lx = M + dx * (AV + 2), ly = M + dy * (AV + 2);
      g("paint", dx ? `<rect x="${lx - 1.2}" y="${dx > 0 ? M - AV : M}" width="2.4" height="${AV}" fill="#eee" opacity=".8"/>` : `<rect x="${dy > 0 ? M : M - AV}" y="${ly - 1.2}" width="${AV}" height="2.4" fill="#eee" opacity=".8"/>`);
    }

    // the blocks: four quadrants between the arms and the side bands
    for (const [q, [ns, ew]] of Object.entries(QUADS)) {
      // the N/S arm bounds the block in x, the E/W arm in y
      let x0 = ew === "W" ? bandW(bands.W) : M + half(a[ns]), x1 = ew === "W" ? M - half(a[ns]) : T - bandW(bands.E);
      let y0 = ns === "N" ? bandW(bands.N) : M + half(a[ew]), y1 = ns === "N" ? M - half(a[ew]) : T - bandW(bands.S);
      if (tile.hito) { const pz = 48; if (ew === "W") x1 = Math.min(x1, M - pz); else x0 = Math.max(x0, M + pz); if (ns === "N") y1 = Math.min(y1, M - pz); else y0 = Math.max(y0, M + pz); }
      if (tile.endAt) {
        // keep the blocks clear of the turning circle at the end of a short avenue
        const s = avs[0], ex = M + DIR[s][0] * tile.endAt, ey = M + DIR[s][1] * tile.endAt, r = AV + AVW + 3;
        if (DIR[s][1] && Math.sign(ey - M) === (ns === "N" ? -1 : 1)) { if (ew === "W") x1 = Math.min(x1, ex - r); else x0 = Math.max(x0, ex + r); }
      }
      if (x1 - x0 < 18 || y1 - y0 < 18) continue;
      if (rs.length === 2 && rs.includes(ns) && rs.includes(ew)) {
        g("court", `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="url(#plaza)"/>`);
        continue;
      }
      if (tile.ramp === q) {
        // the ramp runs down the outer side of this block; the block keeps the rest
        const reach = ramp(g, add, q, ox, oy);
        if (ew === "E") x1 = Math.min(x1, M + reach); else x0 = Math.max(x0, M - reach);
        if (ns === "S") y0 = Math.max(y0, M + 50); else y1 = Math.min(y1, M - 50);
      }
      const Rq = rng((tile.seed || 1) * 31 + q.charCodeAt(0) * 7 + q.charCodeAt(1));
      if (tile.civic && tile.civic.q === q) { civicBlock(blds, g, add, ox, oy, x0, y0, x1, y1, tile.civic.kind, Rq); continue; }
      if (down.has(q)) downtownBlock(blds, g, add, ox, oy, x0, y0, x1, y1, Rq);
      else cityBlock(blds, g, add, ox, oy, x0, y0, x1, y1, Rq);
    }
    // the landmark: the city's tallest tower on its own lit plaza
    if (tile.hito) {
      g("walk", `<rect x="${M - 46}" y="${M - 46}" width="92" height="92" fill="url(#plaza)"/><rect x="${M - 46}" y="${M - 46}" width="92" height="92" fill="none" stroke="#6a6e7a" stroke-width="1.5"/>`);
      for (let k = 0; k < 8; k++) { const an = k / 8 * Math.PI * 2, x = ox + M + Math.cos(an) * 40, y = oy + M + Math.sin(an) * 40; add("glowLow", `<circle cx="${f(x)}" cy="${f(y)}" r="14" fill="url(#lampcool)"/>`); add("props", `<circle cx="${f(x)}" cy="${f(y)}" r="1.6" fill="#eaf6ff"/>`); }
      blds.push({ x: ox + M - 24, y: oy + M - 24, w: 48, d: 48, h: 150, down: true, tower: true, s: 7 });
    }
  });

  for (const ar of areas) {
    const X = (ar.x - b0.x0) * T + LO + LOW, Y = (ar.y - b0.y0) * T + LO + LOW, AW = ar.w * T - 2 * (LO + LOW), AH = ar.h * T - 2 * (LO + LOW);
    if (ar.kind === "stadium") stadium(add, X, Y, AW, AH, rng(ar.seed || 5));
    else park(add, X, Y, AW, AH, rng(ar.seed || 9));
  }
  drawBuildings(blds, add);

  let seams = "";
  tiles.forEach((tile) => { const ox = (tile.x - b0.x0) * T, oy = (tile.y - b0.y0) * T; seams += `<rect x="${ox}" y="${oy}" width="${T}" height="${T}" fill="none" stroke="#fff" stroke-opacity=".04"/>`; });
  const order = ["ground", "court", "water", "walk", "road", "paint", "shade", "bridge", "props", "cars", "bld"];
  svg.innerHTML = DEFS + `<rect x="${-pad}" y="${-pad - top}" width="${W + 2 * pad}" height="${H + 2 * pad + top}" fill="#070a12"/>` +
    // the street level a touch soft, a low mist over it, then the buildings, then a thinner mist over all
    `<g filter="url(#soft)">${order.slice(0, -1).map((k) => `<g>${(L[k] || []).join("")}</g>`).join("")}</g>` +
    `<rect x="${-pad}" y="${-pad - top}" width="${W + 2 * pad}" height="${H + 2 * pad + top}" filter="url(#fog)" opacity=".22"/>` +
    // light at street level sits under the buildings, so a building hides the lamps behind it
    `<g style="mix-blend-mode:screen" filter="url(#bloom)">${(L.glowLow || []).join("")}</g>` +
    `<g>${(L.stad || []).join("")}</g><g>${(L.trees || []).join("")}</g>` +
    `<g>${(L.hwy || []).join("")}</g>` +
    `<g>${(L.bld || []).join("")}</g>` +
    `<g style="mix-blend-mode:screen" filter="url(#bloom)">${(L.glow || []).join("")}</g>` +
    `<g opacity=".55">${(L.haze || []).join("")}</g>` +
    `<rect x="${-pad}" y="${-pad - top}" width="${W + 2 * pad}" height="${H + 2 * pad + top}" filter="url(#fog)" opacity=".2"/>` +
    `<g>${(L.cores || []).join("")}</g><g>${seams}</g>` +
    `<rect x="${-pad}" y="${-pad - top}" width="${W + 2 * pad}" height="${H + 2 * pad + top}" fill="url(#vig)" pointer-events="none"/>`;
}

// an exit ramp: it leaves the highway's outer lane, runs alongside it while it comes down, then turns and becomes
// an ordinary street running to the side street at the tile edge. Returns how far it reaches into the block.
function ramp(g, add, q, ox, oy) {
  const fx = q.includes("E") ? 1 : -1, fy = q.includes("S") ? 1 : -1;
  const P = (x, y) => [M + fx * x, M + fy * y];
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
  const gd = `M${f(ground[0][0])},${f(ground[0][1] - fy * 6)} L${f(ground[1][0])},${f(ground[1][1])}`;
  g("walk", `<path d="${gd}" stroke="url(#side)" stroke-width="22" fill="none"/>`);
  g("road", `<path d="${gd}" stroke="url(#asph)" stroke-width="12" fill="none"/>`);
  g("paint", `<path transform="translate(${f(ground[0][0])},${f(M + fy * 92)}) rotate(${fy > 0 ? 90 : 270})" d="M-6,0 H3 M3,-2.4 L6.5,0 L3,2.4 Z" stroke="#e8e8ee" stroke-width="1" fill="#e8e8ee" opacity=".5"/>`);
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
  return 100 - 13;
}

// a fire station or a police station: one building for the whole block, its vehicles in front
function civicBlock(blds, g, add, ox, oy, x0, y0, x1, y1, kind, R) {
  const w = x1 - x0, h = y1 - y0;
  g("court", `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#side)"/>`);
  const bd = h * 0.58;
  blds.push({ x: ox + x0 + 4, y: oy + y0 + 4, w: w - 8, d: bd - 4, h: kind === "fire" ? 16 : 20, civic: kind, front: "S", s: Math.floor(R() * 1e9) });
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

// the stadium: a bowl of stands under a roof ring, the lit pitch, floodlight masts, car parks at the corners
function stadium(add, X, Y, W, H, R) {
  add("court", `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="url(#plaza)"/>`);
  // car parks in the four corners
  for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const pw = 96, ph = 120, px = X + (cx ? W - pw - 6 : 6), py = Y + (cy ? H - ph - 6 : 6);
    let s = `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="#2c2e36"/>`;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) {
      const x = px + 6 + c * 10, y = py + 8 + r * 28;
      s += `<path d="M${x},${y} v10" stroke="#9aa0ad" stroke-width=".5" opacity=".5"/>`;
      if (R() < 0.55) add("cars", parked(x + 5, y + 5, 90, R));
    }
    add("court", s);
    add("glowLow", `<circle cx="${px + pw / 2}" cy="${py + ph / 2}" r="60" fill="url(#led)"/>`);
  }
  const cx = X + W / 2, cy = Y + H / 2, rx = W * 0.4, ry = H * 0.36, hgt = 36, ex = -hgt * 0.18, ey = -hgt * 0.52;
  let s = `<ellipse cx="${cx + 9}" cy="${cy + 13}" rx="${rx}" ry="${ry}" fill="#000" opacity=".45"/>`;
  // the outer wall, rising in steps, with lit openings halfway up
  for (let k = 0; k <= 8; k++) s += `<ellipse cx="${f(cx + ex * k / 8)}" cy="${f(cy + ey * k / 8)}" rx="${rx}" ry="${ry}" fill="#2b2e38"/>`;
  s += `<ellipse cx="${f(cx + ex * 0.45)}" cy="${f(cy + ey * 0.45)}" rx="${rx}" ry="${ry}" fill="none" stroke="#ffd79a" stroke-width="2" stroke-dasharray="3 6" opacity=".55"/>`;
  const tx = cx + ex, ty = cy + ey;
  // the roof ring, then the stands stepping down toward the pitch
  s += `<ellipse cx="${f(tx)}" cy="${f(ty)}" rx="${rx}" ry="${ry}" fill="#c9ced8"/><ellipse cx="${f(tx)}" cy="${f(ty)}" rx="${rx - 3}" ry="${ry - 3}" fill="#dfe3ea"/>`;
  const tiers = [["#6e1f2c", 0.86], ["#7d2433", 0.8], ["#2a3f6e", 0.74], ["#2f4780", 0.68]];
  tiers.forEach(([c, k], i) => { const d = (i + 1) / 6; s += `<ellipse cx="${f(tx - ex * d)}" cy="${f(ty - ey * d)}" rx="${f(rx * k)}" ry="${f(ry * k)}" fill="${c}"/>`; });
  // seats lit in rows
  s += `<ellipse cx="${f(tx - ex * 0.5)}" cy="${f(ty - ey * 0.5)}" rx="${f(rx * 0.77)}" ry="${f(ry * 0.77)}" fill="none" stroke="#f3d7a0" stroke-width=".6" stroke-dasharray="1 2" opacity=".5"/>`;
  // the pitch: stripes and lines
  const pw = rx * 1.05, ph = ry * 1.2, px = tx - ex * 0.8 - pw / 2, py = ty - ey * 0.8 - ph / 2;
  s += `<rect x="${f(px - 6)}" y="${f(py - 6)}" width="${f(pw + 12)}" height="${f(ph + 12)}" rx="4" fill="#2f7a3a"/>`;
  for (let i = 0; i < 10; i++) s += `<rect x="${f(px)}" y="${f(py + i * ph / 10)}" width="${f(pw)}" height="${f(ph / 10)}" fill="${i % 2 ? "#337f3d" : "#3a8c45"}"/>`;
  s += `<g stroke="#f2fff2" stroke-width="1.2" fill="none" opacity=".9"><rect x="${f(px)}" y="${f(py)}" width="${f(pw)}" height="${f(ph)}"/><line x1="${f(px)}" y1="${f(py + ph / 2)}" x2="${f(px + pw)}" y2="${f(py + ph / 2)}"/><circle cx="${f(px + pw / 2)}" cy="${f(py + ph / 2)}" r="${f(pw * 0.14)}"/>
    <rect x="${f(px + pw * 0.2)}" y="${f(py)}" width="${f(pw * 0.6)}" height="${f(ph * 0.16)}"/><rect x="${f(px + pw * 0.2)}" y="${f(py + ph * 0.84)}" width="${f(pw * 0.6)}" height="${f(ph * 0.16)}"/>
    <rect x="${f(px + pw * 0.4)}" y="${f(py - 3)}" width="${f(pw * 0.2)}" height="3"/><rect x="${f(px + pw * 0.4)}" y="${f(py + ph)}" width="${f(pw * 0.2)}" height="3"/></g>`;
  add("stad", s);
  add("glow", `<ellipse cx="${f(px + pw / 2)}" cy="${f(py + ph / 2)}" rx="${f(pw * 0.7)}" ry="${f(ph * 0.65)}" fill="#f4fff0" opacity=".28"/>`);
  // floodlight masts at the four corners of the bowl
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const bx = cx + sx * rx * 0.78, by = cy + sy * ry * 0.78, mh = 90, top = [bx - mh * 0.18, by - mh * 0.52];
    add("stad", `<line x1="${f(bx)}" y1="${f(by)}" x2="${f(top[0])}" y2="${f(top[1])}" stroke="#9aa0ad" stroke-width="2"/><rect x="${f(top[0] - 7)}" y="${f(top[1] - 4)}" width="14" height="8" fill="#e9edf4"/>`);
    add("glow", `<circle cx="${f(top[0])}" cy="${f(top[1])}" r="34" fill="url(#flood)"/>`);
  }
}

// a city park: stone paving, lawns kept inside low curbs, trees to scale, benches, warm lamps, a fountain
function park(add, X, Y, W, H, R) {
  add("court", `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="url(#stone)"/>`);
  const cx = X + W / 2, cy = Y + H / 2, path = 26;
  // four lawns between the cross paths, each with rounded corners and a curb
  const lawns = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const lw = W / 2 - path - 30, lh = H / 2 - path - 30;
    const lx = sx < 0 ? X + 22 : cx + path, ly = sy < 0 ? Y + 22 : cy + path;
    lawns.push([lx, ly, lw, lh]);
    add("court", `<rect x="${f(lx)}" y="${f(ly)}" width="${f(lw)}" height="${f(lh)}" rx="14" fill="url(#grass)" stroke="#6b6e76" stroke-width="2"/>`);
  }
  // the fountain in the middle
  add("court", `<circle cx="${cx}" cy="${cy}" r="44" fill="#4d4a45"/><circle cx="${cx}" cy="${cy}" r="34" fill="#7b7f88"/><circle cx="${cx}" cy="${cy}" r="30" fill="#1d6f98"/><circle cx="${cx}" cy="${cy}" r="8" fill="#c9f3ff" class="spray"/>`);
  add("glowLow", `<circle cx="${cx}" cy="${cy}" r="46" fill="url(#cyanglow)"/>`);
  // benches along the paths, facing them
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) < 1) continue;
    const d = i * (W / 2 - 40) / 3;
    for (const sd of [-1, 1]) {
      add("props", `<rect x="${f(cx + d - 5)}" y="${f(cy + sd * (path - 3) - 1.2)}" width="10" height="2.6" rx=".8" fill="#7a5a3a"/>`);
      add("props", `<rect x="${f(cx + sd * (path - 3) - 1.2)}" y="${f(cy + d - 5)}" width="2.6" height="10" rx=".8" fill="#7a5a3a"/>`);
    }
  }
  // lamps along the paths: short posts, warm pools of light
  for (let i = -2; i <= 2; i++) {
    if (!i) continue;
    const d = i * (W / 2 - 20) / 2.2;
    for (const [x, y] of [[cx + d, cy - path + 4], [cx + d, cy + path - 4], [cx - path + 4, cy + d], [cx + path - 4, cy + d]]) {
      add("glowLow", `<circle cx="${f(x)}" cy="${f(y)}" r="20" fill="url(#sodium)"/>`);
      add("props", `<circle cx="${f(x)}" cy="${f(y)}" r="1" fill="#ffd28a"/>`);
    }
  }
  // trees: a crown of about 8 m across, raised above its shadow; some on the lawns, a row along the edge
  const trees = [];
  for (const [lx, ly, lw, lh] of lawns) for (let k = 0; k < 9; k++) trees.push([lx + 12 + R() * (lw - 24), ly + 12 + R() * (lh - 24), 7 + R() * 4]);
  for (let t = 0.06; t < 1; t += 0.11) { trees.push([X + 10, Y + H * t, 7]); trees.push([X + W - 10, Y + H * t, 7]); trees.push([X + W * t, Y + 10, 7]); trees.push([X + W * t, Y + H - 10, 7]); }
  trees.sort((a, b) => a[1] - b[1]);
  let ts = "";
  for (const [x, y, r] of trees) {
    ts += `<ellipse cx="${f(x + 3)}" cy="${f(y + 4)}" rx="${f(r)}" ry="${f(r * 0.8)}" fill="#000" opacity=".4"/><line x1="${f(x)}" y1="${f(y)}" x2="${f(x - 1.6)}" y2="${f(y - 6)}" stroke="#3a2a1e" stroke-width="1.6"/>`;
    ts += `<circle cx="${f(x - 2)}" cy="${f(y - 9)}" r="${f(r)}" fill="url(#tree)"/>`;
  }
  add("trees", ts);
  // a small café pavilion by the fountain
  add("props", `<rect x="${cx + 60}" y="${cy - 70}" width="26" height="18" fill="#3a3330"/><rect x="${cx + 58}" y="${cy - 76}" width="30" height="8" fill="#5d4a3e"/>`);
  add("glowLow", `<rect x="${cx + 56}" y="${cy - 52}" width="34" height="10" rx="5" fill="#ffc977" opacity=".35"/>`);
}

// an ordinary block: buildings around its edge, each facing its street, a courtyard in the middle
function cityBlock(blds, g, add, ox, oy, x0, y0, x1, y1, R) {
  const w = x1 - x0, h = y1 - y0, dep = Math.min(19, Math.floor(Math.min(w, h) / 2));
  g("court", `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#20222a"/>`);
  const open = w > 2 * dep + 10 && h > 2 * dep + 10;
  if (open) {
    const cx = x0 + dep + 2, cy = y0 + dep + 2, cw = w - 2 * dep - 4, chh = h - 2 * dep - 4;
    g("court", `<rect x="${cx}" y="${cy}" width="${cw}" height="${chh}" fill="url(#patio)"/>`);
    add("glowLow", `<circle cx="${f(ox + cx + cw / 2)}" cy="${f(oy + cy + chh / 2)}" r="${f(Math.min(cw, chh) * 0.5)}" fill="url(#sodium)"/>`);
    let lines = "";
    for (let px = cx + 4; px < cx + cw - 4; px += 8) lines += `<path d="M${f(px)},${cy + 2} v8 M${f(px)},${cy + chh - 10} v8" stroke="#9aa0ad" stroke-width=".6" opacity=".6"/>`;
    g("court", lines);
    for (let px = cx + 8; px < cx + cw - 4; px += 8) { if (R() < 0.45) add("cars", parked(ox + px, oy + cy + 6, 90, R)); if (chh > 24 && R() < 0.45) add("cars", parked(ox + px, oy + cy + chh - 6, 90, R)); }
  }
  const lots = [];
  const row = (ax, ay, len, horiz, front, depth) => {
    let p = 0;
    while (p < len - 4) {
      let lw = 15 + R() * 15;
      if (len - p - lw < 12) lw = len - p;
      lots.push(horiz ? [ax + p, ay, lw, depth, front] : [ax, ay + p, depth, lw, front]);
      p += lw;
    }
  };
  if (!open) {
    // a narrow block is built through, each building facing the longer street
    if (w >= h) { row(x0, y0, w, true, "S", h); } else row(x0, y0, h, false, "E", w);
  } else {
    row(x0, y0, w, true, "N", dep);
    row(x0, y1 - dep, w, true, "S", dep);
    row(x0, y0 + dep, h - 2 * dep, false, "W", dep);
    row(x1 - dep, y0 + dep, h - 2 * dep, false, "E", dep);
  }
  const tall = open && R() < 0.22 ? 0 : -1;
  lots.forEach(([x, y, lw, ld, front], i) => {
    const floors = front === "S" && open ? 2 + Math.floor(R() * 3) : 3 + Math.floor(R() * 6);
    if (i === tall) blds.push({ x: ox + x + 0.7, y: oy + y + 0.7, w: Math.max(lw, 26) - 1.4, d: ld - 1.4, h: 60 + R() * 45, down: true, front, s: Math.floor(R() * 1e9) });
    else blds.push({ x: ox + x + 0.7, y: oy + y + 0.7, w: lw - 1.4, d: ld - 1.4, h: floors * 4.4, down: false, front, s: Math.floor(R() * 1e9) });
  });
}

// a downtown block: a podium of shops covering the block, towers on it, a plaza at its foot
function downtownBlock(blds, g, add, ox, oy, x0, y0, x1, y1, R) {
  const w = x1 - x0, h = y1 - y0;
  g("court", `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="url(#plaza)"/>`);
  const m = 5;
  const pod = { x: ox + x0 + m, y: oy + y0 + m, w: w - 2 * m, d: h - 2 * m, h: 9, down: true, podium: true, s: Math.floor(R() * 1e9) };
  blds.push(pod);
  const n = pod.w > 64 && R() < 0.6 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const tw = Math.min(46, (pod.w - 10 - (n - 1) * 8) / n), td = Math.min(44, pod.d * (0.5 + R() * 0.25));
    const tx = pod.x + 5 + i * (tw + 8), ty = pod.y + 3 + R() * Math.max(0, pod.d - td - 10);
    blds.push({ x: tx, y: ty, w: tw, d: td, h: 70 + R() * 55, down: true, key: pod.y + pod.d + 0.01 + i * 0.001, s: Math.floor(R() * 1e9) });
  }
  for (let k = 0; k < 6; k++) add("cores", `<circle cx="${f(ox + x0 + 2 + R() * (w - 4))}" cy="${f(oy + y1 - 2 - R() * 3)}" r=".8" fill="#ffe9a8" class="twinkle" style="animation-delay:${(R() * 3).toFixed(2)}s"/>`);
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

// buildings seen from the south and a little to the east: the roof sits up and to the left of the footprint,
// the south and east walls show their floors of windows, with shops and the lobby lit at street level
function drawBuildings(blds, add) {
  const OX = 0.18, OY = 0.52;
  const pj = (x, y, h) => [x - h * OX, y - h * OY];
  const pt = (p) => `${f(p[0])},${f(p[1])}`;
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  blds.sort((a, b) => (a.key || a.y + a.d) - (b.key || b.y + b.d) || a.x - b.x);
  const PAL = { down: ["#1f2a3d", "#22303f", "#262a3a", "#1d2b36", "#2b2738"], low: ["#5a3a32", "#4d4f57", "#2b3a4a", "#6a6560", "#553f36", "#3f454e"] };
  const MAT = ["brick", "concrete", "glass", "render", "brick", "concrete"];
  for (const b of blds) {
    const R = rng(b.s), pi = Math.floor(R() * (b.down ? 5 : 6)), base = b.tower ? "#1c3346" : (b.down ? PAL.down : PAL.low)[pi], mat = b.down ? "" : MAT[pi];
    const B = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.d], [b.x, b.y + b.d]];
    const Rf = B.map(([x, y]) => pj(x, y, b.h));
    let s = "";
 if (b.civic) {
      const isF = b.civic === "fire";
      const col = isF ? "#7a2a24" : "#2c3a52";
      s = `<polygon points="${pt(B[1])} ${pt(B[2])} ${pt(Rf[2])} ${pt(Rf[1])}" fill="${col}" style="filter:brightness(.62)"/><polygon points="${pt(B[2])} ${pt(B[3])} ${pt(Rf[3])} ${pt(Rf[2])}" fill="${col}"/>`;
      const at = (u, v) => lerp(lerp(B[3], B[2], u), lerp(Rf[3], Rf[2], u), v);
      if (isF) for (let i = 0; i < 3; i++) { const u0 = 0.08 + i * 0.3, u1 = u0 + 0.24; s += `<polygon points="${pt(at(u0, 0))} ${pt(at(u1, 0))} ${pt(at(u1, 0.62))} ${pt(at(u0, 0.62))}" fill="#ffd08a" opacity=".85"/>`; }
      else { s += `<polygon points="${pt(at(0.05, 0.1))} ${pt(at(0.95, 0.1))} ${pt(at(0.95, 0.45))} ${pt(at(0.05, 0.45))}" fill="#cfe2ff" opacity=".7"/><polygon points="${pt(at(0.3, 0.62))} ${pt(at(0.7, 0.62))} ${pt(at(0.7, 0.85))} ${pt(at(0.3, 0.85))}" fill="#2e6bff"/>`; add("glow", `<polygon points="${pt(at(0.28, 0.58))} ${pt(at(0.72, 0.58))} ${pt(at(0.72, 0.9))} ${pt(at(0.28, 0.9))}" fill="#3b6dff" opacity=".5"/>`); }
      const cxr = (Rf[0][0] + Rf[2][0]) / 2, cyr = (Rf[0][1] + Rf[2][1]) / 2;
      s += `<polygon points="${Rf.map(pt).join(" ")}" fill="${col}" style="filter:brightness(1.4)"/><text x="${f(cxr)}" y="${f(cyr + 2.5)}" font-size="7" font-weight="800" fill="#f2f2f2" opacity=".85" text-anchor="middle" font-family="Sora,sans-serif">${isF ? "BOMBEROS" : "POLICÍA"}</text>`;
      add("bld", s);
      continue;
    }
    const style = b.tower ? "tower" : b.podium ? "podium" : b.down ? (R() < 0.45 ? "bands" : "grid") : "grid";
    const floorH = b.down ? 5 : 4.4;
    for (const [i, j, face, lum] of [[1, 2, "E", 0.62], [2, 3, "S", 1]]) {
      s += `<polygon points="${pt(B[i])} ${pt(B[j])} ${pt(Rf[j])} ${pt(Rf[i])}" fill="${base}" style="filter:brightness(${lum})"/>`;
      if (mat === "brick" || mat === "render") {
        let lines = "";
        const n = Math.floor(b.h / 2.2);
        for (let r = 1; r < n; r++) { const v = r / n, p0 = lerp(B[i], Rf[i], v), p1 = lerp(B[j], Rf[j], v); lines += `M${pt(p0)}L${pt(p1)}`; }
        s += `<path d="${lines}" stroke="${mat === "brick" ? "#2a1a16" : "#00000022"}" stroke-width=".35" opacity=".5"/>`;
      }
      const len = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]);
      const floors = Math.max(1, Math.floor(b.h / floorH)), cols = Math.max(1, Math.floor(len / (b.down ? 4.5 : 5)));
      const at = (u, v) => lerp(lerp(B[i], B[j], u), lerp(Rf[i], Rf[j], u), v);
      const quad = (u0, u1, v0, v1) => `M${pt(at(u0, v0))}L${pt(at(u1, v0))}L${pt(at(u1, v1))}L${pt(at(u0, v1))}Z`;
      let warm = "", cool = "", dark = "", shop = "";
      for (let r = 0; r < floors; r++) {
        const v0 = (r + 0.26) / floors, v1 = (r + 0.74) / floors;
        // the ground floor on the street side: shop windows and the lobby
        if (r === 0 && !b.tower && (b.podium || face === b.front)) { shop += quad(0.06, 0.94, 0.1, 0.85 / floors); continue; }
        if (style === "tower") { for (let c = 0; c < 7; c++) { const q = quad((c + 0.35) / 7, (c + 0.65) / 7, v0, v1); if ((r + c) % 3) cool += q; else warm += q; } continue; }
        if (style === "bands") { const q = quad(0.04, 0.96, v0, v1); if (R() < 0.35) cool += q; else dark += q; continue; }
        if (style === "podium") continue;
        for (let c = 0; c < cols; c++) {
          const q = quad((c + 0.22) / cols, (c + 0.78) / cols, v0, v1), x = R();
          const lit = b.down ? 0.34 : mat === "glass" ? 0.3 : 0.22; if (x < lit) warm += q; else if (x < lit + (b.down || mat === "glass" ? 0.12 : 0.04)) cool += q; else dark += q;
        }
      }
      if (dark) s += `<path d="${dark}" fill="#0b0e16" opacity=".75"/>`;
      if (warm) s += `<path d="${warm}" fill="#ffcf7a"/>`;
      if (cool) s += `<path d="${cool}" fill="${b.down ? "#9fdcff" : "#8fa6ff"}" opacity=".9"/>`;
      if (shop) s += `<path d="${shop}" fill="${["#ffd99a", "#ffe9c4", "#bfe9ff", "#ffb3d9"][Math.floor(R() * 4)]}" opacity=".85"/>`;
    }
    // shop windows throw their colour onto the sidewalk in front
    if (!b.tower && b.front && R() < 0.6) {
      const [dx, dy] = DIR[b.front], col = ["#ffcf8a", "#ffe6c0", "#bfe6ff", "#ffb8dc"][Math.floor(R() * 4)];
      const x = dx > 0 ? b.x + b.w : dx < 0 ? b.x - 5 : b.x + 1, y = dy > 0 ? b.y + b.d : dy < 0 ? b.y - 5 : b.y + 1;
      add("glowLow", `<rect x="${f(x)}" y="${f(y)}" width="${f(dx ? 5 : b.w - 2)}" height="${f(dy ? 5 : b.d - 2)}" rx="2" fill="${col}" opacity=".22"/>`);
    }
    // the roof
    const c = [(Rf[0][0] + Rf[2][0]) / 2, (Rf[0][1] + Rf[2][1]) / 2], inner = Rf.map((p) => lerp(p, c, 0.12));
    s += `<polygon points="${Rf.map(pt).join(" ")}" fill="${base}" style="filter:brightness(1.5)"/><polygon points="${inner.map(pt).join(" ")}" fill="${base}" style="filter:brightness(1.18)"/>`;
    if (b.tower) {
      const tp = pj(b.x + b.w / 2, b.y + b.d / 2, b.h + 50);
      s += `<polyline points="${pt(Rf[3])} ${pt(Rf[2])} ${pt(Rf[1])}" fill="none" stroke="#3ff0ff" stroke-width="1.4"/><line x1="${f(c[0])}" y1="${f(c[1])}" x2="${f(tp[0])}" y2="${f(tp[1])}" stroke="#d7dbe6" stroke-width="2"/>`;
      add("glow", `<polyline points="${pt(Rf[3])} ${pt(Rf[2])} ${pt(Rf[1])}" fill="none" stroke="#3ff0ff" stroke-width="2.4" opacity=".4"/><circle cx="${f(tp[0])}" cy="${f(tp[1])}" r="10" fill="#ff2d2d" class="blink" opacity=".7"/>`);
      add("cores", `<circle cx="${f(tp[0])}" cy="${f(tp[1])}" r="2.4" fill="#ff4040" class="blink"/>`);
    } else if (b.podium) {
      s += `<polygon points="${inner.map(pt).join(" ")}" fill="url(#plaza)" opacity=".8"/>`;
    } else if (b.down) {
      const rw = Math.hypot(Rf[1][0] - Rf[0][0], Rf[1][1] - Rf[0][1]), rd = Math.hypot(Rf[3][0] - Rf[0][0], Rf[3][1] - Rf[0][1]);
      if (b.h > 100 && rw > 30 && rd > 30 && R() < 0.6) {
        s += `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="8" fill="#2e3444" stroke="#e9e9ef" stroke-width="1.1"/><text x="${f(c[0])}" y="${f(c[1] + 3)}" font-size="8" font-weight="800" fill="#e9e9ef" text-anchor="middle" font-family="Sora,sans-serif">H</text>`;
      } else {
        const a0 = lerp(c, inner[1], 0.3), tp = pj(b.x + b.w * 0.6, b.y + b.d * 0.4, b.h + 22);
        s += `<line x1="${f(a0[0])}" y1="${f(a0[1])}" x2="${f(tp[0])}" y2="${f(tp[1])}" stroke="#b9bcc6" stroke-width="1"/>`;
        add("cores", `<circle cx="${f(tp[0])}" cy="${f(tp[1])}" r="1.7" fill="#ff2d2d" class="blink" style="animation-delay:${(R() * 1.6).toFixed(2)}s"/>`);
      }
      if (R() < 0.2) {
        const cc = ["#3ff0ff", "#ff4fd8", "#ffd27a"][Math.floor(R() * 3)];
        s += `<polyline points="${pt(Rf[3])} ${pt(Rf[2])} ${pt(Rf[1])}" fill="none" stroke="${cc}" stroke-width="1.1"/>`;
        add("glow", `<polyline points="${pt(Rf[3])} ${pt(Rf[2])} ${pt(Rf[1])}" fill="none" stroke="${cc}" stroke-width="2.2" opacity=".4"/>`);
      }
    } else if (R() < 0.3) {
      const kind = R(), q = inner.map((p) => lerp(p, c, 0.18)), poly = q.map(pt).join(" ");
      if (kind < 0.6) {
        // a terrace: decking, warm string lights, a couple of tables
        s += `<polygon points="${poly}" fill="#5b4636"/>`;
        for (let k = 0; k < 5; k++) { const p = lerp(q[0], q[1], (k + 0.5) / 5); add("cores", `<circle cx="${f(p[0])}" cy="${f(p[1] + 1)}" r=".6" fill="#ffe2a0"/>`); }
        add("glow", `<polygon points="${poly}" fill="#ffc977" opacity=".18"/>`);
      } else if (kind < 0.94) {
        s += `<polygon points="${poly}" fill="#22402c"/><circle cx="${f(c[0])}" cy="${f(c[1])}" r="2.2" fill="#2f5a3b"/>`;
      } else {
        // a lit pool
        const pq = q.map((p) => lerp(p, c, 0.25));
        s += `<polygon points="${q.map(pt).join(" ")}" fill="#8b8f98"/><polygon points="${pq.map(pt).join(" ")}" fill="#2ec7e6"/>`;
        add("glow", `<polygon points="${pq.map(pt).join(" ")}" fill="#4fe3ff" opacity=".45"/>`);
      }
    } else {
      for (let k = 0; k < 1 + Math.floor(R() * 2); k++) {
        const p = lerp(lerp(inner[0], inner[1], 0.2 + R() * 0.6), lerp(inner[3], inner[2], 0.2 + R() * 0.6), 0.2 + R() * 0.6);
        s += R() < 0.4 ? `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="2.4" fill="#6d5f55" stroke="#2a2422" stroke-width=".6"/>` : `<rect x="${f(p[0] - 2.2)}" y="${f(p[1] - 1.8)}" width="4.4" height="3.6" fill="#5f6570" stroke="#2a2d33" stroke-width=".5"/>`;
      }
      if (R() < 0.04) {
        const cc = ["#ff4fd8", "#3ff0ff", "#ffcc33"][Math.floor(R() * 3)], p0 = lerp(Rf[3], Rf[2], 0.2), p1 = lerp(Rf[3], Rf[2], 0.8);
        s += `<line x1="${f(p0[0])}" y1="${f(p0[1])}" x2="${f(p1[0])}" y2="${f(p1[1])}" stroke="${cc}" stroke-width="2" stroke-linecap="round"/>`;
        add("glow", `<line x1="${f(p0[0])}" y1="${f(p0[1])}" x2="${f(p1[0])}" y2="${f(p1[1])}" stroke="${cc}" stroke-width="8" stroke-linecap="round" opacity=".5"/>`);
      }
    }
    // tall buildings stand into the mist: a haze that thickens toward the top of the walls
    if (b.h > 45) {
      const hz = `<polygon points="${pt(B[1])} ${pt(B[2])} ${pt(B[3])} ${pt(Rf[3])} ${pt(Rf[0])} ${pt(Rf[1])}" fill="url(#mist)"/>`;
      s += `<g opacity="${Math.min(0.75, (b.h - 30) / 140).toFixed(2)}">${hz}</g>`;
    }
    add("bld", s);
  }
}

const DEFS = `<defs>
  <pattern id="asph" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#14161c"/><circle cx="2" cy="3" r=".5" fill="#1d2027"/><circle cx="6.5" cy="7" r=".45" fill="#1a1c22"/><circle cx="7" cy="1.5" r=".35" fill="#20232b"/></pattern>
  <radialGradient id="sodium"><stop offset="0" stop-color="#ffb24d" stop-opacity=".42"/><stop offset=".55" stop-color="#ff9a3c" stop-opacity=".12"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient>
  <radialGradient id="led"><stop offset="0" stop-color="#eef6ff" stop-opacity=".5"/><stop offset=".5" stop-color="#cfe4ff" stop-opacity=".14"/><stop offset="1" stop-color="#bcd8ff" stop-opacity="0"/></radialGradient>
  <linearGradient id="mist" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6f7f9c" stop-opacity="0"/><stop offset=".6" stop-color="#6f7f9c" stop-opacity=".25"/><stop offset="1" stop-color="#8a9ab6" stop-opacity=".5"/></linearGradient>
  <pattern id="grass" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#1d3a25"/><circle cx="1.5" cy="2" r=".6" fill="#25472e"/><circle cx="4.5" cy="4.6" r=".5" fill="#18321f"/></pattern>
  <pattern id="stone" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#5d5953"/><path d="M0,0 H12 M0,6 H12 M0,0 V6 M6,6 V12" stroke="#67635c" stroke-width=".7"/></pattern>
  <radialGradient id="flood"><stop offset="0" stop-color="#ffffff" stop-opacity=".8"/><stop offset=".3" stop-color="#f2ffe0" stop-opacity=".25"/><stop offset="1" stop-color="#e0ffd0" stop-opacity="0"/></radialGradient>
  <radialGradient id="cyanglow"><stop offset="0" stop-color="#8ff0ff" stop-opacity=".55"/><stop offset="1" stop-color="#2bb8ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="tree" cx=".38" cy=".35"><stop offset="0" stop-color="#3d7a4d"/><stop offset=".7" stop-color="#1d4a2f"/><stop offset="1" stop-color="#11301e"/></radialGradient>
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

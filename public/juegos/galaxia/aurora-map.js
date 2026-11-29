// Galaxia: the surface of Aurora, the first planet (very easy), as an SVG string in map units (800 × 1000).
// Shared by the planet page and the playable base. opts.labels = false leaves out the HUD labels.
const f = (n) => Math.round(n * 10) / 10;
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const MAP_W = 800, MAP_H = 1000;
export function auroraSurface(opts = {}) {
  const W = 800, H = 1000, OX = 0.18, OY = 0.52;
  const R0 = rng(21);
  const P = (pts) => pts.map((p) => f(p[0]) + "," + f(p[1])).join(" ");
  const blobPts = (cx, cy, r, R, n = 18, wob = 0.25, sy = 0.85) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = r * (1 + (R() - 0.5) * wob * 2); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k * sy]; });
  const smooth = (p) => { const n = p.length; let d = `M${f((p[0][0] + p[n - 1][0]) / 2)},${f((p[0][1] + p[n - 1][1]) / 2)}`; for (let i = 0; i < n; i++) { const q = p[i], q2 = p[(i + 1) % n]; d += ` Q${f(q[0])},${f(q[1])} ${f((q[0] + q2[0]) / 2)},${f((q[1] + q2[1]) / 2)}`; } return d + "Z"; };
  // a texture: noise mapped between two colours (and a grit layer), as a filter on whatever shape uses it
  const tex = (id, freq, c1, c2, seed, oct = 5, grit = 0.35) => {
    const h = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    const a = h(c1), b = h(c2);
    return `<filter id="${id}" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${oct}" seed="${seed}" result="n"/>
      <feColorMatrix in="n" type="matrix" values="${f((b[0] - a[0]) * 2.2)} 0 0 0 ${f(a[0] - (b[0] - a[0]) * 0.6)}  ${f((b[1] - a[1]) * 2.2)} 0 0 0 ${f(a[1] - (b[1] - a[1]) * 0.6)}  ${f((b[2] - a[2]) * 2.2)} 0 0 0 ${f(a[2] - (b[2] - a[2]) * 0.6)}  0 0 0 0 1" result="c"/>
      <feTurbulence type="fractalNoise" baseFrequency="${freq * 9}" numOctaves="2" seed="${seed + 1}" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${grit} 0 0 0 0" result="g2"/>
      <feComposite in="g2" in2="c" operator="over" result="cg"/><feComposite in="cg" in2="SourceAlpha" operator="in"/></filter>`;
  };
  // something standing: a prism over its footprint, side faces lit by where they face, a top
  const prism = (pts, h, top, light, dark, stroke = "#000") => {
    const tp = pts.map(([x, y]) => [x - OX * h, y - OY * h]);
    let s = "";
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], nx = b[1] - a[1], ny = -(b[0] - a[0]);
      if (nx * OX + ny * OY <= 0) continue;
      const lit = (-nx * 0.7 - ny * 0.7) / Math.hypot(nx, ny);
      s += `<polygon points="${P([a, b, tp[(i + 1) % pts.length], tp[i]])}" fill="${lit > -0.2 ? light : dark}" stroke="${stroke}" stroke-opacity=".35" stroke-width=".4"/>`;
    }
    return s + `<polygon points="${P(tp)}" fill="${top}" stroke="${stroke}" stroke-opacity=".4" stroke-width=".4"/>`;
  };
  // a crystal: a pointed prism, faceted, catching the light
  const crystal = (x, y, r, h, g, glow) => {
    const n = 6, rot = (x * 7 + y * 3) % 1, base = Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.283 + rot) * r, y + Math.sin(i / n * 6.283 + rot) * r * 0.7]);
    const mid = base.map(([px, py]) => [px - OX * h * 0.78, py - OY * h * 0.78]), tip = [x - OX * h, y - OY * h];
    let s = `<ellipse cx="${f(x + 2)}" cy="${f(y + 2)}" rx="${f(r * 1.6)}" ry="${f(r * 0.9)}" fill="#000" opacity=".45"/>`;
    for (let i = 0; i < n; i++) {
      const a = base[i], b = base[(i + 1) % n], nx = b[1] - a[1], ny = -(b[0] - a[0]);
      if (nx * OX + ny * OY <= 0) continue;
      const lit = (-nx * 0.7 - ny * 0.7) / Math.hypot(nx, ny);
      s += `<polygon points="${P([a, b, mid[(i + 1) % n], mid[i]])}" fill="url(#${g}${lit > 0.2 ? "L" : lit > -0.4 ? "M" : "D"})" stroke="#fff" stroke-opacity=".25" stroke-width=".3"/>`;
    }
    for (let i = 0; i < n; i++) { const a = mid[i], b = mid[(i + 1) % n], lit = Math.cos(i / n * 6.283 + rot + 2.3); s += `<polygon points="${P([a, b, tip])}" fill="url(#${g}${lit > 0.3 ? "L" : lit > -0.3 ? "M" : "D"})" stroke="#fff" stroke-opacity=".35" stroke-width=".25"/>`; }
    s += `<path d="M${f(mid[0][0])},${f(mid[0][1])} L${f(tip[0])},${f(tip[1])}" stroke="#fff" stroke-opacity=".7" stroke-width=".5"/>`;
    return s;
  };
  const cluster = (cx, cy, n, rr, hh, g, seed, spread = 24) => { rr *= 1.5; hh *= 1.6; const R = rng(seed), items = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * spread; items.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, rr * (0.6 + R() * 0.6), hh * (0.5 + R() * 0.8)]); } items.sort((a, b) => a[1] - b[1]); return items.map(([x, y, r, h]) => crystal(x, y, r, h, g)).join(""); };
  const rock = (x, y, r, h, R, col = ["#8a7a66", "#5e5244", "#3a322a"]) => { const pts = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.283 + R() * 0.5, k = r * (0.7 + R() * 0.5); return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.75]; }); return `<ellipse cx="${f(x + h * 0.25)}" cy="${f(y + h * 0.15)}" rx="${f(r * 1.3)}" ry="${f(r * 0.8)}" fill="#000" opacity=".4"/>` + prism(pts, h, col[0], col[1], col[2]); };

  let defs = `<defs>
  ${tex("t-low", 0.018, "#2e1f18", "#7a5640", 3, 6, 0.4)}
  ${tex("t-high", 0.024, "#5e4a3a", "#b89a76", 7, 6, 0.4)}
  ${tex("t-ice", 0.02, "#9fb6c4", "#eef6fa", 11, 4, 0.2)}
  ${tex("t-grass", 0.035, "#14301a", "#4e8a3a", 13, 6, 0.35)}
  ${tex("t-sand", 0.02, "#9a6e38", "#f4cf8a", 17, 5, 0.25)}
  ${tex("t-basalt", 0.03, "#0a0706", "#4a3026", 19, 5, 0.5)}
  ${tex("t-cliff", 0.05, "#1e1814", "#5a4a3c", 23, 4, 0.3)}
  <filter id="light" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="5" seed="4" result="n"/>
    <feDiffuseLighting in="n" surfaceScale="7" lighting-color="#fff"><feDistantLight azimuth="225" elevation="42"/></feDiffuseLighting></filter>
  <filter id="light2" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="turbulence" baseFrequency=".035" numOctaves="4" seed="9" result="n"/><feDiffuseLighting in="n" surfaceScale="3.5" lighting-color="#fff"><feDistantLight azimuth="225" elevation="50"/></feDiffuseLighting></filter>
  <filter id="soft"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="soft2"><feGaussianBlur stdDeviation="3.5"/></filter>
  <filter id="soft1"><feGaussianBlur stdDeviation="1.4"/></filter>
  <filter id="glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="water" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".015 .05" numOctaves="3" seed="2"><animate attributeName="baseFrequency" values=".015 .05;.016 .052;.015 .05" dur="6s" repeatCount="indefinite"/></feTurbulence><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .85  0 0 0 0 1  0 0 0 2.6 -1.7"/></filter>
  <pattern id="strata" width="8" height="6" patternUnits="userSpaceOnUse"><path d="M0,1 h8 M0,3.6 h8" stroke="#000" stroke-opacity=".35" stroke-width=".7"/><path d="M0,2.2 h8" stroke="#fff" stroke-opacity=".06" stroke-width=".5"/></pattern>
  <pattern id="dune" width="26" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="M0,7 Q6.5,2 13,7 T26,7" stroke="#5a4428" stroke-opacity=".22" fill="none" stroke-width="1.2"/><path d="M0,6 Q6.5,1 13,6 T26,6" stroke="#fff4dc" stroke-opacity=".14" fill="none" stroke-width=".6"/></pattern>
  <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4e2c4" stop-opacity=".7"/><stop offset=".5" stop-color="#f4e2c4" stop-opacity=".15"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
  <radialGradient id="ao" r=".5"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  <radialGradient id="vig" cx=".5" cy=".5" r=".72"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>
  <radialGradient id="glowY" r=".5"><stop offset="0" stop-color="#fff2c0" stop-opacity=".9"/><stop offset=".4" stop-color="#ffcf6b" stop-opacity=".45"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowP" r=".5"><stop offset="0" stop-color="#e6d2ff" stop-opacity=".9"/><stop offset=".4" stop-color="#a879ff" stop-opacity=".45"/><stop offset="1" stop-color="#a879ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowO" r=".5"><stop offset="0" stop-color="#ffe0b0" stop-opacity=".95"/><stop offset=".4" stop-color="#ff7a1f" stop-opacity=".5"/><stop offset="1" stop-color="#ff7a1f" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowG" r=".5"><stop offset="0" stop-color="#e8ffc8" stop-opacity=".8"/><stop offset=".4" stop-color="#7fe36a" stop-opacity=".35"/><stop offset="1" stop-color="#7fe36a" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowB" r=".5"><stop offset="0" stop-color="#e8faff" stop-opacity=".8"/><stop offset=".4" stop-color="#59d8ff" stop-opacity=".35"/><stop offset="1" stop-color="#59d8ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="pad" r=".5"><stop offset="0" stop-color="#5a5044"/><stop offset=".8" stop-color="#4a4238"/><stop offset="1" stop-color="#2a241e"/></radialGradient>`;
  // crystal faces: light, mid and dark of each material
  const FACES = { fe: ["#f4f2ee", "#9a958e", "#3a3734"], cu: ["#ffd2a8", "#c9773f", "#4a200a"], si: ["#f0fcff", "#8cc8e6", "#1e4a64"], ti: ["#ffffff", "#d4d9e0", "#7a828e"], ir: ["#f2e4ff", "#a879ff", "#2a0e5a"], pl: ["#fffbe6", "#ffcf6b", "#7a3c00"], ic: ["#ffffff", "#bfe4f4", "#4a7a96"] };
  for (const [k, [l, m, d]] of Object.entries(FACES)) defs += `<linearGradient id="${k}L" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="${l}"/><stop offset="1" stop-color="${m}"/></linearGradient><linearGradient id="${k}M" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${l}"/><stop offset="1" stop-color="${m}"/></linearGradient><linearGradient id="${k}D" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m}"/><stop offset="1" stop-color="${d}"/></linearGradient>`;
  // the legend's swatches use these names
  defs += `<linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2f0ec"/><stop offset=".5" stop-color="#8f8b85"/><stop offset="1" stop-color="#3a3836"/></linearGradient>
  <linearGradient id="copper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc99a"/><stop offset=".5" stop-color="#c9773f"/><stop offset="1" stop-color="#5a2a10"/></linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eefaff"/><stop offset=".5" stop-color="#8fc4dc"/><stop offset="1" stop-color="#2a5a72"/></linearGradient>
  <linearGradient id="tita" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#d6dbe2"/><stop offset="1" stop-color="#6e7682"/></linearGradient>
  <linearGradient id="iri" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0e2ff"/><stop offset=".45" stop-color="#a879ff"/><stop offset="1" stop-color="#2e1260"/></linearGradient>
  <linearGradient id="plasma" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffcf6b"/><stop offset="1" stop-color="#8a4a00"/></linearGradient>
  <clipPath id="mclip"><rect width="${W}" height="${H}"/></clipPath></defs>`;

  let s = defs + `<g clip-path="url(#mclip)">`;
  // ---------- ground: low ground everywhere, then the biomes ----------
  const R = rng(5);
  const full = `<rect width="${W}" height="${H}"`;
  s += `${full} fill="#000" filter="url(#t-low)"/>`;
  const zone = (pts, tx, extra = "") => `<path d="${smooth(pts)}" fill="#000" filter="url(#${tx})" ${extra}/>`;
  const valley = blobPts(150, 560, 175, R, 20, 0.25), dunes = blobPts(430, 880, 200, R, 18, 0.2, 0.7), basalt = blobPts(700, 820, 150, R, 16, 0.25);
  // soft biome edges: each zone painted twice, blurred under, crisp over
  for (const [pts, tx] of [[valley, "t-grass"], [dunes, "t-sand"], [basalt, "t-basalt"]]) s += `<g filter="url(#soft2)">${zone(pts, tx)}</g>${zone(pts.map(([x, y]) => [x + (150 - x) * 0.05, y]), tx, 'opacity=".9"')}`;
  s += `<path d="${smooth(dunes)}" fill="url(#dune)"/>`;
  // ---------- the sea in the east, below a shore cliff ----------
  const sea = "M590,-20 Q660,130 615,260 Q575,365 650,470 Q720,560 820,590 L820,-20 Z";
  s += `<path d="${sea}" fill="#0b2a3c"/><path d="${sea}" fill="none" stroke="#1e6a8a" stroke-width="26" stroke-opacity=".6" filter="url(#soft2)"/>`;
  s += `<clipPath id="seaclip"><path d="${sea}"/></clipPath><g clip-path="url(#seaclip)" opacity=".4"><rect x="560" y="-20" width="280" height="640" filter="url(#water)"/></g>`;
  s += `<path d="${sea}" fill="none" stroke="#dff4fa" stroke-width="2.2" stroke-opacity=".55" stroke-dasharray="16 10"><animate attributeName="stroke-dashoffset" from="0" to="52" dur="7s" repeatCount="indefinite"/></path>`;
  // ---------- the light: undulating relief over the low ground ----------
  s += `<g style="mix-blend-mode:multiply" opacity=".85">${full} filter="url(#light)"/></g>`;
  // the river from the ice, cutting the low ground
  const river = "M215,190 Q255,280 205,345 Q160,410 195,470 Q220,510 190,540";
  s += `<path d="${river}" fill="none" stroke="#120c08" stroke-width="16" stroke-linecap="round" opacity=".6" filter="url(#soft1)"/><path d="${river}" fill="none" stroke="#164a66" stroke-width="10" stroke-linecap="round"/><path d="${river}" fill="none" stroke="#9fe0f0" stroke-width="2.2" stroke-dasharray="9 14" opacity=".55" stroke-linecap="round"><animate attributeName="stroke-dashoffset" from="0" to="-46" dur="2.6s" repeatCount="indefinite"/></path>`;
  // ---------- lava channels in the basalt, glowing, smoking ----------
  const lava = ["M610,770 L628,782 L636,800 L652,812 L648,830 L668,842 L684,852", "M700,735 L694,754 L706,770 L702,788 L716,802 L712,822 L726,840 L720,868", "M740,815 L756,820 L762,836 L774,846 L772,862"];
  for (const d of lava) s += `<path d="${d}" stroke="#ff5a14" stroke-width="14" fill="none" opacity=".35" filter="url(#soft2)"/><path d="${d}" stroke="#1a0600" stroke-width="5.5" fill="none" stroke-linejoin="bevel"/><path d="${d}" stroke="#ff5a14" stroke-width="2.6" fill="none" stroke-linejoin="bevel" filter="url(#glow)"><animate attributeName="stroke" values="#ff5a14;#ffb347;#ff5a14" dur="3s" repeatCount="indefinite"/></path><path d="${d}" stroke="#fff0c0" stroke-width=".7" fill="none" stroke-linejoin="bevel" opacity=".85"/>`;
  s += `<ellipse cx="690" cy="810" rx="110" ry="80" fill="url(#glowO)" opacity=".22"/>`;

  // ---------- high ground: plateaus with cliff walls ----------
  const plateau = (pts, tx, wall = 18) => {
    const d = smooth(pts), dw = smooth(pts.map(([x, y]) => [x, y + wall]));
    let g = `<path d="${smooth(pts.map(([x, y]) => [x + 10, y + wall + 10]))}" fill="#000" opacity=".55" filter="url(#soft2)"/>`;
    g += `<path d="${dw}" fill="#000" filter="url(#t-cliff)"/><path d="${dw}" fill="url(#strata)"/><path d="${dw}" fill="#000" opacity=".25"/>`;
    g += `<path d="${d}" fill="#000" filter="url(#${tx})"/><g style="mix-blend-mode:multiply" opacity=".75"><path d="${d}" fill="#fff" filter="url(#light2)"/></g><path d="${d}" fill="none" stroke="url(#rim)" stroke-width="2.4"/>`;
    return g;
  };
  // the main base: a wide plateau in the middle, a ramp down to the south west
  const main = blobPts(410, 480, 150, rng(41), 22, 0.15, 0.82);
  s += plateau(main, "t-high", 20);
  s += `<g style="mix-blend-mode:multiply" opacity=".6"><path d="${smooth(main)}" fill="#fff" filter="url(#light)"/></g>`;
  // the ramp: a sloped road down the cliff, with steps of light
  s += `<path d="M282,552 L334,530 L362,604 L300,628 Z" fill="#000" filter="url(#t-high)"/><path d="M282,552 L334,530 L362,604 L300,628 Z" fill="#000" opacity=".18"/><path d="M282,552 L300,628 M334,530 L362,604" stroke="#f4e2c4" stroke-opacity=".55" stroke-width="1.6"/>`;
  for (let k = 0; k < 6; k++) s += `<path d="M${f(288 + k * 2.6)},${f(562 + k * 10)} L${f(332 + k * 3.6)},${f(543 + k * 10)}" stroke="#000" stroke-opacity=".25" stroke-width="1.2"/>`;
  // the north east plateau (mountains, titanium) and the ice plateau in the north west
  const ne = blobPts(520, 165, 115, rng(44), 18, 0.25, 0.8), ice = blobPts(140, 95, 160, rng(46), 18, 0.2, 0.75);
  s += plateau(ice, "t-ice", 14) + plateau(ne, "t-high", 24);
  s += `<g style="mix-blend-mode:multiply" opacity=".7"><path d="${smooth(ne)}" fill="#fff" filter="url(#light)"/></g>`;
  // ice cracks
  s += `<path d="M60,70 l40,22 l18,-12 l30,26 M120,150 l26,-20 l34,8 M200,60 l-14,34 l22,24" stroke="#4a7a96" stroke-width="1.2" fill="none" opacity=".7"/><path d="M60,70 l40,22 l18,-12 l30,26" stroke="#fff" stroke-width=".5" fill="none" opacity=".6" transform="translate(-.8 -.8)"/>`;

  // ---------- the landing pad on the main plateau ----------
  s += `<ellipse cx="410" cy="480" rx="78" ry="64" fill="url(#pad)"/><ellipse cx="410" cy="480" rx="78" ry="64" fill="url(#ao)"/>`;
  s += `<ellipse cx="410" cy="480" rx="66" ry="54" fill="none" stroke="#ff9f2e" stroke-width="2" stroke-dasharray="12 8" opacity=".85"><animate attributeName="stroke-dashoffset" from="0" to="40" dur="3s" repeatCount="indefinite"/></ellipse>`;
  s += `<path d="M385,480 h50 M410,460 v40" stroke="#ff9f2e" stroke-width="2.2" opacity=".85"/>${opts.labels === false ? "" : `<text x="410" y="560" font-family="Orbitron,sans-serif" font-size="10" font-weight="800" letter-spacing="3" fill="#ff9f2e" text-anchor="middle" opacity=".9">ZONA DE ATERRIZAJE</text>`}`;
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = f(410 + Math.cos(a) * 80), y = f(480 + Math.sin(a) * 66); s += `<circle cx="${x}" cy="${y}" r="5" fill="url(#glowY)"><animate attributeName="opacity" values=".3;1;.3" dur="1.6s" begin="${f(i * 0.2)}s" repeatCount="indefinite"/></circle><circle cx="${x}" cy="${y}" r="1.3" fill="#fff6d8"/>`; }

  // ---------- everything that stands, sorted by where it touches the ground ----------
  const items = [];
  const put = (y, svg) => items.push([y, svg]);
  // iron: two big fields of metallic crystal at the edge of the base, like an RTS mineral line
  for (const [cx, cy, sd] of [[330, 405, 3], [500, 560, 4]]) put(cy, `<ellipse cx="${cx}" cy="${cy}" rx="44" ry="26" fill="#000" opacity=".3" filter="url(#soft2)"/>` + cluster(cx, cy, 12, 5, 16, "fe", sd, 34));
  // copper: crystals on the plateau's north rim, with green patina
  put(372, cluster(470, 372, 9, 4.6, 14, "cu", 9, 28) + Array.from({ length: 12 }, (_, i) => { const r = rng(90 + i); return `<circle cx="${f(470 + (r() - 0.5) * 70)}" cy="${f(380 + (r() - 0.5) * 30)}" r="${f(1.4 + r() * 2)}" fill="#3fae84" opacity=".75"/>`; }).join(""));
  // titanium: white hexagonal columns on the mountain plateau
  { const r = rng(14); for (let i = 0; i < 14; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 34, x = 540 + Math.cos(a) * d, y = 175 + Math.sin(a) * d * 0.7, rr = 4 + r() * 3, h = 10 + r() * 18; put(y, `<ellipse cx="${f(x + 3)}" cy="${f(y + 2)}" rx="${f(rr * 1.3)}" ry="${f(rr * 0.8)}" fill="#000" opacity=".4"/>` + prism(Array.from({ length: 6 }, (_, k) => [x + Math.cos(k * 1.047) * rr, y + Math.sin(k * 1.047) * rr * 0.75]), h, "url(#tiL)", "url(#tiM)", "url(#tiD)", "#2a2e35")); } }
  // silicon: blue glass shards rising from the dunes
  put(860, cluster(450, 860, 14, 4, 18, "si", 11, 36) + `<ellipse cx="450" cy="850" rx="60" ry="34" fill="url(#glowB)" opacity=".35"/>`);
  // iridium: deep in a crater on the main plateau's east edge, glowing purple
  put(470, `<ellipse cx="560" cy="470" rx="30" ry="22" fill="#0a0612"/><ellipse cx="560" cy="470" rx="30" ry="22" fill="none" stroke="#8a7458" stroke-width="3" opacity=".7"/><ellipse cx="560" cy="470" rx="44" ry="34" fill="url(#glowP)"><animate attributeName="opacity" values=".5;1;.5" dur="3s" repeatCount="indefinite"/></ellipse>` + cluster(560, 474, 8, 3.4, 14, "ir", 17, 14));
  // plasma: a golden geode at the edge of the basalt, pulsing
  put(700, `<ellipse cx="660" cy="700" rx="50" ry="40" fill="url(#glowY)"><animate attributeName="opacity" values=".6;1;.6" dur="2.2s" repeatCount="indefinite"/></ellipse><ellipse cx="660" cy="702" rx="22" ry="15" fill="#1e1206" stroke="#6a4a20" stroke-width="2.4"/>` + cluster(660, 702, 9, 3.6, 18, "pl", 33, 12));
  // fuel: gas geysers with raised rims, venting plumes
  for (const [x, y, d] of [[640, 880, 0], [722, 905, 0.9], [760, 770, 1.7]]) put(y, prism(Array.from({ length: 10 }, (_, k) => [x + Math.cos(k * 0.628) * 11, y + Math.sin(k * 0.628) * 8]), 5, "#2a2220", "#4a3a32", "#1a1412") + `<ellipse cx="${f(x - 1)}" cy="${f(y - 2.6)}" rx="6" ry="4.4" fill="url(#glowO)"/>` +
    [0, 0.7, 1.4].map((k) => `<circle cx="${x}" cy="${y - 3}" r="6" fill="#ffcf9a" opacity=".5" filter="url(#soft2)"><animate attributeName="cy" values="${y - 3};${y - 60}" dur="2.4s" begin="${d + k}s" repeatCount="indefinite"/><animate attributeName="r" values="5;20" dur="2.4s" begin="${d + k}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".55;0" dur="2.4s" begin="${d + k}s" repeatCount="indefinite"/></circle>`).join(""));
  // food: the fertile valley. A carpet of alien moss and low plants, rosettes of blade leaves, fern trees whose
  // layered fronds catch the light, hanging seed pods that glow, violet blooms; a small spring pond.
  { const r = rng(41), inV = (x, y, k = 1) => Math.hypot(x - 150, (y - 560) * 1.15) < 165 * k && Math.hypot(x - 410, (y - 480) * 1.2) > 165 && !(x > 270 && y > 520 && y < 640) && Math.hypot(x - 205, (y - 560) * 1.4) > 30;
    // the pond, fed by the river
    s += `<path d="${smooth(blobPts(205, 560, 26, rng(43), 12, 0.25, 0.7))}" fill="#0c2a30" stroke="#3f7a6a" stroke-width="3" stroke-opacity=".6"/><path d="${smooth(blobPts(205, 560, 18, rng(44), 10, 0.2, 0.7))}" fill="#14505a" opacity=".7"/><ellipse cx="200" cy="556" rx="8" ry="2" fill="#bff4ff" opacity=".35"><animate attributeName="opacity" values=".15;.45;.15" dur="3s" repeatCount="indefinite"/></ellipse>`;
    // moss: thousands of tiny tufts in two greens
    let moss = "";
    for (let i = 0; i < 1600; i++) { const x = r() * 330 - 15, y = 400 + r() * 320; if (!inV(x, y, 0.98)) continue; const c = ["#2f6a4a", "#3f8a5a", "#1e4a34", "#5aa86a"][Math.floor(r() * 4)], a = r() * 6.283, l = 1.4 + r() * 2.2; moss += `<path d="M${f(x)},${f(y)} l${f(Math.cos(a) * l)},${f(Math.sin(a) * l * 0.6 - l * 0.6)}" stroke="${c}" stroke-width="1" stroke-linecap="round"/>`; }
    s += `<g opacity=".9">${moss}</g>`;
    const leaf = (x, y, a, len, w, c1, c2) => { const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len * 0.75, nx = -Math.sin(a) * w, ny = Math.cos(a) * w * 0.75;
      return `<path d="M${f(x)},${f(y)} Q${f((x + ex) / 2 + nx)},${f((y + ey) / 2 + ny)} ${f(ex)},${f(ey)} Q${f((x + ex) / 2 - nx)},${f((y + ey) / 2 - ny)} ${f(x)},${f(y)} Z" fill="${Math.cos(a + 2.36) > 0 ? c1 : c2}"/><path d="M${f(x)},${f(y)} L${f(ex)},${f(ey)}" stroke="#d8ffd0" stroke-opacity=".3" stroke-width=".35"/>`; };
    // rosettes: low star plants of blade leaves, some tipped with light
    for (let i = 0; i < 90; i++) { const x = r() * 300, y = 410 + r() * 300; if (!inV(x, y, 0.95)) continue; const n = 7, L = 4 + r() * 4, rot = r(); let g = `<ellipse cx="${f(x + 1.5)}" cy="${f(y + 1.5)}" rx="${f(L)}" ry="${f(L * 0.6)}" fill="#000" opacity=".35"/>`;
      for (let k = 0; k < n; k++) g += leaf(x, y, k / n * 6.283 + rot, L, L * 0.18, "#6ad08a", "#1f5a3a");
      if (r() < 0.4) g += `<circle cx="${f(x)}" cy="${f(y)}" r="1.3" fill="#e8ffc8" filter="url(#glow)"><animate attributeName="opacity" values=".4;1;.4" dur="${f(1.6 + r() * 2)}s" repeatCount="indefinite"/></circle>`;
      put(y, g); }
    // violet blooms in clusters
    for (let i = 0; i < 14; i++) { const cx = r() * 300, cy = 420 + r() * 280; if (!inV(cx, cy, 0.9)) continue; let g = ""; for (let k = 0; k < 6; k++) { const x = cx + (r() - 0.5) * 14, y = cy + (r() - 0.5) * 9; g += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.2 + r())}" fill="#c08aff"/><circle cx="${f(x - 0.4)}" cy="${f(y - 0.4)}" r=".5" fill="#fff" opacity=".8"/>`; } put(cy, `<g filter="url(#glow)" opacity=".9">${g}</g>`); }
    // fern trees: a trunk leaning with the view, two layers of fronds, glowing pods hanging under
    for (let i = 0; i < 60; i++) { const x = 10 + r() * 280, y = 420 + r() * 280; if (!inV(x, y, 0.85) || Math.hypot(x - 205, y - 560) < 34) continue;
      const h = 18 + r() * 20, R2 = 11 + r() * 11, tx = x - OX * h, ty = y - OY * h, rot = r() * 6.283, sway = f(1 + r() * 1.5);
      let g = `<ellipse cx="${f(x + R2 * 0.5)}" cy="${f(y + R2 * 0.25)}" rx="${f(R2 * 1.1)}" ry="${f(R2 * 0.6)}" fill="#000" opacity=".45" filter="url(#soft1)"/>`;
      g += `<path d="M${f(x)},${f(y)} Q${f((x + tx) / 2 + 2)},${f((y + ty) / 2)} ${f(tx)},${f(ty)}" stroke="#2a1c12" stroke-width="2.6" fill="none"/><path d="M${f(x - 0.6)},${f(y)} Q${f((x + tx) / 2 + 1.4)},${f((y + ty) / 2)} ${f(tx - 0.6)},${f(ty)}" stroke="#6a4a30" stroke-width=".8" fill="none"/>`;
      let fr = "";
      for (let k = 0; k < 9; k++) fr += leaf(tx, ty, k / 9 * 6.283 + rot, R2, R2 * 0.22, "#4fbf7a", "#153e2a");
      for (let k = 0; k < 7; k++) fr += leaf(tx, ty, k / 7 * 6.283 + rot + 0.4, R2 * 0.62, R2 * 0.2, "#8ae89a", "#2a6a44");
      fr += `<circle cx="${f(tx)}" cy="${f(ty)}" r="${f(R2 * 0.16)}" fill="#1e4a30"/>`;
      for (let k = 0; k < 3; k++) { const a = rot + k * 2.1; fr += `<circle cx="${f(tx + Math.cos(a) * R2 * 0.42)}" cy="${f(ty + Math.sin(a) * R2 * 0.32)}" r="${f(1.1 + r() * 0.6)}" fill="#f4ffb0" filter="url(#glow)"><animate attributeName="opacity" values=".35;1;.35" dur="${f(1.8 + r() * 1.8)}s" begin="${f(r() * 2)}s" repeatCount="indefinite"/></circle>`; }
      g += `<g>${fr}<animateTransform attributeName="transform" type="rotate" values="-${sway} ${f(x)} ${f(y)};${sway} ${f(x)} ${f(y)};-${sway} ${f(x)} ${f(y)}" dur="${f(3 + r() * 2.5)}s" repeatCount="indefinite"/></g>`;
      put(y, g); }
    // a soft green glow over the valley at night-light level, and fireflies drifting
    s += `<ellipse cx="150" cy="560" rx="150" ry="110" fill="url(#glowG)" opacity=".18"/>`;
    for (let i = 0; i < 18; i++) { const x = 40 + r() * 230, y = 440 + r() * 240; if (!inV(x, y, 0.9)) continue; put(1000, `<circle cx="${f(x)}" cy="${f(y)}" r="1" fill="#eaffb0" filter="url(#glow)"><animate attributeName="cx" values="${f(x)};${f(x + 12)};${f(x - 6)};${f(x)}" dur="${f(5 + r() * 5)}s" repeatCount="indefinite"/><animate attributeName="cy" values="${f(y)};${f(y - 8)};${f(y + 5)};${f(y)}" dur="${f(4 + r() * 5)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;0" dur="${f(2 + r() * 3)}s" repeatCount="indefinite"/></circle>`); }
  }
  // ice spikes on the ice plateau
  put(110, cluster(120, 110, 10, 4.4, 20, "ic", 51, 50));
  // rocks and boulders everywhere off the base
  { const r = rng(61); for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H; if (Math.hypot(x - 410, (y - 480) * 1.2) < 175) continue; if (x > 600 && y < 560 && x > 620 - (y - 260) * 0.1) continue; const rr = 2 + r() * 6; put(y, rock(x, y, rr, rr * (0.6 + r() * 0.9), r, x > 590 && y > 700 ? ["#4a3e38", "#2e2622", "#140f0d"] : undefined)); } }
  // an old wreck half buried in the sand: a story on the map
  put(940, `<g transform="rotate(-24 300 940)">${prism([[270, 930], [330, 930], [338, 946], [262, 946]], 6, "#6e6a64", "#4a4642", "#2a2826", "#000")}<rect x="276" y="924" width="10" height="6" fill="#ff9f2e" opacity=".6" transform="translate(-1 -3)"/><circle cx="324" cy="928" r="2" fill="#ff3a2a"><animate attributeName="opacity" values="0;1;0" dur="1.8s" repeatCount="indefinite"/></circle></g>`);
  // a beacon at the head of the ramp
  put(540, prism([[322, 536], [328, 536], [328, 542], [322, 542]], 16, "#9aa1ad", "#5e6470", "#2a2e35") + `<circle cx="${f(325 - OX * 16)}" cy="${f(539 - OY * 16)}" r="5" fill="url(#glowY)"><animate attributeName="opacity" values=".2;1;.2" dur="1.2s" repeatCount="indefinite"/></circle>`);
  items.sort((a, b) => a[0] - b[0]);
  s += items.map((i) => i[1]).join("");

  // ---------- atmosphere: fog, dust, cloud shadows, vignette ----------
  s += `<g opacity=".16"><ellipse cx="200" cy="300" rx="130" ry="60" fill="#000" filter="url(#soft)"/><ellipse cx="620" cy="720" rx="150" ry="70" fill="#000" filter="url(#soft)"/><animateTransform attributeName="transform" type="translate" values="-150 0;900 0" dur="80s" repeatCount="indefinite"/></g>`;
  s += `<g opacity=".12"><ellipse cx="300" cy="680" rx="160" ry="40" fill="#dfe8f0" filter="url(#soft)"/><ellipse cx="560" cy="320" rx="120" ry="30" fill="#dfe8f0" filter="url(#soft)"/><animateTransform attributeName="transform" type="translate" values="0 0;60 10;0 0" dur="20s" repeatCount="indefinite"/></g>`;
  { const r = rng(71); for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H; s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.6 + r())}" fill="#f4e6cc" opacity=".35"><animate attributeName="cx" values="${f(x)};${f(x + 60)}" dur="${f(6 + r() * 8)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.5;0" dur="${f(6 + r() * 8)}s" repeatCount="indefinite"/></circle>`; } }
  s += `${full} fill="url(#vig)" pointer-events="none"/>`;
  // ---------- HUD labels: a thin leader line to each deposit ----------
  const tag = (x, y, lx, ly, name, tier, c) => `<g><path d="M${x},${y} L${lx},${ly + 8}" stroke="${c}" stroke-width=".8" opacity=".8"/><circle cx="${x}" cy="${y}" r="2" fill="${c}"/><g transform="translate(${lx} ${ly})"><rect x="0" y="-2" width="${f(Math.max(name.length * 7.2, tier.length * 6) + 14)}" height="24" fill="#05060a" opacity=".78"/><rect x="0" y="-2" width="2" height="24" fill="${c}"/><text x="8" y="9" font-family="Orbitron,sans-serif" font-size="9.5" font-weight="800" letter-spacing="1.5" fill="#f1e9dc">${name}</text><text x="8" y="19" font-family="Chakra Petch,sans-serif" font-size="8" font-weight="700" letter-spacing="2" fill="${c}">${tier}</text></g></g>`;
  if (opts.labels !== false) s += tag(318, 388, 236, 350, "HIERRO", "COMÚN", "#d9d4cc") + tag(512, 548, 520, 612, "HIERRO", "COMÚN", "#d9d4cc") + tag(470, 358, 392, 316, "COBRE", "COMÚN", "#c9864f") +
    tag(540, 160, 600, 96, "TITANIO", "MEDIO", "#e6e2da") + tag(450, 846, 470, 778, "SILICIO", "MEDIO", "#9fb8c8") + tag(560, 462, 600, 400, "IRIDIO", "RARO · PROFUNDO", "#a879ff") +
    tag(660, 690, 560, 650, "CRISTAL DE PLASMA", "LEGENDARIO", "#ffcf6b") + tag(722, 898, 600, 948, "COMBUSTIBLE", "GÉISERES", "#ff9f2e") + tag(150, 600, 40, 690, "ALIMENTOS", "VALLE FÉRTIL", "#7fe36a") +
    tag(150, 110, 230, 30, "HIELO", "AGUA", "#bfe8ff") + tag(700, 300, 690, 240, "MAR", "AGUA", "#7fc9d8");
  s += `</g>`;
  return s;
}

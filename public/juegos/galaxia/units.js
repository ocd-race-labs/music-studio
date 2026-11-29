// Galaxia: the machines, drawn from above (facing up, light from the top left). Each function returns an SVG
// group centred on (0, 0), in metres: draw it with transform="translate(x y) scale(k)" at any size.
// First civilization: the Humans, today's machines three hundred years on (tracks, hydraulic legs, thrusters,
// safety stripes, a cockpit with a pilot).

const f = (n) => Math.round(n * 100) / 100;
let MIL = false;   // drawing the military version (see the end of this file)

// shared paint: gradients, stripes and glows, once per page
export const UNIT_DEFS = `
<linearGradient id="gx-hull" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef0f3"/><stop offset=".45" stop-color="#b4bac4"/><stop offset="1" stop-color="#5d6470"/></linearGradient>
<linearGradient id="gx-hull2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a9b0bb"/><stop offset="1" stop-color="#3f454f"/></linearGradient>
<linearGradient id="gx-sand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3d2a8"/><stop offset=".5" stop-color="#b59a68"/><stop offset="1" stop-color="#6b5634"/></linearGradient>
<linearGradient id="gx-olive" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a8a5c"/><stop offset="1" stop-color="#3f4128"/></linearGradient>
<radialGradient id="gx-visor" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffe2a8"/><stop offset=".35" stop-color="#c7782a"/><stop offset="1" stop-color="#21140a"/></radialGradient>
<linearGradient id="gx-dark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a505b"/><stop offset="1" stop-color="#1c1f25"/></linearGradient>
<linearGradient id="gx-amber" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc46b"/><stop offset=".5" stop-color="#ff9f2e"/><stop offset="1" stop-color="#b35a00"/></linearGradient>
<radialGradient id="gx-glass" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d9fbff"/><stop offset=".35" stop-color="#59d8ff"/><stop offset="1" stop-color="#0b3550"/></radialGradient>
<radialGradient id="gx-jet" r=".5"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#9fe6ff"/><stop offset=".7" stop-color="#2a8cff" stop-opacity=".45"/><stop offset="1" stop-color="#2a8cff" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-fire" r=".5"><stop offset="0" stop-color="#fff6d8"/><stop offset=".35" stop-color="#ffb347"/><stop offset=".75" stop-color="#ff5a1f" stop-opacity=".4"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-lamp" r=".5"><stop offset="0" stop-color="#fffbe8" stop-opacity=".9"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-red" r=".5"><stop offset="0" stop-color="#ff6b6b"/><stop offset="1" stop-color="#ff2d2d" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-green" r=".5"><stop offset="0" stop-color="#7dffb1"/><stop offset="1" stop-color="#2dff7a" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-orange" r=".5"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff9f2e" stop-opacity="0"/></radialGradient>
<linearGradient id="gx-beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fffbe8" stop-opacity=".45"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></linearGradient>
<linearGradient id="gx-scan" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#59d8ff" stop-opacity=".5"/><stop offset="1" stop-color="#59d8ff" stop-opacity="0"/></linearGradient>
<pattern id="gx-haz" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.4" height="2.4" fill="#1b1d22"/><rect width="1.2" height="2.4" fill="#ff9f2e"/></pattern>
<pattern id="gx-plate" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="none"/><path d="M0 .2H6M.2 0V6" stroke="#000" stroke-opacity=".12" stroke-width=".25"/></pattern>
<filter id="gx-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".8"/></filter>
<filter id="gx-blur2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2"/></filter>`;

// small pieces
const shadow = (d, dx = 1.6, dy = 2.2, op = 0.45) => `<path d="${d}" transform="translate(${dx} ${dy})" fill="#000" opacity="${op}" filter="url(#gx-blur)"/>`;
const blink = (x, y, r, grad, dur = 1.4, begin = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${grad})"><animate attributeName="opacity" values="1;1;.1;.1;1" keyTimes="0;.45;.5;.95;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></circle>`;
const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
// a track (caterpillar) seen from above, its links running
function track(x, y, w, h, dur = 0.6) {
  const n = Math.round(h / 1.6);
  return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w * 0.45}" fill="#16181c"/>
    <line x1="${x + w / 2}" y1="${y + 0.6}" x2="${x + w / 2}" y2="${y + h - 0.6}" stroke="#4b5059" stroke-width="${w - 0.8}" stroke-dasharray=".7 .9"><animate attributeName="stroke-dashoffset" from="0" to="-1.6" dur="${dur}s" repeatCount="indefinite"/></line>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w * 0.45}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width=".35"/></g>`;
}
// a big all-terrain wheel seen from above: knobbly tread, turning
function wheel(x, y, w, h, dur = 0.5) {
  return `<g><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${w * 0.35}" fill="#1a1712" stroke="#000" stroke-width=".3"/>
    <line x1="${x}" y1="${y - h / 2 + 0.5}" x2="${x}" y2="${y + h / 2 - 0.5}" stroke="#4a4234" stroke-width="${w - 0.9}" stroke-dasharray=".6 .7"><animate attributeName="stroke-dashoffset" from="0" to="-1.3" dur="${dur}s" repeatCount="indefinite"/></line></g>`;
}
const vents = (x, y, w, n, gap = 1) => Array.from({ length: n }, (_, i) => `<rect x="${x}" y="${y + i * gap}" width="${w}" height="${gap * 0.45}" fill="#000" opacity=".35"/>`).join("");

/* ---------- 1. Arca: the mothership; lands and becomes the base ---------- */
export function arca() {
  const hull = "M0,-62 L10,-50 L13,-20 L30,-12 L34,18 L22,26 L20,52 L-20,52 L-22,26 L-34,18 L-30,-12 L-13,-20 L-10,-50 Z";
  let s = shadow(hull, 4, 6, 0.5);
  // landing legs out to the sides
  for (const [x, y] of [[-36, -6], [36, -6], [-28, 44], [28, 44]]) s += `<line x1="${x * 0.6}" y1="${y * 0.9}" x2="${x}" y2="${y}" stroke="#3a3f48" stroke-width="2.2"/><circle cx="${x}" cy="${y}" r="3" fill="url(#gx-dark)" stroke="#000" stroke-width=".4"/>`;
  // engines and their glow
  for (const x of [-14, -5, 5, 14]) s += `<ellipse cx="${x}" cy="60" rx="4.6" ry="9" fill="url(#gx-jet)"><animate attributeName="ry" values="8;10.5;8" dur=".35s" repeatCount="indefinite"/></ellipse>`;
  s += `<path d="${hull}" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".6"/><path d="${hull}" fill="url(#gx-plate)"/>`;
  // spine and wings
  s += `<path d="M0,-58 L6,-48 L7,40 L-7,40 L-6,-48 Z" fill="url(#gx-hull2)" opacity=".7"/>`;
  s += `<path d="M-30,-12 L-13,-20 L-13,24 L-22,26 L-34,18 Z" fill="#000" opacity=".1"/><path d="M30,-12 L13,-20 L13,24 L22,26 L34,18 Z" fill="#000" opacity=".22"/>`;
  // hazard bands on the wing tips
  s += `<path d="M-34,18 L-30,-12 L-27,-11 L-31,17 Z" fill="url(#gx-haz)"/><path d="M34,18 L30,-12 L27,-11 L31,17 Z" fill="url(#gx-haz)"/>`;
  // cargo bays, hatches
  for (const y of [-6, 8]) s += `<rect x="-11" y="${y}" width="9" height="11" rx="1" fill="url(#gx-dark)" stroke="#000" stroke-opacity=".5" stroke-width=".3"/><rect x="2" y="${y}" width="9" height="11" rx="1" fill="url(#gx-dark)" stroke="#000" stroke-opacity=".5" stroke-width=".3"/>`;
  s += `<rect x="-20" y="-2" width="5" height="16" fill="#000" opacity=".25"/><rect x="15" y="-2" width="5" height="16" fill="#000" opacity=".25"/>`;
  // engine block
  s += `<rect x="-19" y="40" width="38" height="13" rx="2" fill="url(#gx-dark)" stroke="#000" stroke-width=".4"/>`;
  for (const x of [-14, -5, 5, 14]) s += `<circle cx="${x}" cy="50" r="3.6" fill="#0d0f13" stroke="#6b717c" stroke-width=".6"/><circle cx="${x}" cy="50" r="2" fill="#9fe6ff" opacity=".9"/>`;
  // bridge
  s += `<path d="M0,-58 L6,-48 L5,-40 L-5,-40 L-6,-48 Z" fill="url(#gx-glass)" stroke="#0a2233" stroke-width=".5"/>`;
  s += `<path d="M-2,-54 L1,-54 L3,-47" stroke="#fff" stroke-opacity=".7" stroke-width=".5" fill="none"/>`;
  // amber company marks and the antenna dish
  s += `<rect x="-3.5" y="-32" width="7" height="2.2" fill="url(#gx-amber)"/><rect x="-3.5" y="28" width="7" height="2.2" fill="url(#gx-amber)"/>`;
  s += `<circle cx="-22" cy="4" r="4.2" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".4"/><circle cx="-22" cy="4" r="1.2" fill="#2a2e35"/><line x1="-22" y1="4" x2="-18.5" y2="1" stroke="#2a2e35" stroke-width=".5"><animateTransform attributeName="transform" type="rotate" from="0 -22 4" to="360 -22 4" dur="6s" repeatCount="indefinite"/></line>`;
  // windows along the hull
  for (let y = -36; y < 36; y += 5) s += `<rect x="-9.5" y="${y}" width=".9" height="1.6" fill="#ffd27a" opacity=".75"/><rect x="8.6" y="${y}" width=".9" height="1.6" fill="#ffd27a" opacity=".75"/>`;
  // navigation lights: red to port, green to starboard, white strobe at the tail
  s += blink(-34, 18, 2.6, "gx-red", 1.2) + blink(34, 18, 2.6, "gx-green", 1.2) + blink(0, -62, 2.4, "gx-lamp", 0.9, 0.3);
  return `<g>${s}</g>`;
}

/* ---------- 2. Oráculo: the scout drone ---------- */
export function halcon() {
  const body = "M0,-7 L4,-2 L4,5 L0,8 L-4,5 L-4,-2 Z";
  let s = shadow("M-10,-3 h20 v6 h-20z M0,-7 L4,-2 L4,5 L0,8 L-4,5 L-4,-2 Z", 3, 5, 0.35);
  // its scan, a cone of light ahead
  s += `<path d="M-1,-7 L-9,-26 L9,-26 L1,-7 Z" fill="url(#gx-scan)"><animate attributeName="opacity" values=".35;.9;.35" dur="1.6s" repeatCount="indefinite"/></path>`;
  // arms to the ducted fans
  s += `<rect x="-9" y="-1" width="18" height="2" fill="url(#gx-dark)"/>`;
  for (const x of [-9, 9]) {
    s += `<circle cx="${x}" cy="0" r="4.6" fill="url(#gx-hull2)" stroke="#1c1f25" stroke-width=".5"/><circle cx="${x}" cy="0" r="3.6" fill="#101216"/>`;
    s += `<g><path d="M${x - 3.3},0 L${x + 3.3},0 M${x},-3.3 L${x},3.3" stroke="#8a919c" stroke-width=".9" opacity=".8"/><animateTransform attributeName="transform" type="rotate" from="0 ${x} 0" to="${x > 0 ? 360 : -360} ${x} 0" dur=".12s" repeatCount="indefinite"/></g>`;
    s += `<circle cx="${x}" cy="0" r="3.4" fill="#9aa1ad" opacity=".18"/>`;
  }
  s += `<path d="${body}" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".4"/>`;
  s += `<path d="M-2.4,3 L2.4,3 L2,5 L-2,5 Z" fill="url(#gx-amber)"/>`;
  // the eye
  s += `<circle cx="0" cy="-3.4" r="1.7" fill="url(#gx-glass)"/><circle cx="0" cy="-3.4" r=".7" fill="#e9fdff"><animate attributeName="r" values=".5;.9;.5" dur="1.6s" repeatCount="indefinite"/></circle>`;
  s += blink(-13.6, 0, 1.4, "gx-red", 1) + blink(13.6, 0, 1.4, "gx-green", 1);
  return `<g>${s}</g>`;
}

/* ---------- 3. Perforadora: works the veins at the surface ---------- */
export function perforadora() {
  const chassis = "M-9,-14 L9,-14 L11,-11 L11,16 L8,19 L-8,19 L-11,16 L-11,-11 Z";
  let s = shadow("M-15,-16 h30 v36 h-30z M-4,-28 h8 v12 h-8z", 2, 3, 0.45);
  // headlights on the ground ahead
  s += `<path d="M-8,-15 L-16,-40 L-2,-40 L-4,-15 Z" fill="url(#gx-beam)"/><path d="M8,-15 L16,-40 L2,-40 L4,-15 Z" fill="url(#gx-beam)"/>`;
  s += track(-15.5, -15, 5, 34, 0.7) + track(10.5, -15, 5, 34, 0.7);
  // the drill: a cone forward, its grooves turning
  s += `<path d="M-5,-16 L0,-31 L5,-16 Z" fill="url(#gx-hull2)" stroke="#1c1f25" stroke-width=".4"/>`;
  s += `<g><path d="M-5,-16 L0,-31 L5,-16" fill="none" stroke="#2a2e35" stroke-width=".3"/>${Array.from({ length: 6 }, (_, i) => `<line x1="${-4.4 + i * 0.2}" y1="${-17.5 - i * 2.2}" x2="${4.4 - i * 0.9}" y2="${-16.5 - i * 2.2}" stroke="#1c1f25" stroke-width=".55"><animate attributeName="opacity" values="1;.2;1" dur=".3s" begin="${i * 0.05}s" repeatCount="indefinite"/></line>`).join("")}</g>`;
  s += `<rect x="-6" y="-17" width="12" height="3" rx=".6" fill="url(#gx-dark)"/>`;
  // body
  s += `<path d="${chassis}" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".45"/><path d="${chassis}" fill="url(#gx-plate)"/>`;
  s += `<rect x="-11" y="-11" width="22" height="2.6" fill="url(#gx-haz)"/>`;
  // cabin (pilot on the left), engine at the back
  s += `<rect x="-9" y="-6" width="8" height="9" rx="1.6" fill="url(#gx-glass)" stroke="#0a2233" stroke-width=".4"/><path d="M-7.6,-4.6 L-4,-4.6" stroke="#fff" stroke-opacity=".8" stroke-width=".5"/>`;
  s += `<rect x="1" y="-6" width="8" height="9" rx="1" fill="url(#gx-hull2)"/>${vents(2, -5, 6, 6, 1.3)}`;
  s += `<rect x="-8" y="7" width="16" height="10" rx="1.4" fill="url(#gx-dark)"/>${vents(-6.5, 8.5, 13, 5, 1.6)}`;
  s += `<circle cx="6" cy="15" r="1.4" fill="#0d0f13"/><circle cx="6" cy="15" r="2.6" fill="url(#gx-fire)" opacity=".7"><animate attributeName="r" values="2;3;2" dur=".5s" repeatCount="indefinite"/></circle>`;
  s += `<rect x="-11" y="12" width="2" height="5" fill="url(#gx-amber)"/><rect x="9" y="12" width="2" height="5" fill="url(#gx-amber)"/>`;
  s += blink(0, -1, 1.8, "gx-orange", 0.8);
  s += dot(-8, -14.2, 0.9, "#fffbe8") + dot(8, -14.2, 0.9, "#fffbe8");
  return `<g>${s}</g>`;
}

/* ---------- 4. Taladro sísmico: reaches the deep veins ---------- */
export function taladro() {
  let s = shadow("M-14,-14 h28 v28 h-28z", 2.5, 3.5, 0.45);
  // the ground shakes: rings going out from the bore
  for (let i = 0; i < 3; i++) s += `<circle cx="0" cy="0" r="6" fill="none" stroke="#ffb347" stroke-width=".8"><animate attributeName="r" values="6;30" dur="2.4s" begin="${i * 0.8}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".8;0" dur="2.4s" begin="${i * 0.8}s" repeatCount="indefinite"/></circle>`;
  // four hydraulic outriggers to the pads
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    s += `<line x1="${x * 11}" y1="${y * 11}" x2="${x * 22}" y2="${y * 22}" stroke="#2a2e35" stroke-width="3.2"/><line x1="${x * 11}" y1="${y * 11}" x2="${x * 22}" y2="${y * 22}" stroke="#9aa1ad" stroke-width="1.6"/>`;
    s += `<rect x="${x * 22 - 3.4}" y="${y * 22 - 3.4}" width="6.8" height="6.8" rx="1" fill="url(#gx-dark)" stroke="#000" stroke-width=".4"/><rect x="${x * 22 - 1.6}" y="${y * 22 - 1.6}" width="3.2" height="3.2" fill="url(#gx-haz)"/>`;
  }
  // chassis
  s += `<path d="M-10,-14 L10,-14 L14,-10 L14,10 L10,14 L-10,14 L-14,10 L-14,-10 Z" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".5"/><path d="M-10,-14 L10,-14 L14,-10 L14,10 L10,14 L-10,14 L-14,10 L-14,-10 Z" fill="url(#gx-plate)"/>`;
  // the derrick: a lattice tower over the bore
  s += `<rect x="-7.5" y="-7.5" width="15" height="15" fill="url(#gx-dark)" stroke="#000" stroke-width=".4"/>`;
  s += `<path d="M-7.5,-7.5 L7.5,7.5 M7.5,-7.5 L-7.5,7.5 M-7.5,0 H7.5 M0,-7.5 V7.5" stroke="#ff9f2e" stroke-width=".7" opacity=".9"/>`;
  s += `<rect x="-4" y="-4" width="8" height="8" fill="url(#gx-hull2)" stroke="#000" stroke-width=".3"/>`;
  s += `<circle cx="0" cy="0" r="2.6" fill="#1a0e04"/><circle cx="0" cy="0" r="1.9" fill="url(#gx-fire)"><animate attributeName="r" values="1.4;2.6;1.4" dur=".8s" repeatCount="indefinite"/></circle>`;
  // control cabin and power pack
  s += `<rect x="-13" y="9" width="8" height="4.5" rx="1" fill="url(#gx-glass)" stroke="#0a2233" stroke-width=".35"/>`;
  s += `<rect x="5" y="9" width="8" height="4.5" rx=".8" fill="url(#gx-dark)"/>${vents(6, 9.6, 6, 3, 1.3)}`;
  s += blink(-12, -12, 1.6, "gx-orange", 0.9) + blink(12, -12, 1.6, "gx-orange", 0.9, 0.45);
  return `<g>${s}</g>`;
}

/* ---------- 5. Segadora: harvests fertile ground for food ---------- */
export function segadora() {
  const body = "M-8,-10 L8,-10 L10,-7 L10,16 L7,19 L-7,19 L-10,16 L-10,-7 Z";
  let s = shadow("M-22,-22 h44 v10 h-44z M-10,-12 h20 v32 h-20z", 2, 3, 0.4);
  // it hovers: four pads glowing under it (the military one rolls on six big wheels)
  if (MIL) for (const [x, y] of [[-11.4, -5], [11.4, -5], [-11.4, 5], [11.4, 5], [-11.4, 15], [11.4, 15]]) s += wheel(x, y, 3.6, 7.2);
  else for (const [x, y] of [[-9, -6], [9, -6], [-9, 15], [9, 15]]) s += `<circle cx="${x}" cy="${y}" r="4.2" fill="url(#gx-jet)" opacity=".7"><animate attributeName="opacity" values=".45;.85;.45" dur="1s" begin="${(x + y) * 0.01}s" repeatCount="indefinite"/></circle>`;
  // the header: a wide reel turning, sweeping the crop in
  s += `<rect x="-22" y="-21" width="44" height="8" rx="2" fill="url(#gx-dark)" stroke="#000" stroke-width=".4"/>`;
  s += `<line x1="-21" y1="-17" x2="21" y2="-17" stroke="#c9d26a" stroke-width="5.6" stroke-dasharray=".8 1.6" opacity=".85"><animate attributeName="stroke-dashoffset" from="0" to="2.4" dur=".25s" repeatCount="indefinite"/></line>`;
  s += `<rect x="-22" y="-21" width="44" height="1.8" fill="url(#gx-haz)"/><rect x="-23" y="-21.5" width="2.6" height="9" rx=".8" fill="url(#gx-amber)"/><rect x="20.4" y="-21.5" width="2.6" height="9" rx=".8" fill="url(#gx-amber)"/>`;
  s += `<rect x="-3" y="-13" width="6" height="4" fill="url(#gx-hull2)"/>`;
  s += `<path d="${body}" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".45"/><path d="${body}" fill="url(#gx-plate)"/>`;
  // cabin up front, the grain tank behind, filling
  s += `<rect x="-5" y="-8" width="10" height="6" rx="1.6" fill="url(#gx-glass)" stroke="#0a2233" stroke-width=".4"/><path d="M-3.6,-6.8 L0,-6.8" stroke="#fff" stroke-opacity=".8" stroke-width=".5"/>`;
  s += `<circle cx="0" cy="7" r="7" fill="#20251a" stroke="url(#gx-hull2)" stroke-width="1.4"/><circle cx="0" cy="7" r="5.4" fill="#9fbf4a"/>`;
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1 + (i % 3) * 1.4; s += `<circle cx="${f(Math.cos(a) * r)}" cy="${f(7 + Math.sin(a) * r)}" r=".5" fill="#e2ec8a"/>`; }
  s += `<line x1="-7" y1="7" x2="-14" y2="2" stroke="#3f454f" stroke-width="1.6"/><circle cx="-14" cy="2" r="1.2" fill="#9fbf4a" opacity=".7"><animate attributeName="opacity" values="0;.9;0" dur=".7s" repeatCount="indefinite"/></circle>`;
  s += `<rect x="-6" y="15" width="12" height="3" rx=".6" fill="url(#gx-dark)"/>`;
  s += blink(0, 17, 1.6, "gx-orange", 0.9);
  return `<g>${s}</g>`;
}

/* ---------- 6. Autómata: works with no crew; radiation doesn't touch it ---------- */
export function automata() {
  // a rugged little worker on tank tracks: desert-sand armour, bolted plates, a roll bar, a cutter and a drill bit
  let s = shadow("M-8,-5 h16 v12 h-16z", 1.6, 2.2, 0.5);
  // the running gear: two wide tracks with chunky grousers, running
  for (const x of [-8, 5]) {
    s += `<rect x="${x}" y="-5.4" width="3.4" height="12" rx="1.2" fill="#1a1712"/>`;
    s += `<line x1="${x + 1.7}" y1="-5" x2="${x + 1.7}" y2="6.2" stroke="#5a5040" stroke-width="2.8" stroke-dasharray=".55 .65"><animate attributeName="stroke-dashoffset" from="0" to="-1.2" dur=".45s" repeatCount="indefinite"/></line>`;
    s += `<rect x="${x}" y="-5.4" width="3.4" height="12" rx="1.2" fill="none" stroke="#000" stroke-opacity=".7" stroke-width=".3"/>`;
    // the sprocket and idler, front and back
    s += `<circle cx="${x + 1.7}" cy="-4.4" r=".9" fill="#3a3428" stroke="#000" stroke-width=".2"/><circle cx="${x + 1.7}" cy="5.2" r=".9" fill="#3a3428" stroke="#000" stroke-width=".2"/>`;
  }
  // dust kicked up behind the tracks
  for (const x of [-6.3, 6.7]) s += `<circle cx="${x}" cy="8" r="1.6" fill="#c9b48a" opacity=".35" filter="url(#gx-blur)"><animate attributeName="r" values="1;2.6;1" dur=".9s" begin="${x * 0.02 + 0.2}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".45;0;.45" dur=".9s" begin="${x * 0.02 + 0.2}s" repeatCount="indefinite"/></circle>`;
  // right arm: a stepped conical drill bit, turning
  s += `<path d="M4.6,-2.4 L6.2,-6" stroke="url(#gx-olive)" stroke-width="1.6" stroke-linecap="round"/><rect x="5.1" y="-7" width="2.2" height="1.4" rx=".3" fill="url(#gx-dark)"/>`;
  s += `<path d="M5,-7 L7.4,-7 L7,-8.2 L6.7,-8.2 L6.45,-9.3 L6.2,-10.6 L5.95,-9.3 L5.7,-8.2 L5.4,-8.2 Z" fill="url(#gx-hull2)" stroke="#1c1f25" stroke-width=".25" stroke-linejoin="round"/>`;
  s += [-7.7, -8.8, -9.8].map((y, i) => `<line x1="${6.2 - (1.1 - i * 0.3)}" y1="${y}" x2="${6.2 + (1.1 - i * 0.3)}" y2="${y + 0.25}" stroke="#1c1f25" stroke-width=".3"><animate attributeName="opacity" values="1;.15;1" dur=".25s" begin="${i * 0.06}s" repeatCount="indefinite"/></line>`).join("");
  // left arm: a plasma cutter, sparking
  s += `<path d="M-4.6,-2.4 L-6,-6.6" stroke="url(#gx-olive)" stroke-width="1.6" stroke-linecap="round"/><rect x="-7" y="-8.4" width="2" height="2.4" rx=".4" fill="url(#gx-dark)"/>`;
  s += `<circle cx="-6" cy="-9" r="1.6" fill="url(#gx-fire)"><animate attributeName="r" values=".6;2;.6" dur=".25s" repeatCount="indefinite"/></circle>`;
  for (const [dx, dy] of [[-1.6, -1.4], [1.2, -1.8], [-.4, -2.4]]) s += `<line x1="-6" y1="-9" x2="${-6 + dx}" y2="${-9 + dy}" stroke="#ffd27a" stroke-width=".25"><animate attributeName="opacity" values="1;0;1" dur=".3s" begin="${dx * 0.05 + 0.1}s" repeatCount="indefinite"/></line>`;
  // hull: angular armour in desert sand, bolted, scuffed
  const hull = "M-4.4,-4.4 L4.4,-4.4 L5,-2.6 L5,5 L3.6,6.4 L-3.6,6.4 L-5,5 L-5,-2.6 Z";
  s += `<path d="${hull}" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/>`;
  s += `<path d="M-5,-2.6 L-4.4,-4.4 L4.4,-4.4 L5,-2.6 Z" fill="#fff" opacity=".18"/>`;
  for (const [x, y] of [[-4.2, -3.6], [4.2, -3.6], [-4.2, 4.6], [4.2, 4.6], [-4.2, .6], [4.2, .6]]) s += `<circle cx="${x}" cy="${y}" r=".28" fill="#3a2f1e"/>`;
  s += `<path d="M-2.6,4.4 l1.4,-.6 M1.8,-2.8 l1,.5 M-3.4,1.6 l.8,.8" stroke="#3a2f1e" stroke-width=".25" opacity=".7"/>`;
  // engine deck at the back, olive, with a grille and a jerrycan
  s += `<rect x="-3.2" y="2.4" width="4.8" height="3.4" rx=".5" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>${vents(-2.6, 2.9, 3.6, 3, 0.9)}`;
  s += `<rect x="2" y="2.4" width="1.8" height="3" rx=".3" fill="#5c6236" stroke="#1e1f12" stroke-width=".25"/><path d="M2,3.9 h1.8" stroke="#1e1f12" stroke-width=".2"/>`;
  // a roll bar over the sensor head
  s += `<path d="M-3.6,-1.4 Q0,-5.4 3.6,-1.4" fill="none" stroke="#2b2418" stroke-width=".9"/><path d="M-3.6,-1.4 Q0,-5.4 3.6,-1.4" fill="none" stroke="#9a8a6a" stroke-width=".4"/>`;
  // sensor head: a low armoured block, its visor sweeping
  s += `<rect x="-2" y="-3.6" width="4" height="3" rx=".7" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><rect x="-1.6" y="-3.3" width="3.2" height=".8" rx=".4" fill="#0b0d11"/>`;
  s += `<rect x="-1.5" y="-3.2" width="1" height=".6" rx=".3" fill="#ff9f2e"><animate attributeName="x" values="-1.5;.5;-1.5" dur="2s" repeatCount="indefinite"/></rect>`;
  // a whip antenna with a small flag, and a stencil number
  s += `<line x1="-3.6" y1="5" x2="-5.6" y2="9.6" stroke="#2b2418" stroke-width=".25"/><path d="M-5.6,9.6 l1.2,-.2 l-.4,.9 z" fill="#ff9f2e"/>`;
  s += `<text x="0" y="1.6" font-size="1.7" font-weight="800" fill="#3a2f1e" text-anchor="middle" font-family="Orbitron,sans-serif" opacity=".75">07</text>`;
  // a red light pulsing at the back right corner
  s += `<circle cx="4" cy="5.7" r="1.6" fill="#ff2d2d" opacity=".5" filter="url(#gx-blur)"><animate attributeName="opacity" values=".1;.75;.1" dur="1.3s" repeatCount="indefinite"/><animate attributeName="r" values="1;2.2;1" dur="1.3s" repeatCount="indefinite"/></circle>`;
  s += `<circle cx="4" cy="5.7" r=".45" fill="#ff9a9a"><animate attributeName="opacity" values=".35;1;.35" dur="1.3s" repeatCount="indefinite"/></circle>`;
  return `<g>${s}</g>`;
}

/* ---------- 7. Mula: hover cargo hauler, base to field and back ---------- */
export function mula(load = ["#d9d4cc", "#c9864f"]) {
  let s = shadow("M-8,-20 h16 v42 h-16z", 3, 5, 0.38);
  // hover pads (the military one: a 6x6 on big wheels)
  if (MIL) for (const [x, y] of [[-9.2, -14], [9.2, -14], [-9.2, 4], [9.2, 4], [-9.2, 13], [9.2, 13]]) s += wheel(x, y, 3.2, 6.6);
  else for (const [x, y] of [[-7, -12], [7, -12], [-7, 14], [7, 14]]) s += `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="5" fill="url(#gx-jet)" opacity=".75"><animate attributeName="opacity" values=".5;.9;.5" dur=".8s" begin="${y * 0.01}s" repeatCount="indefinite"/></ellipse>`;
  // cab
  s += `<path d="M-7,-20 Q0,-24 7,-20 L8,-11 L-8,-11 Z" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".45"/>`;
  s += `<path d="M-5,-18.6 Q0,-21.4 5,-18.6 L5.6,-14 L-5.6,-14 Z" fill="url(#gx-glass)" stroke="#0a2233" stroke-width=".35"/><path d="M-3.4,-18.6 Q-1,-19.8 1,-19.6" stroke="#fff" stroke-opacity=".8" stroke-width=".45" fill="none"/>`;
  s += `<rect x="-8" y="-12" width="16" height="2" fill="url(#gx-haz)"/>`;
  // flatbed with rails and the load (colored by what it carries)
  s += `<rect x="-8" y="-10" width="16" height="30" rx="1.2" fill="url(#gx-dark)" stroke="#000" stroke-width=".4"/>`;
  s += `<line x1="-7.2" y1="-9" x2="-7.2" y2="19" stroke="#9aa1ad" stroke-width=".6"/><line x1="7.2" y1="-9" x2="7.2" y2="19" stroke="#9aa1ad" stroke-width=".6"/>`;
  load.forEach((c, i) => {
    const y = -8 + i * 13;
    s += `<rect x="-5.6" y="${y}" width="11.2" height="11" rx=".8" fill="${c}" stroke="#000" stroke-opacity=".55" stroke-width=".4"/><path d="M-5.6,${y} L5.6,${y + 11} M5.6,${y} L-5.6,${y + 11}" stroke="#000" stroke-opacity=".25" stroke-width=".5"/><rect x="-5.6" y="${y}" width="11.2" height="2" fill="#fff" opacity=".18"/>`;
  });
  s += `<rect x="-6" y="20" width="12" height="2.4" rx=".6" fill="url(#gx-hull2)"/>`;
  if (!MIL) s += `<ellipse cx="0" cy="24" rx="3" ry="4" fill="url(#gx-jet)"><animate attributeName="ry" values="3;5;3" dur=".4s" repeatCount="indefinite"/></ellipse>`;
  s += dot(-6, -20.6, 0.8, "#fffbe8") + dot(6, -20.6, 0.8, "#fffbe8") + blink(-7.4, 21, 1.2, "gx-red", 1) + blink(7.4, 21, 1.2, "gx-red", 1);
  // a hauler carries what several extractors dig, so it is bigger than them (as real mine haul trucks are)
  return `<g transform="scale(1.6)">${s}</g>`;
}

// the military Mula: a rugged 6x6 haul truck; armoured cab with slit visors, bull bar and winch, roof lights,
// six knobbly wheels under angular fenders, an armoured tub heaped with ore under a net, stacks puffing
function mulaRugged(load = ["#b59a68", "#c9864f"]) {
  let s = shadow("M-12,-27 h24 v53 h-24z", 3, 5, 0.45);
  // dust behind the rear wheels
  for (const x of [-10, 10]) s += `<circle cx="${x}" cy="22" r="3" fill="#c9b48a" opacity=".35" filter="url(#gx-blur)"><animate attributeName="r" values="2;5;2" dur="1s" begin="${x * 0.03 + 0.4}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".45;0;.45" dur="1s" begin="${x * 0.03 + 0.4}s" repeatCount="indefinite"/></circle>`;
  // chassis rails
  s += `<rect x="-6" y="-20" width="2" height="42" fill="#1a1712"/><rect x="4" y="-20" width="2" height="42" fill="#1a1712"/>`;
  // six big knobbly wheels with hubs
  for (const [x, y] of [[-10.2, -14], [10.2, -14], [-10.2, 4], [10.2, 4], [-10.2, 13.6], [10.2, 13.6]]) {
    s += wheel(x, y, 4.8, 8.6, 0.45);
    s += `<rect x="${x - 2.6}" y="${y - 0.7}" width="5.2" height="1.4" fill="#2b2418" opacity=".8"/><circle cx="${x + (x < 0 ? -2.2 : 2.2)}" cy="${y}" r=".8" fill="#6b5634" stroke="#1a1712" stroke-width=".3"/>`;
  }
  // angular fenders over the wheels, olive, with mud flaps
  for (const [x, y, h] of [[-1, -14, 10], [1, -14, 10], [-1, 8.8, 19.4], [1, 8.8, 19.4]]) {
    const x0 = x < 0 ? -13 : 8, w = 5;
    s += `<path d="M${x0},${y - h / 2 + 1} L${x0 + 1},${y - h / 2} L${x0 + w - 1},${y - h / 2} L${x0 + w},${y - h / 2 + 1} L${x0 + w},${y - h / 2 + 2.2} L${x0},${y - h / 2 + 2.2} Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>`;
    s += `<rect x="${x0 + 0.4}" y="${y + h / 2 - 0.6}" width="${w - 0.8}" height="1.2" fill="#1a1712"/>`;
  }
  // bull bar and winch at the front
  s += `<path d="M-8,-26.4 H8 M-6.4,-26.4 V-24 M6.4,-26.4 V-24 M-2,-26.4 V-24.4 M2,-26.4 V-24.4" stroke="#2b2418" stroke-width="1.2" stroke-linecap="round"/><path d="M-8,-26.4 H8" stroke="#8a7a58" stroke-width=".45"/>`;
  s += `<rect x="-2.2" y="-25" width="4.4" height="1.8" rx=".4" fill="url(#gx-dark)"/><path d="M0,-25 V-27.6" stroke="#9aa1ad" stroke-width=".3"/>`;
  // armoured cab: chamfered box, two slit visors, a roof hatch and a light bar
  const cab = "M-7,-24 L7,-24 L8.4,-22.4 L8.4,-12 L-8.4,-12 L-8.4,-22.4 Z";
  s += `<path d="${cab}" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".45"/><path d="M-8.4,-22.4 L-7,-24 L7,-24 L8.4,-22.4 Z" fill="#fff" opacity=".2"/>`;
  s += `<rect x="-6.6" y="-23" width="5.6" height="1.6" rx=".3" fill="url(#gx-glass)" stroke="#0a2233" stroke-width=".3"/><rect x="1" y="-23" width="5.6" height="1.6" rx=".3" fill="url(#gx-glass)" stroke="#0a2233" stroke-width=".3"/>`;
  s += `<rect x="-7.4" y="-20.6" width="14.8" height="1.4" rx=".5" fill="#2b2418"/>${[-6, -2, 2, 6].map((x) => `<circle cx="${x}" cy="-19.9" r=".55" fill="#fffbe8"/>`).join("")}`;
  s += `<circle cx="-3" cy="-16" r="2.1" fill="url(#gx-hull2)" stroke="#1e1f12" stroke-width=".35"/><path d="M-4.4,-16 H-1.6" stroke="#1e1f12" stroke-width=".3"/>`;
  s += `<rect x="1.4" y="-17.6" width="5.2" height="3.6" rx=".4" fill="url(#gx-hull2)"/>${vents(2, -17, 4, 3, 1)}`;
  s += `<rect x="-8.4" y="-12.6" width="16.8" height="1.6" fill="url(#gx-haz)"/>`;
  // the armoured tub with ribs, heaped with ore, a net over it
  s += `<path d="M-8.6,-10.6 L8.6,-10.6 L9,18.6 L-9,18.6 Z" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".45"/>`;
  s += `<rect x="-7" y="-9" width="14" height="26" rx=".6" fill="#1a1712"/>`;
  for (let y = -8; y < 18; y += 4.4) s += `<rect x="-9" y="${y}" width="1.2" height="2.2" fill="url(#gx-olive)"/><rect x="7.8" y="${y}" width="1.2" height="2.2" fill="url(#gx-olive)"/>`;
  // ore: lumps in the colour of what it carries
  const lumps = [[-4, -6, 2.4], [0.4, -5.6, 2.8], [4, -6.6, 2], [-3, -1.6, 3], [2.6, -1, 2.8], [-4.4, 3.6, 2.2], [0.6, 3.2, 3.2], [4.4, 4.4, 2.2], [-2.6, 8.6, 2.8], [2.8, 9, 2.6], [-4, 13.4, 2.2], [0.6, 13.6, 2.8], [4.4, 14, 2]];
  lumps.forEach(([x, y, r], i) => { const c = load[i % load.length]; s += `<path d="M${x - r},${y} L${x - r * 0.4},${y - r * 0.9} L${x + r * 0.7},${y - r * 0.6} L${x + r},${y + r * 0.3} L${x + r * 0.2},${y + r * 0.9} L${x - r * 0.8},${y + r * 0.6} Z" fill="${c}" stroke="#000" stroke-opacity=".5" stroke-width=".3"/><path d="M${x - r * 0.4},${y - r * 0.9} L${x + r * 0.7},${y - r * 0.6}" stroke="#fff" stroke-opacity=".35" stroke-width=".35"/>`; });
  s += `<g stroke="#3f4128" stroke-width=".4" opacity=".9">${Array.from({ length: 6 }, (_, i) => `<line x1="-7" y1="${-9 + i * 5.2}" x2="7" y2="${-9 + i * 5.2 + 3}"/><line x1="7" y1="${-9 + i * 5.2}" x2="-7" y2="${-9 + i * 5.2 + 3}"/>`).join("")}</g>`;
  // the back: tailgate, spare wheel, two stacks puffing, tow hitch
  s += `<rect x="-8.6" y="18.6" width="17.2" height="3.2" rx=".5" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>`;
  s += `<circle cx="-4" cy="23.4" r="2.6" fill="#1a1712" stroke="#4a4234" stroke-width="1.1"/><circle cx="-4" cy="23.4" r=".7" fill="#6b5634"/>`;
  s += `<rect x="1.6" y="22" width="1.8" height="1.6" fill="#1a1712"/><path d="M2.5,23.6 V25" stroke="#2b2418" stroke-width=".9"/>`;
  for (const x of [-7.4, 7.4]) s += `<circle cx="${x}" cy="-11.6" r=".9" fill="#1a1712" stroke="#6b5634" stroke-width=".3"/><circle cx="${x}" cy="-11.6" r="1.6" fill="#8a8578" opacity=".35" filter="url(#gx-blur)"><animate attributeName="r" values="1;3.4;1" dur="1.4s" begin="${x * 0.04 + 0.4}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".5;0;.5" dur="1.4s" begin="${x * 0.04 + 0.4}s" repeatCount="indefinite"/></circle>`;
  s += blink(-8.2, 20.4, 1.2, "gx-red", 1) + blink(8.2, 20.4, 1.2, "gx-red", 1);
  return `<g transform="scale(1.6)">${s}</g>`;
}

/* ---------- 8. Astillero: the factory; machines come out of its bay ---------- */
export function astillero() {
  let s = shadow("M-34,-30 h68 v62 h-68z", 4, 5, 0.45);
  // the pad, with its landing markings
  s += `<rect x="-34" y="-30" width="68" height="62" rx="3" fill="#2a2d33" stroke="#14161a" stroke-width=".8"/><rect x="-34" y="-30" width="68" height="62" rx="3" fill="url(#gx-plate)"/>`;
  s += `<rect x="-34" y="26" width="68" height="3" fill="url(#gx-haz)"/>`;
  // the assembly bay, with a hauler half built inside and welding sparks
  s += `<rect x="-14" y="-24" width="28" height="44" rx="1.5" fill="#15171b" stroke="#4a505b" stroke-width=".6"/>`;
  s += `<g opacity=".85"><path d="M-7,-14 Q0,-18 7,-14 L8,-5 L-8,-5 Z" fill="none" stroke="#8a919c" stroke-width=".7"/><rect x="-8" y="-5" width="16" height="22" fill="none" stroke="#8a919c" stroke-width=".7" stroke-dasharray="2 1.2"/>
    <rect x="-8" y="-5" width="16" height="9" fill="url(#gx-hull2)" opacity=".7"/></g>`;
  s += `<circle cx="6" cy="4" r="1.8" fill="url(#gx-fire)"><animate attributeName="opacity" values="1;0;1;0;1" dur=".6s" repeatCount="indefinite"/></circle>`;
  s += `<circle cx="-6" cy="-6" r="1.4" fill="url(#gx-jet)"><animate attributeName="opacity" values="0;1;0;1;0" dur=".5s" repeatCount="indefinite"/></circle>`;
  // the gantry crane: rails along the bay, a bridge that runs up and down, its hook
  s += `<rect x="-17" y="-27" width="2.2" height="50" fill="url(#gx-amber)"/><rect x="14.8" y="-27" width="2.2" height="50" fill="url(#gx-amber)"/>`;
  s += `<g><rect x="-18" y="-2" width="36" height="4" fill="url(#gx-hull2)" stroke="#000" stroke-width=".4"/><path d="M-16,-2 L-12,2 L-8,-2 L-4,2 L0,-2 L4,2 L8,-2 L12,2 L16,-2" stroke="#2a2e35" stroke-width=".5" fill="none"/>
    <rect x="-3" y="-3" width="6" height="6" rx="1" fill="url(#gx-dark)" stroke="#000" stroke-width=".3"/><circle cx="0" cy="0" r="1" fill="#ff9f2e"/>
    <animateTransform attributeName="transform" type="translate" values="0 -16;0 12;0 -16" dur="9s" repeatCount="indefinite"/></g>`;
  // side buildings: power, store, control tower
  s += `<rect x="-31" y="-27" width="14" height="22" rx="1.4" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".5"/>${vents(-29, -24, 10, 7, 2.4)}`;
  s += `<circle cx="-24" cy="4" r="5.4" fill="url(#gx-hull2)" stroke="#2a2e35" stroke-width=".5"/><circle cx="-24" cy="4" r="3" fill="#0d0f13"/><circle cx="-24" cy="4" r="2" fill="url(#gx-jet)"><animate attributeName="r" values="1.6;2.6;1.6" dur="1.2s" repeatCount="indefinite"/></circle>`;
  s += `<rect x="-31" y="12" width="14" height="12" rx="1" fill="url(#gx-dark)"/><rect x="-29" y="14" width="4" height="3.4" fill="#d9d4cc"/><rect x="-24" y="14" width="4" height="3.4" fill="#c9864f"/><rect x="-29" y="18.6" width="4" height="3.4" fill="#9fb8c8"/>`;
  s += `<rect x="18" y="-27" width="13" height="13" rx="2" fill="url(#gx-hull)" stroke="#2a2e35" stroke-width=".5"/><rect x="20" y="-25" width="9" height="5" rx="1" fill="url(#gx-glass)"/>`;
  s += `<rect x="18" y="-11" width="13" height="18" rx="1.4" fill="url(#gx-hull2)" stroke="#2a2e35" stroke-width=".5"/>`;
  // two stacks venting heat
  for (const [x, y] of [[21.5, 13], [27.5, 13]]) s += `<circle cx="${x}" cy="${y}" r="2.6" fill="#1c1f25" stroke="#6b717c" stroke-width=".6"/><circle cx="${x}" cy="${y}" r="4" fill="#c7ccd6" opacity=".25" filter="url(#gx-blur2)"><animate attributeName="r" values="3;7;3" dur="3s" begin="${x * 0.05}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".35;0;.35" dur="3s" begin="${x * 0.05}s" repeatCount="indefinite"/></circle>`;
  // the bay door: where new machines roll out
  s += `<rect x="-12" y="20" width="24" height="3" fill="url(#gx-amber)"/>`;
  s += blink(-33, -29, 1.8, "gx-red", 1.4) + blink(33, -29, 1.8, "gx-red", 1.4) + blink(33, 31, 1.8, "gx-red", 1.4, 0.7) + blink(-33, 31, 1.8, "gx-red", 1.4, 0.7);
  return `<g>${s}</g>`;
}

/* ---------- the crew: an astronaut seen from above ---------- */
export function tripulante(c = "#ff9f2e") {
  return `<g>${shadow("M-1,-1 h2 v2 h-2z", 0.4, 0.6, 0.5)}<rect x="-1.1" y=".1" width="2.2" height="1.3" rx=".4" fill="#9aa1ad"/><ellipse cx="0" cy=".2" rx="1.3" ry=".8" fill="#e6e9ee"/><circle cx="0" cy="-.35" r=".75" fill="#f4f6f8"/><path d="M-.5,-.75 Q0,-1.1 .5,-.75" stroke="${c}" stroke-width=".35" fill="none"/></g>`;
}

// the roster, in the game's order, with each machine's size in metres (its widest side)
export const HUMANS = [
  { id: "arca", name: "Arca", role: "Nave nodriza", job: "Te lleva entre planetas; al aterrizar se convierte en tu base y cuartel.", draw: arca, size: 70 },
  { id: "halcon", name: "Oráculo", role: "Explorador", job: "Dron rápido: vuela sobre la niebla y revela lo que hay.", draw: halcon, size: 28 },
  { id: "perforadora", name: "Perforadora", role: "Extractor de superficie", job: "Orugas y taladro frontal: trabaja las vetas a flor de tierra.", draw: perforadora, size: 32 },
  { id: "taladro", name: "Taladro sísmico", role: "Extractor profundo", job: "Se ancla con cuatro patas y llega a las vetas profundas.", draw: taladro, size: 50 },
  { id: "segadora", name: "Segadora", role: "Cosechador", job: "Flota sobre los suelos fértiles y cosecha alimentos.", draw: segadora, size: 46 },
  { id: "automata", name: "Autómata", role: "Obrero sin tripulación", job: "Trabaja solo; la radiación no lo afecta.", draw: automata, size: 16 },
  { id: "mula", name: "Tolva", role: "Transporte de carga", job: "Lleva lo extraído de las vetas a la bodega, en cajas por material.", draw: mula, size: 42 },
  { id: "astillero", name: "Astillero", role: "Fábrica", job: "Aquí se fabrican las máquinas; salen por su compuerta.", draw: astillero, size: 70 },
];

/* ---------- the military version: rugged, all terrain, desert sand and olive ---------- */
// The same machines repainted (sand armour, olive parts, amber visors) and kitted out: bolts and scuffs, roll
// bars, jerrycans, spare wheels, sandbags and camouflage nets, stencilled numbers, a red light pulsing.
const repaint = (svg) => svg.replaceAll("url(#gx-hull)", "url(#gx-sand)").replaceAll("url(#gx-hull2)", "url(#gx-olive)").replaceAll("url(#gx-glass)", "url(#gx-visor)").replaceAll("#59d8ff", "#ff9f2e");
function military(fn, extra = "", wrap = "") {
  MIL = true; let s; try { s = fn(); } finally { MIL = false; }
  s = repaint(s);
  // the extras go inside the machine's own group, so they share its scale
  const i = s.lastIndexOf("</g>");
  return s.slice(0, i) + extra + s.slice(i);
}
const bolts = (pts) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".32" fill="#3a2f1e"/>`).join("");
const scuffs = (d) => `<path d="${d}" stroke="#3a2f1e" stroke-width=".3" opacity=".6" fill="none"/>`;
const stencil = (x, y, t, size = 2, rot = 0) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="800" fill="#3a2f1e" opacity=".7" text-anchor="middle" font-family="Orbitron,sans-serif" transform="rotate(${rot} ${x} ${y})">${t}</text>`;
const jerry = (x, y) => `<rect x="${x}" y="${y}" width="2" height="3" rx=".3" fill="#5c6236" stroke="#1e1f12" stroke-width=".25"/><path d="M${x},${y + 1.5} h2" stroke="#1e1f12" stroke-width=".2"/>`;
const redPulse = (x, y, r = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ff2d2d" opacity=".5" filter="url(#gx-blur)"><animate attributeName="opacity" values=".1;.75;.1" dur="1.3s" repeatCount="indefinite"/></circle><circle cx="${x}" cy="${y}" r="${r * 0.3}" fill="#ff9a9a"><animate attributeName="opacity" values=".35;1;.35" dur="1.3s" repeatCount="indefinite"/></circle>`;
const rollbar = (x, y, w, h) => `<path d="M${x},${y + h} Q${x + w / 2},${y - h * 0.6} ${x + w},${y + h}" fill="none" stroke="#2b2418" stroke-width=".9"/><path d="M${x},${y + h} Q${x + w / 2},${y - h * 0.6} ${x + w},${y + h}" fill="none" stroke="#9a8a6a" stroke-width=".4"/>`;
const net = (x, y, w, h) => `<g opacity=".85"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#6b6a44" opacity=".55"/>${Array.from({ length: Math.round(w / 3) }, (_, i) => `<line x1="${x + i * 3}" y1="${y}" x2="${x + i * 3 + h * 0.4}" y2="${y + h}" stroke="#2e3019" stroke-width=".35"/>`).join("")}${Array.from({ length: 7 }, (_, i) => `<circle cx="${x + ((i * 37) % w)}" cy="${y + ((i * 23) % h)}" r="${1.4 + (i % 3)}" fill="${i % 2 ? "#8a8a5c" : "#4f5233"}" opacity=".8"/>`).join("")}</g>`;
const sandbags = (x, y, n, vertical) => Array.from({ length: n }, (_, i) => `<rect x="${vertical ? x : x + i * 3.2}" y="${vertical ? y + i * 3.2 : y}" width="${vertical ? 2.4 : 3}" height="${vertical ? 3 : 2.4}" rx="1" fill="#b59a68" stroke="#5a4a2c" stroke-width=".3"/>`).join("");

export const arcaM = () => military(arca,
  bolts([[-12, -18], [12, -18], [-28, -8], [28, -8], [-30, 14], [30, 14], [-18, 24], [18, 24]]) +
  scuffs("M-24,0 l3,-2 M20,10 l3,2 M-6,-30 l2,3 M4,32 l3,-1") +
  `<path d="M-30,-12 L-13,-20 L-13,-17 L-29,-9 Z" fill="#6b5634" opacity=".5"/><path d="M30,-12 L13,-20 L13,-17 L29,-9 Z" fill="#6b5634" opacity=".5"/>` +
  stencil(0, -14, "ARCA-1", 3) + stencil(-24, 12, "07", 3.4, -90) + jerry(14, 30) + jerry(17, 30) + redPulse(18, 48, 2.4));

export const halconM = () => military(halcon, stencil(0, 2.4, "H2", 1.6) + `<line x1="2" y1="4" x2="4.6" y2="9" stroke="#2b2418" stroke-width=".25"/><path d="M4.6,9 l1,-.2 l-.3,.8 z" fill="#ff9f2e"/>` + redPulse(3, 5, 1));

export const perforadoraM = () => military(perforadora,
  rollbar(-10, -8, 10, 3) + jerry(8.6, 8) + jerry(8.6, 11.4) +
  `<rect x="-10" y="-15.6" width="20" height="1.4" rx=".6" fill="#2b2418"/>${[-7.5, -2.5, 2.5, 7.5].map((x) => `<circle cx="${x}" cy="-14.9" r=".7" fill="#fffbe8"/>`).join("")}` +
  bolts([[-10, -10], [10, -10], [-10, 5], [10, 5], [-7.5, 18], [7.5, 18]]) + scuffs("M3,-8 l2,1 M-6,12 l1.6,-1 M5,4 l-1,1.6") + stencil(4.8, 5.4, "14", 2.2) + redPulse(7, 17));

export const taladroM = () => military(taladro,
  sandbags(-16, -18, 4, true) + sandbags(13.4, 4, 4, true) +
  bolts([[-12, -8], [12, -8], [-12, 8], [12, 8], [-8, -12], [8, -12]]) + scuffs("M-9,4 l2,1 M6,-10 l1.6,1.6") + stencil(0, 12.2, "TS-3", 2) + jerry(10.5, 9.4) + redPulse(12, 12));

export const segadoraM = () => military(segadora,
  rollbar(-5, -9, 10, 2.6) + jerry(-9.5, 9) + jerry(7.5, 9) +
  bolts([[-9, -6], [9, -6], [-9, 14], [9, 14]]) + scuffs("M-6,0 l1.6,1 M4,16 l2,-1") + stencil(0, 18.2, "S-2", 1.8) + redPulse(8, 17));

export const mulaM = () => military(() => mulaRugged(["#b59a68", "#c9864f", "#8a7a68"]),
  bolts([[-8, -23], [8, -23], [-8.2, -13], [8.2, -13], [-8.6, 0], [8.6, 0], [-8.8, 12], [8.8, 12]]) + scuffs("M-6,-15 l1.6,-1 M5,-21 l1,1.4 M-8,6 l.6,2 M8.2,14 l-.6,1.6") +
  stencil(0, -12.9, "TOLVA 03", 1.3) + stencil(-6.5, 8, "6X6", 1.6, -90) + redPulse(6.4, 21.6, 1.2));

export const astilleroM = () => military(astillero,
  sandbags(-36, -34, 21) + sandbags(-38, -30, 19, true) + sandbags(35.6, -30, 19, true) +
  net(18, -27, 13, 13) + net(-31, 12, 14, 12) +
  `<g transform="translate(24 -2)"><rect x="-5" y="-4" width="10" height="8" fill="#5c6236" stroke="#1e1f12" stroke-width=".4"/><path d="M-5,-2 H5 M-5,0 H5 M-5,2 H5" stroke="#1e1f12" stroke-width=".25"/></g>` +
  stencil(0, -26.4, "ASTILLERO 1", 2.4) + redPulse(30, 22, 2.2));

export const automataM = automata;

const JOB_MIL = { segadora: "Seis ruedas todo terreno: cosecha los suelos fértiles.", mula: "Camión 6x6 con carga bajo red: lleva lo extraído a la bodega." };
export const HUMANS_MIL = HUMANS.map((u) => ({ ...u, job: JOB_MIL[u.id] || u.job, draw: { arca: arcaM, halcon: halconM, perforadora: perforadoraM, taladro: taladroM, segadora: segadoraM, automata: automataM, mula: mulaM, astillero: astilleroM }[u.id] }));
export { f, shadow, blink, dot, track, wheel, vents, bolts, scuffs, stencil, jerry, redPulse, rollbar, net, sandbags, military };

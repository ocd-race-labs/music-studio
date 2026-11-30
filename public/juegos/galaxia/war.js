// Galaxia: the humans' war machines, defences, buildings and bombs, plus the R&D evolutions (Mk I, II, III) of
// every unit. Same rules as units.js: drawn from above, facing up, light from the top left, centred on (0, 0),
// in metres, in the military paint (desert sand, olive, amber visors).
import { arcaM, halconM, perforadoraM, taladroM, segadoraM, automataM, mulaM, astilleroM, halcon, tripulante,
  shadow, blink, track, wheel, vents, bolts, scuffs, stencil, jerry, redPulse, rollbar, sandbags, military } from "./units.js?v=16";

// extra paint for this file: titanium (Mk III), energy and shields
export const WAR_DEFS = `
<linearGradient id="gx-ti" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9ced8"/><stop offset=".5" stop-color="#6c7482"/><stop offset="1" stop-color="#2a2f38"/></linearGradient>
<radialGradient id="gx-cyan" r=".5"><stop offset="0" stop-color="#e9fdff"/><stop offset=".4" stop-color="#59d8ff"/><stop offset="1" stop-color="#59d8ff" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-violet" r=".5"><stop offset="0" stop-color="#f3e6ff"/><stop offset=".4" stop-color="#b57bff"/><stop offset="1" stop-color="#7b3dff" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-shield" r=".5"><stop offset="0" stop-color="#59d8ff" stop-opacity="0"/><stop offset=".78" stop-color="#59d8ff" stop-opacity=".06"/><stop offset=".96" stop-color="#9fe9ff" stop-opacity=".45"/><stop offset="1" stop-color="#59d8ff" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-heal" r=".5"><stop offset="0" stop-color="#c8ffd9"/><stop offset=".4" stop-color="#2dff7a"/><stop offset="1" stop-color="#2dff7a" stop-opacity="0"/></radialGradient>
<linearGradient id="gx-wing" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f1e6cf" stop-opacity=".85"/><stop offset=".6" stop-color="#c9b48a" stop-opacity=".5"/><stop offset="1" stop-color="#8a7a58" stop-opacity=".2"/></linearGradient>
<linearGradient id="gx-ivory" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4eee2"/><stop offset=".55" stop-color="#bdb3a0"/><stop offset="1" stop-color="#5b5446"/></linearGradient>
<linearGradient id="gx-obsid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a5650"/><stop offset=".5" stop-color="#26241f"/><stop offset="1" stop-color="#0c0b09"/></linearGradient>
<linearGradient id="gx-con" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d6d2ca"/><stop offset=".45" stop-color="#8f8b83"/><stop offset="1" stop-color="#3b3a37"/></linearGradient>
<linearGradient id="gx-con2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a7770"/><stop offset="1" stop-color="#262624"/></linearGradient>
<radialGradient id="gx-sing" r=".5"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#000"/><stop offset=".7" stop-color="#ffb347"/><stop offset=".85" stop-color="#ff9f2e" stop-opacity=".35"/><stop offset="1" stop-color="#ff9f2e" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-bfire" r=".5"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#9fe6ff"/><stop offset=".7" stop-color="#2f8cff" stop-opacity=".45"/><stop offset="1" stop-color="#1f5cff" stop-opacity="0"/></radialGradient><radialGradient id="gx-ion" r=".5"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#bff3ff"/><stop offset=".7" stop-color="#59d8ff" stop-opacity=".35"/><stop offset="1" stop-color="#59d8ff" stop-opacity="0"/></radialGradient>`;

const g = (s) => `<g>${s}</g>`;
const hull = (d, fill = "url(#gx-sand)") => `<path d="${d}" fill="${fill}" stroke="#2b2418" stroke-width=".4" stroke-linejoin="round"/>`;
const plate = (x, y, w, h, fill = "url(#gx-olive)") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".5" fill="${fill}" stroke="#1e1f12" stroke-width=".3"/>`;
const glow = (x, y, r, grad = "gx-cyan", dur = 1.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${grad})"><animate attributeName="opacity" values=".55;1;.55" dur="${dur}s" repeatCount="indefinite"/></circle>`;
const flash = (x, y, r = 1.6, dur = 0.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gx-fire)"><animate attributeName="opacity" values="0;0;1;0" keyTimes="0;.7;.8;1" dur="${dur}s" repeatCount="indefinite"/></circle>`;
const shield = (rx, ry = rx, cx = 0, cy = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#gx-shield)" stroke="#9fe9ff" stroke-opacity=".35" stroke-width=".3"><animate attributeName="opacity" values=".6;1;.6" dur="2.4s" repeatCount="indefinite"/></ellipse>`;
const tubes = (x, y, cols, rows, r = 0.9, gap = 2.2, hot = false) => Array.from({ length: cols * rows }, (_, i) => { const cx = x + (i % cols) * gap, cy = y + Math.floor(i / cols) * gap; return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#0d0f13" stroke="#6b5634" stroke-width=".3"/>` + (hot ? `<circle cx="${cx}" cy="${cy}" r="${r * 0.5}" fill="#ff9f2e"><animate attributeName="opacity" values=".3;1;.3" dur="1s" begin="${i * 0.1}s" repeatCount="indefinite"/></circle>` : ""); }).join("");
const rot = (cx, cy, inner, from = -25, to = 25, dur = 5) => `<g>${inner}<animateTransform attributeName="transform" type="rotate" values="${from} ${cx} ${cy};${to} ${cx} ${cy};${from} ${cx} ${cy}" dur="${dur}s" repeatCount="indefinite"/></g>`;
const spin = (cx, cy, inner, dur = 4) => `<g>${inner}<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="360 ${cx} ${cy}" dur="${dur}s" repeatCount="indefinite"/></g>`;
const fan = (x, y, r, dur = 0.12) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".5"/><circle cx="${x}" cy="${y}" r="${r * 0.78}" fill="#101216"/>` + spin(x, y, `<path d="M${x - r * 0.72},${y} L${x + r * 0.72},${y} M${x},${y - r * 0.72} L${x},${y + r * 0.72}" stroke="#8a7a58" stroke-width="${r * 0.18}" opacity=".8"/>`, dur) + `<circle cx="${x}" cy="${y}" r="${r * 0.75}" fill="#b59a68" opacity=".14"/>`;

/* ================= attack ================= */

// Quark: a two-legged armoured walker with a machine gun; cheap, fights in groups
export function centinela() {
  let s = shadow("M-4.5,-3 h9 v8 h-9z", 1, 1.6, 0.5);
  for (const [x, b] of [[-2.7, 0], [2.7, 0.4]]) s += `<rect x="${x - 1.15}" y="-.6" width="2.3" height="5" rx=".7" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"><animate attributeName="y" values="-1.6;-.2;-1.6" dur=".8s" begin="${b}s" repeatCount="indefinite"/></rect>`;
  s += hull("M-3.6,-2.8 L3.6,-2.8 L4.3,-.4 L3.2,2.8 L-3.2,2.8 L-4.3,-.4 Z");
  s += `<path d="M-4.3,-.4 L-3.6,-2.8 L3.6,-2.8 L4.3,-.4 Z" fill="#fff" opacity=".18"/>`;
  s += plate(-2.2, 1.2, 4.4, 2.4) + vents(-1.7, 1.6, 3.4, 2, 0.8);
  s += `<rect x="-1.5" y="-2.3" width="3" height="1.7" rx=".6" fill="url(#gx-visor)" stroke="#21140a" stroke-width=".2"/>`;
  // the gun on the right arm, a shield plate on the left
  s += `<rect x="3.1" y="-7.4" width=".9" height="5.4" fill="#1a1712"/><rect x="2.7" y="-3" width="1.7" height="2.4" rx=".3" fill="url(#gx-dark)"/>` + flash(3.55, -7.9, 1.3, 0.35);
  s += `<path d="M-4.8,-2.6 L-3.6,-3.6 L-3.4,1 L-4.8,1.6 Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/>`;
  s += bolts([[-2.9, -2.2], [2.9, -2.2], [-2.6, 2.2], [2.6, 2.2]]) + stencil(0, .9, "C", 1.1) + redPulse(2.4, 2.6, .7);
  return g(s);
}

// Rinoceronte: heavy tracked tank, explosive cannon
export function rinoceronte() {
  let s = shadow("M-13,-16 h26 v33 h-26z", 2.4, 3.4, 0.5);
  s += track(-13.4, -15, 5.4, 31, 0.8) + track(8, -15, 5.4, 31, 0.8);
  for (const x of [-15.4, 13.4]) s += `<circle cx="${x + 1}" cy="16" r="2.2" fill="#c9b48a" opacity=".35" filter="url(#gx-blur)"><animate attributeName="r" values="1.4;3.6;1.4" dur="1s" repeatCount="indefinite"/></circle>`;
  const body = "M-7,-15 L7,-15 L8.6,-12 L8.6,14 L6.6,16 L-6.6,16 L-8.6,14 L-8.6,-12 Z";
  s += hull(body) + `<path d="M-8.6,-12 L-7,-15 L7,-15 L8.6,-12 Z" fill="#fff" opacity=".2"/>`;
  s += `<rect x="-8.6" y="-12.6" width="17.2" height="1.6" fill="url(#gx-haz)"/>`;
  s += plate(-6.4, 8, 12.8, 6.6) + vents(-5.6, 8.8, 11.2, 5, 1.2);
  s += `<circle cx="-4.6" cy="12.6" r="1.1" fill="#0d0f13"/><circle cx="-4.6" cy="12.6" r="2.2" fill="url(#gx-fire)" opacity=".6"><animate attributeName="r" values="1.6;2.6;1.6" dur=".5s" repeatCount="indefinite"/></circle>`;
  // the turret, swinging slowly, with its long gun
  s += rot(0, 1, `<rect x="-1.1" y="-25" width="2.2" height="21" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><rect x="-1.7" y="-26.4" width="3.4" height="2.6" rx=".4" fill="url(#gx-dark)"/>${flash(0, -27.6, 2.2, 2)}
    <path d="M-6,-3 L-3.6,-6.4 L3.6,-6.4 L6,-3 L6,4.6 L3.6,7 L-3.6,7 L-6,4.6 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/>
    <circle cx="-2.4" cy="2" r="1.6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><rect x="1" y="-1" width="3.4" height="1.4" rx=".4" fill="url(#gx-visor)"/>
    <line x1="3.6" y1="4" x2="6.4" y2="9.6" stroke="#2b2418" stroke-width=".25"/>`, -18, 18, 7);
  s += jerry(-8, 14.4) + jerry(6, 14.4) + bolts([[-7.6, -10], [7.6, -10], [-7.6, 6], [7.6, 6]]) + scuffs("M-6,-8 l2,1 M5,-4 l1,1.6") + stencil(-6, -4, "A-1", 1.6, -90) + redPulse(6.4, 15.4, 1.1);
  return g(s);
}

// Tunnel: six-wheeled long-range artillery; braces itself with two spades
export function lanza() {
  let s = shadow("M-11,-13 h22 v32 h-22z", 2.4, 3.4, 0.45);
  for (const [x, y] of [[-8.8, -8], [8.8, -8], [-8.8, 2], [8.8, 2], [-8.8, 11], [8.8, 11]]) s += wheel(x, y, 3.6, 6.4, 0.6);
  // spades dug in at the back
  for (const k of [-1, 1]) s += `<path d="M${k * 4},15 L${k * 8},22 L${k * 10.4},21 L${k * 6},14 Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>`;
  s += hull("M-6.6,-13 L6.6,-13 L7.4,-10 L7.4,16 L-7.4,16 L-7.4,-10 Z");
  s += `<rect x="-6" y="-12.2" width="12" height="3.6" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><rect x="-5" y="-11.6" width="4" height="1.3" rx=".3" fill="url(#gx-visor)"/><rect x="1" y="-11.6" width="4" height="1.3" rx=".3" fill="url(#gx-visor)"/>`;
  s += `<rect x="-7.4" y="-8.6" width="14.8" height="1.3" fill="url(#gx-haz)"/>`;
  // the turntable and the long barrel, raised and recoiling
  s += `<circle cx="0" cy="5" r="5.4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".4"/>`;
  s += `<g><rect x="-.9" y="-30" width="1.8" height="34" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".3"/><rect x="-1.6" y="-31.4" width="3.2" height="2.4" rx=".3" fill="url(#gx-dark)"/>${flash(0, -32.4, 2.4, 3.5)}
    <rect x="-2.2" y="-6" width="4.4" height="9" rx=".8" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".3"/>
    <animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 2.4;0 0" keyTimes="0;.78;.8;1" dur="3.5s" repeatCount="indefinite"/></g>`;
  s += sandbags(-6.6, 12.6, 4) + bolts([[-6.6, -6], [6.6, -6], [-6.6, 10], [6.6, 10]]) + stencil(4.6, 10.4, "L-1", 1.5) + redPulse(-5.6, 9.4, .9);
  return g(s);
}

// Qubit: the scout made bigger and armed with rocket pods
export const halconC = () => `<g transform="scale(1.3)">${military(halcon,
  `<rect x="-17.4" y="-3" width="3" height="7" rx="1" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>${tubes(-16.7, -1.6, 2, 3, .45, 1.4)}` +
  `<rect x="14.4" y="-3" width="3" height="7" rx="1" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>${tubes(15.1, -1.6, 2, 3, .45, 1.4)}` +
  `<rect x="-14" y="-.6" width="28" height="1.2" fill="#2b2418"/>` + stencil(0, 2.4, "HC", 1.6) + redPulse(3, 5, 1))}</g>`;

// Avispa: delta-wing fighter, lasers on the wingtips, air against air
export function avispa() {
  const w = "M0,-15 L2.6,-7 L12,6.6 L12,8.6 L4,8 L3,12 L-3,12 L-4,8 L-12,8.6 L-12,6.6 L-2.6,-7 Z";
  let s = shadow(w, 4, 6, 0.35);
  for (const x of [-1.6, 1.6]) s += `<ellipse cx="${x}" cy="14.4" rx="1.4" ry="3.2" fill="url(#gx-fire)"><animate attributeName="ry" values="2.6;3.8;2.6" dur=".2s" repeatCount="indefinite"/></ellipse>`;
  s += hull(w) + `<path d="M0,-15 L2.6,-7 L12,6.6 L0,2 Z" fill="#fff" opacity=".12"/>`;
  s += `<path d="M-12,6.6 L-6,-1 L-5,3 L-9,7.6 Z M12,6.6 L6,-1 L5,3 L9,7.6 Z" fill="url(#gx-olive)" opacity=".85"/>`;
  s += `<ellipse cx="0" cy="-5" rx="1.6" ry="4" fill="url(#gx-visor)" stroke="#21140a" stroke-width=".25"/>`;
  s += `<rect x="-2.6" y="8" width="5.2" height="3.4" fill="url(#gx-dark)"/>`;
  for (const x of [-12, 12]) s += `<rect x="${x - .4}" y="3.6" width=".8" height="3.4" fill="#1a1712"/>` + glow(x, 3.4, .9, "gx-cyan", .7);
  s += stencil(0, 4.4, "A5", 1.4) + blink(-12, 8.6, 1, "gx-red", 1) + blink(12, 8.6, 1, "gx-green", 1);
  return g(s);
}

/* ================= transport ================= */

// Teleporter: heavy four-fan air transport; four crew slots, drops by a rear ramp
export function carguero() {
  let s = shadow("M-19,-19 h38 v38 h-38z", 5, 7, 0.35);
  for (const [x, y] of [[-13.6, -12], [13.6, -12], [-13.6, 12], [13.6, 12]]) s += `<line x1="0" y1="${y * 0.7}" x2="${x}" y2="${y}" stroke="#2b2418" stroke-width="2.2"/>` + fan(x, y, 6.2);
  const body = "M-6,-21 L6,-21 L8.4,-17 L8.4,18 L6,21 L-6,21 L-8.4,18 L-8.4,-17 Z";
  s += hull(body) + `<path d="M-8.4,-17 L-6,-21 L6,-21 L8.4,-17 Z" fill="#fff" opacity=".2"/>`;
  s += `<path d="M-4.4,-19.6 L4.4,-19.6 L5.4,-16 L-5.4,-16 Z" fill="url(#gx-visor)" stroke="#21140a" stroke-width=".3"/>`;
  s += `<rect x="-6.6" y="-13" width="13.2" height="26" rx="1" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>`;
  for (let i = 0; i < 4; i++) s += `<rect x="-5" y="${-11 + i * 6}" width="10" height="4.4" rx=".5" fill="#1a1712" opacity=".6"/>`;
  s += `<rect x="-6" y="16" width="12" height="4" fill="url(#gx-haz)"/>`;
  s += bolts([[-7.6, -14], [7.6, -14], [-7.6, 15], [7.6, 15]]) + stencil(0, 0, "C-9", 2.2) + blink(-8.4, 19, 1.2, "gx-red", 1.2) + blink(8.4, 19, 1.2, "gx-red", 1.2, .6);
  return g(s);
}

// Oruga blindada: tracked armoured carrier; six slots, the crew fires through the ports
export function oruga() {
  let s = shadow("M-12,-16 h24 v33 h-24z", 2.4, 3.4, 0.5);
  s += track(-12.4, -14, 4.6, 30, 0.7) + track(7.8, -14, 4.6, 30, 0.7);
  const body = "M-5.6,-17 L5.6,-17 L8.2,-12 L8.2,15 L6.4,17 L-6.4,17 L-8.2,15 L-8.2,-12 Z";
  s += hull(body) + `<path d="M-8.2,-12 L-5.6,-17 L5.6,-17 L8.2,-12 Z" fill="#fff" opacity=".22"/>`;
  s += `<rect x="-4.6" y="-15.6" width="3.4" height="1.4" rx=".3" fill="url(#gx-visor)"/><rect x="1.2" y="-15.6" width="3.4" height="1.4" rx=".3" fill="url(#gx-visor)"/>`;
  s += `<rect x="-8.2" y="-11.4" width="16.4" height="1.4" fill="url(#gx-haz)"/>`;
  // roof hatches and firing ports
  for (const [x, y] of [[-3.4, -5], [3.4, -5], [-3.4, 3], [3.4, 3]]) s += `<circle cx="${x}" cy="${y}" r="2.1" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><path d="M${x - 1.4},${y} H${x + 1.4}" stroke="#1e1f12" stroke-width=".3"/>`;
  for (const y of [-6, 0, 6]) s += `<rect x="-8.6" y="${y}" width="1" height="1.6" fill="#0d0f13"/><rect x="7.6" y="${y}" width="1" height="1.6" fill="#0d0f13"/>`;
  s += rot(0, -9, `<rect x="-.5" y="-15.4" width="1" height="5" fill="#1a1712"/><circle cx="0" cy="-9" r="1.6" fill="url(#gx-dark)"/>${flash(0, -15.8, 1.2, .4)}`, -30, 30, 4);
  s += `<rect x="-5" y="10" width="10" height="6" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><path d="M-5,13 H5" stroke="#1e1f12" stroke-width=".3"/>`;
  s += jerry(-8, 14) + bolts([[-7.6, -9], [7.6, -9], [-7.6, 12], [7.6, 12]]) + stencil(-6, 6, "B-1", 1.4, -90) + redPulse(6, 16.4, 1);
  return g(s);
}

/* ================= defences (built by Autómatas) ================= */

const pad = (r) => `<path d="M${-r},${-r * 0.6} L${-r * 0.6},${-r} L${r * 0.6},${-r} L${r},${-r * 0.6} L${r},${r * 0.6} L${r * 0.6},${r} L${-r * 0.6},${r} L${-r},${r * 0.6} Z" fill="#2a2d33" stroke="#14161a" stroke-width=".6"/><path d="M${-r},${-r * 0.6} L${-r * 0.6},${-r} L${r * 0.6},${-r} L${r},${-r * 0.6} L${r},${r * 0.6} L${r * 0.6},${r} L${-r * 0.6},${r} L${-r},${r * 0.6} Z" fill="url(#gx-plate)"/>`;

// Torreta: ground-to-ground twin cannon
export function torreta() {
  let s = shadow("M-9,-9 h18 v18 h-18z", 2, 3, 0.5) + pad(9) + sandbags(-8, 7.2, 5) + sandbags(-9.6, -6, 4, true);
  s += rot(0, 0, `<rect x="-2.6" y="-15" width="1.4" height="11" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/><rect x="1.2" y="-15" width="1.4" height="11" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/>${flash(-1.9, -15.8, 1.4, .8)}${flash(1.9, -15.8, 1.4, .9)}
    <path d="M-5,-3 L-3,-5.4 L3,-5.4 L5,-3 L5,3.6 L3,5.4 L-3,5.4 L-5,3.6 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/><rect x="-1.6" y="-1.4" width="3.2" height="1.4" rx=".4" fill="url(#gx-visor)"/>`, -40, 40, 6);
  s += bolts([[-7, -7], [7, -7], [-7, 7], [7, 7]]) + redPulse(6.6, 6.6, 1);
  return g(s);
}

// Batería antiaérea: ground-to-air missile box with its tracking radar
export function bateria() {
  let s = shadow("M-10,-10 h20 v20 h-20z", 2, 3, 0.5) + pad(10);
  s += rot(0, 1, `<rect x="-6" y="-7" width="12" height="11" rx="1" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/>${tubes(-3.6, -4.6, 3, 2, 1, 3.6, false)}
    <path d="M-3.6,-8 V-12 M0,-8 V-12.6 M3.6,-8 V-12" stroke="#ff9f2e" stroke-width=".25" opacity=".7"/>`, -30, 30, 8);
  s += `<circle cx="6.4" cy="6.4" r="2.6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>` + spin(6.4, 6.4, `<path d="M4.2,6.4 A2.2,2.2 0 0 1 8.6,6.4" fill="none" stroke="#d9d4cc" stroke-width=".7"/>`, 2);
  s += bolts([[-8, -8], [8, -8], [-8, 8]]) + stencil(-5, 7.6, "AA", 1.8) + redPulse(-7.4, 8, .9);
  return g(s);
}

// Coherence: a pylon that throws a force field over everything near it
export function escudo(r = 24) {
  let s = shield(r) + shadow("M-7,-7 h14 v14 h-14z", 2, 3, 0.5);
  s += `<path d="M0,-8 L7,-4 L7,4 L0,8 L-7,4 L-7,-4 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/>`;
  s += `<path d="M0,-5 L4.4,-2.5 L4.4,2.5 L0,5 L-4.4,2.5 L-4.4,-2.5 Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>`;
  s += glow(0, 0, 3.4, "gx-cyan", 1.6) + `<circle cx="0" cy="0" r="1" fill="#e9fdff"/>`;
  for (let i = 0; i < 3; i++) s += `<circle cx="0" cy="0" r="3" fill="none" stroke="#9fe9ff" stroke-width=".3"><animate attributeName="r" values="3;${r}" dur="3s" begin="${i}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0" dur="3s" begin="${i}s" repeatCount="indefinite"/></circle>`;
  s += `<g class="tanks"><rect x="-9.4" y="3" width="2.4" height="4" rx="1" fill="#5c6236" stroke="#1e1f12" stroke-width=".25"/><rect x="7" y="3" width="2.4" height="4" rx="1" fill="#5c6236" stroke="#1e1f12" stroke-width=".25"/></g>`;
  return g(s);
}

// Barrier: a wall segment, bolted plates over a core
export function muro(w = 32) {
  let s = shadow(`M${-w / 2},-3 h${w} v6 h${-w}z`, 1.6, 2.4, 0.5);
  s += `<rect x="${-w / 2}" y="-3" width="${w}" height="6" rx=".6" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/><rect x="${-w / 2}" y="-3" width="${w}" height="1.6" fill="#fff" opacity=".2"/>`;
  for (let x = -w / 2 + 1; x < w / 2 - 1; x += 6) s += plate(x, -2, 5, 4) + bolts([[x + .6, -1.4], [x + 4.4, -1.4], [x + .6, 1.4], [x + 4.4, 1.4]]);
  s += `<rect x="${-w / 2}" y="2.4" width="${w}" height=".9" fill="url(#gx-haz)"/>`;
  return g(s);
}

// Collapse: buried disc that waits; a red light under the dust
export function mina() {
  let s = `<circle cx="0" cy="0" r="4.4" fill="#5a4a2c" opacity=".45" filter="url(#gx-blur)"/>`;
  s += `<circle cx="0" cy="0" r="3" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35"/><circle cx="0" cy="0" r="1.8" fill="url(#gx-dark)"/>`;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; s += `<line x1="${Math.cos(a) * 1.9}" y1="${Math.sin(a) * 1.9}" x2="${Math.cos(a) * 3.6}" y2="${Math.sin(a) * 3.6}" stroke="#1a1712" stroke-width=".5"/>`; }
  s += blink(0, 0, .9, "gx-red", 1.6);
  return g(s);
}

// Torre de radar: a mast with a turning dish; sees far and finds mines
export function radar() {
  let s = shadow("M-6,-6 h12 v12 h-12z", 3, 4, 0.5) + pad(6.4);
  s += `<path d="M-4,-4 L4,4 M4,-4 L-4,4" stroke="#2b2418" stroke-width=".8"/><circle cx="0" cy="0" r="2" fill="url(#gx-olive)"/>`;
  s += spin(0, 0, `<path d="M-9,-2 Q0,-7 9,-2 L8,0 Q0,-4.4 -8,0 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".35"/><line x1="0" y1="0" x2="0" y2="-5" stroke="#1a1712" stroke-width=".5"/>
    <path d="M-6,-3 L-11,-14 L11,-14 L6,-3 Z" fill="url(#gx-scan)" opacity=".3"/>`, 4);
  s += blink(0, 0, 1, "gx-red", 1);
  return g(s);
}

/* ================= buildings ================= */

// Laboratorio: R&D; glass domes over the benches, sample tanks glowing violet
export function laboratorio() {
  let s = shadow("M-26,-20 h52 v40 h-52z", 4, 5, 0.45);
  s += `<rect x="-26" y="-20" width="52" height="40" rx="3" fill="#2a2d33" stroke="#14161a" stroke-width=".8"/><rect x="-26" y="-20" width="52" height="40" rx="3" fill="url(#gx-plate)"/>`;
  s += `<rect x="-24" y="-18" width="26" height="24" rx="2" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/>${vents(-22, -16, 9, 6, 2.2)}`;
  s += `<circle cx="-5" cy="-6" r="6.6" fill="url(#gx-visor)" stroke="#21140a" stroke-width=".5" opacity=".9"/><path d="M-11,-6 H1 M-5,-12.4 V.4 M-9.6,-10.6 L-.4,-1.4" stroke="#21140a" stroke-width=".3" opacity=".6"/>`;
  s += `<circle cx="14" cy="-8" r="8.4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".5"/><circle cx="14" cy="-8" r="6.6" fill="url(#gx-visor)" opacity=".85"/>` + spin(14, -8, `<path d="M8,-8 H20" stroke="#21140a" stroke-width=".35" opacity=".6"/>`, 12);
  for (const [x, y] of [[-20, 12], [-14, 12], [-8, 12]]) s += `<rect x="${x - 2}" y="${y - 3.4}" width="4" height="6.8" rx="2" fill="#1a1712" stroke="#6b5634" stroke-width=".3"/>` + glow(x, y, 2.6, "gx-violet", 1.4 + x * .02);
  s += `<rect x="4" y="6" width="20" height="12" rx="1.4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".4"/><rect x="6" y="8" width="7" height="3" rx=".5" fill="url(#gx-glass)"/><rect x="15" y="8" width="7" height="3" rx=".5" fill="url(#gx-glass)"/>`;
  s += `<line x1="20" y1="-18" x2="23" y2="-26" stroke="#2b2418" stroke-width=".6"/>` + blink(23, -26, 1.4, "gx-red", 1.2);
  s += stencil(-11, 4.4, "LAB", 2.6) + `<rect x="-26" y="18" width="52" height="2" fill="url(#gx-haz)"/>`;
  return g(s);
}

// Hábitat: crew modules joined by tubes, with a small greenhouse; +10 command
export function habitat() {
  let s = shadow("M-22,-16 h44 v32 h-44z", 4, 5, 0.45);
  for (const [x, y] of [[-10, 0], [10, 0], [0, -6]]) s += `<line x1="0" y1="2" x2="${x}" y2="${y}" stroke="#6b5634" stroke-width="3.4"/>`;
  for (const [x, y, r] of [[-12, 4, 9], [12, 4, 9], [0, -9, 7]]) {
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/><circle cx="${x}" cy="${y}" r="${r - 2.4}" fill="url(#gx-olive)" opacity=".5"/>`;
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; s += `<rect x="${x + Math.cos(a) * (r - 1.2) - .6}" y="${y + Math.sin(a) * (r - 1.2) - .6}" width="1.2" height="1.2" fill="#ffd27a"><animate attributeName="opacity" values="1;.4;1" dur="${3 + i}s" repeatCount="indefinite"/></rect>`; }
  }
  s += `<circle cx="0" cy="-9" r="3.6" fill="#9fbf4a" opacity=".85"/><circle cx="0" cy="-9" r="4.6" fill="url(#gx-glass)" opacity=".35"/>`;
  s += stencil(-12, 5, "H-1", 2) + redPulse(18, 12, 1.4);
  return g(s);
}

/* ================= bombs ================= */
const fins = `<path d="M-2.4,5 L-4,8 L-1,7 Z M2.4,5 L4,8 L1,7 Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/>`;
export const bombs = {
  racimo: () => g(fins + `<rect x="-2.6" y="-7" width="5.2" height="13" rx="2.4" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".35"/>` + Array.from({ length: 6 }, (_, i) => `<circle cx="${-1.2 + (i % 2) * 2.4}" cy="${-4 + Math.floor(i / 2) * 3}" r=".8" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".2"/>`).join("") + stencil(0, 6, "RC", 1)),
  perforante: () => g(fins + `<path d="M0,-10 L2,-5 L2,6 L-2,6 L-2,-5 Z" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".35"/><path d="M0,-10 L2,-5 L-2,-5 Z" fill="#1a1712"/><rect x="-2" y="0" width="4" height="1" fill="url(#gx-haz)"/>`),
  pulso: () => g(`<circle cx="0" cy="0" r="4" fill="url(#gx-dark)" stroke="#1c1f25" stroke-width=".35"/>` + glow(0, 0, 3, "gx-cyan", .8) + [5.4, 7].map((r, i) => `<circle cx="0" cy="0" r="${r}" fill="none" stroke="#9fe9ff" stroke-width=".35" opacity=".7"><animate attributeName="opacity" values=".8;.1;.8" dur="1.2s" begin="${i * .3}s" repeatCount="indefinite"/></circle>`).join("")),
  incendiaria: () => g(fins + `<rect x="-2.6" y="-6" width="5.2" height="12" rx="1.4" fill="#8a3a1a" stroke="#2b1408" stroke-width=".35"/><rect x="-2.6" y="-2" width="5.2" height="1" fill="#ffb347"/>` + `<circle cx="0" cy="-7.6" r="2.4" fill="url(#gx-fire)"><animate attributeName="r" values="1.6;2.8;1.6" dur=".4s" repeatCount="indefinite"/></circle>`),
  crater: () => g(fins + `<ellipse cx="0" cy="-.5" rx="4.2" ry="6.6" fill="url(#gx-dark)" stroke="#000" stroke-width=".4"/><rect x="-4.2" y="-1" width="8.4" height="1.2" fill="url(#gx-haz)"/>` + glow(0, -4.4, 1, "gx-violet", 1)),
};

/* ================= R&D evolutions ================= */
// The rank badge every upgraded machine wears: one chevron for Mk II, two and a star for Mk III.
const badge = (x, y, lvl, k = 1) => {
  if (lvl < 2) return "";
  let s = `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-1.8" y="-1.5" width="3.6" height="${lvl === 3 ? 3.6 : 2.4}" rx=".4" fill="#1a1712" opacity=".85"/>`;
  s += `<path d="M-1.2,-.2 L0,-1 L1.2,-.2" fill="none" stroke="#ff9f2e" stroke-width=".45"/>`;
  if (lvl === 3) s += `<path d="M-1.2,.8 L0,0 L1.2,.8" fill="none" stroke="#ff9f2e" stroke-width=".45"/><circle cx="0" cy="1.5" r=".35" fill="#59d8ff"/>`;
  return s + "</g>";
};
const armour = (pts, fill = "url(#gx-olive)") => pts.map(([x, y, w, h]) => plate(x, y, w, h, fill) + bolts([[x + .5, y + .5], [x + w - .5, y + .5], [x + .5, y + h - .5], [x + w - .5, y + h - .5]])).join("");
const coil = (x, y1, y2, gap = 1.6) => { let s = ""; for (let y = y1; y <= y2; y += gap) s += `<rect x="${x - 1.3}" y="${y}" width="2.6" height=".7" rx=".3" fill="#59d8ff" opacity=".85"><animate attributeName="opacity" values=".4;1;.4" dur=".9s" begin="${(y - y1) * .05}s" repeatCount="indefinite"/></rect>`; return s; };

// for each unit: its Mk II extras and its Mk III extras (Mk III also keeps Mk II's), and where the badge goes
export const EVO = {
  perforadora: { badge: [0, 3, 1.2],
    2: armour([[-16.6, -6, 2, 14], [14.6, -6, 2, 14]]) + [-19, -22, -25].map((y, i) => `<path d="M${-3.6 + i * .9},${y} L${3.6 - i * .9},${y}" stroke="#ff9f2e" stroke-width=".55"/>`).join(""),
    3: [-7.5, 7.5].map((x) => `<path d="M${x - 2.6},-16 L${x},-25 L${x + 2.6},-16 Z" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".35"/><path d="M${x - .9},-22.4 L${x},-25 L${x + .9},-22.4 Z" fill="#bff3ff"/>` + glow(x, -25, 1.2, "gx-cyan", .5)).join("") + `<path d="M-2,-27.6 L0,-31 L2,-27.6 Z" fill="#bff3ff"/>` + glow(0, -31, 1.4, "gx-cyan", .5) },
  taladro: { badge: [0, 11.6, 1.2],
    2: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => `<path d="M${x * 8},${y * 3} Q${x * 11},${y * 11} ${x * 3},${y * 8}" fill="none" stroke="#59d8ff" stroke-width=".9" opacity=".8"/>`).join("") + armour([[-15.4, -6, 1.8, 12], [13.6, -6, 1.8, 12]]),
    3: glow(0, 0, 7, "gx-violet", 1) + `<circle cx="0" cy="0" r="9" fill="none" stroke="#b57bff" stroke-width=".6" stroke-dasharray="1.4 1"><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="3s" repeatCount="indefinite"/></circle>` + coil(-15, -12, -4) + coil(15, -12, -4) },
  segadora: { badge: [0, 13, 1.2],
    2: `<rect x="-22" y="-26.6" width="44" height="5" rx="1.6" fill="url(#gx-dark)" stroke="#000" stroke-width=".4"/><line x1="-21" y1="-24.1" x2="21" y2="-24.1" stroke="#c9d26a" stroke-width="3.4" stroke-dasharray=".8 1.6" opacity=".85"><animate attributeName="stroke-dashoffset" from="0" to="-2.4" dur=".25s" repeatCount="indefinite"/></line>`,
    3: `<circle cx="0" cy="7" r="8.6" fill="url(#gx-glass)" opacity=".28" stroke="#bff3ff" stroke-width=".4"/><path d="M-8.6,7 H8.6 M0,-1.6 V15.6 M-6,1 L6,13 M6,1 L-6,13" stroke="#bff3ff" stroke-width=".25" opacity=".7"/>` + glow(0, 7, 4, "gx-heal", 2) },
  automata: { badge: [-1.4, 4.4, .7],
    2: `<rect x="-6.4" y="-4.8" width="1.1" height="2.6" rx=".4" fill="url(#gx-amber)"/><rect x="5.3" y="-4.8" width="1.1" height="2.6" rx=".4" fill="url(#gx-amber)"/>` + [-6.3, 6.7].map((x) => `<ellipse cx="${x}" cy="7.6" rx=".7" ry="1.4" fill="url(#gx-fire)"><animate attributeName="ry" values="1;1.8;1" dur=".3s" repeatCount="indefinite"/></ellipse>`).join(""),
    3: `<path d="M0,6.4 L0,9.6 L2.4,11" stroke="url(#gx-olive)" stroke-width="1.1" fill="none" stroke-linecap="round"/>` + glow(2.8, 11.4, 1.8, "gx-heal", .8) + `<path d="M2.1,11.4 h1.4 M2.8,10.7 v1.4" stroke="#fff" stroke-width=".35"/>` },
  mula: { badge: [0, -14.8, .8],
    2: armour([[-10.4, -9, 1.6, 8], [8.8, -9, 1.6, 8], [-10.4, 1, 1.6, 8], [8.8, 1, 1.6, 8]]) + `<path d="M-7,-9 Q0,-13 7,-9" fill="none" stroke="#c9864f" stroke-width="1.4" opacity=".8"/>`,
    3: `<rect x="-.6" y="25" width="1.2" height="4" fill="#2b2418"/><rect x="-8" y="28.6" width="16" height="20" rx="1" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".45"/><rect x="-6.6" y="30" width="13.2" height="17" rx=".6" fill="#1a1712"/>` +
      [[-9.6, 33], [9.6, 33], [-9.6, 43], [9.6, 43]].map(([x, y]) => wheel(x, y, 3.6, 7, 0.45)).join("") +
      [[-3.6, 33, 2.4], [1.4, 32.6, 2.8], [4.4, 37, 2], [-2.6, 38.6, 3], [2.6, 42, 2.6], [-3.6, 44, 2.2]].map(([x, y, r], i) => `<path d="M${x - r},${y} L${x - r * .4},${y - r * .9} L${x + r * .7},${y - r * .6} L${x + r},${y + r * .3} L${x + r * .2},${y + r * .9} L${x - r * .8},${y + r * .6} Z" fill="${i % 2 ? "#c9864f" : "#b59a68"}" stroke="#000" stroke-opacity=".4" stroke-width=".3"/>`).join("") + blink(-7.6, 48, 1, "gx-red", 1) + blink(7.6, 48, 1, "gx-red", 1) },
  halcon: { badge: [0, 1.2, .6],
    2: `<line x1="0" y1="-7" x2="0" y2="-10.4" stroke="#2b2418" stroke-width=".4"/>` + spin(0, -10.4, `<path d="M-2.4,-10.4 Q0,-12.4 2.4,-10.4" fill="none" stroke="#d9d4cc" stroke-width=".6"/>`, 1.6) + `<path d="M-1,-7 L-13,-34 L13,-34 L1,-7 Z" fill="url(#gx-scan)" opacity=".5"/>`,
    3: `<g opacity=".9"><rect x="-15" y="-9" width="30" height="18" rx="9" fill="none" stroke="#9fe9ff" stroke-width=".35" stroke-dasharray="1 1.4"><animate attributeName="stroke-dashoffset" from="0" to="-4.8" dur="1s" repeatCount="indefinite"/></rect></g>` + `<rect x="-15" y="-9" width="30" height="18" rx="9" fill="#59d8ff" opacity=".07"><animate attributeName="opacity" values=".02;.14;.02" dur="2s" repeatCount="indefinite"/></rect>` },
  tripulante: { badge: null,
    2: `<rect x="-1.6" y="-.3" width="3.2" height="1.6" rx=".5" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".15"/><circle cx="0" cy="-.35" r=".75" fill="#f4f6f8"/><path d="M-.5,-.75 Q0,-1.1 .5,-.75" stroke="#ff9f2e" stroke-width=".35" fill="none"/>`,
    3: `<rect x="1" y="-2.4" width=".35" height="2.2" fill="#1a1712"/>` + glow(1.18, -2.6, .55, "gx-cyan", .6) },
  astillero: { badge: [0, -20, 2.4],
    2: `<rect x="36" y="-26" width="16" height="44" rx="1.5" fill="#15171b" stroke="#4a505b" stroke-width=".6"/><rect x="34.4" y="-28" width="1.6" height="48" fill="url(#gx-amber)"/><rect x="52" y="-28" width="1.6" height="48" fill="url(#gx-amber)"/><rect x="38" y="-10" width="12" height="16" fill="none" stroke="#8a919c" stroke-width=".6" stroke-dasharray="2 1.2"/><rect x="38" y="16" width="12" height="2.4" fill="url(#gx-amber)"/>` + flash(42, -2, 1.4, .6),
    3: `<rect x="-34" y="33" width="88" height="5" fill="#1a1712" stroke="#4a505b" stroke-width=".4"/><line x1="-33" y1="35.5" x2="53" y2="35.5" stroke="#4b5059" stroke-width="3.6" stroke-dasharray="1 1.4"><animate attributeName="stroke-dashoffset" from="0" to="-4.8" dur=".6s" repeatCount="indefinite"/></line>` +
      [-20, 0, 20, 40].map((x, i) => `<rect x="${x}" y="33.8" width="3.4" height="3.4" fill="${["#d9d4cc", "#c9864f", "#9fb8c8", "#c9d26a"][i]}"><animate attributeName="x" values="${x};${x + 10}" dur="2s" repeatCount="indefinite"/></rect>`).join("") +
      [[-24, 30], [24, 30]].map(([x, y]) => rot(x, y, `<circle cx="${x}" cy="${y}" r="1.6" fill="url(#gx-dark)"/><path d="M${x},${y} L${x + 5},${y + 3}" stroke="url(#gx-amber)" stroke-width="1"/>`, -40, 40, 1.6)).join("") },
  arca: { badge: [0, -24, 3],
    2: armour([[-33, -6, 4, 16], [29, -6, 4, 16], [-20, 28, 3.4, 18], [16.6, 28, 3.4, 18]]),
    3: shield(48, 70, 0, -2) },
  centinela: { badge: [0, -1, .45],
    2: `<path d="M3.5,-2 Q5.6,-.6 5,2.4" fill="none" stroke="#c9a24a" stroke-width=".8" stroke-dasharray=".4 .3"/>`,
    3: armour([[-4.4, -3.4, 1.4, 4], [3, -3.4, 1.4, 1.8]], "url(#gx-ti)") + shield(7.4, 8.4, 0, -.6) },
  rinoceronte: { badge: [-4.4, 11, .9],
    2: Array.from({ length: 6 }, (_, i) => `<rect x="-9.8" y="${-11 + i * 4.2}" width="1.6" height="3.4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/><rect x="8.2" y="${-11 + i * 4.2}" width="1.6" height="3.4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/>`).join(""),
    3: rot(0, 1, `<rect x="-1.5" y="-30" width="3" height="5.6" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".3"/>${coil(0, -24, -8, 2)}${glow(0, -30.6, 2, "gx-cyan", .6)}`, -18, 18, 7) },
  lanza: { badge: [4.6, 6.4, .8],
    2: `<rect x="-.75" y="-38" width="1.5" height="8" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".3"/><rect x="-1.5" y="-39.4" width="3" height="2" rx=".3" fill="url(#gx-dark)"/>`,
    3: `<circle cx="-5.4" cy="-2" r="2.2" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>` + spin(-5.4, -2, `<path d="M-7.4,-2 A2,2 0 0 1 -3.4,-2" fill="none" stroke="#d9d4cc" stroke-width=".6"/>`, 1.4) + `<line x1="-5.4" y1="-2" x2="-12" y2="-44" stroke="#ff2d2d" stroke-width=".25" opacity=".7"><animate attributeName="opacity" values=".2;.8;.2" dur="1s" repeatCount="indefinite"/></line>` },
  halconC: { badge: [0, 3.4, .7],
    2: [-15.6, 15.6].map((x) => `<rect x="${x - 1.9}" y="4.4" width="3.8" height="2.2" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/>${tubes(x - 1.1, 5.5, 3, 1, .35, 1.1)}`).join(""),
    3: [-5.6, 5.6].map((x) => `<g transform="translate(${x} 9) scale(.45)">${bombs.perforante()}</g>`).join("") + shield(16, 11) },
  avispa: { badge: [0, 1.4, .6],
    2: [-1.6, 1.6].map((x) => `<ellipse cx="${x}" cy="17" rx="1.8" ry="5" fill="url(#gx-jet)"><animate attributeName="ry" values="4;6;4" dur=".15s" repeatCount="indefinite"/></ellipse>`).join(""),
    3: [-9.4, 9.4].map((x) => `<rect x="${x - .35}" y="2" width=".7" height="3.6" fill="#1a1712"/>` + glow(x, 1.8, .9, "gx-cyan", .5)).join("") },
  carguero: { badge: [0, 4, 1.4],
    2: `<rect x="-6.6" y="13" width="13.2" height="8" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><rect x="-5" y="14.4" width="10" height="4.4" rx=".5" fill="#1a1712" opacity=".6"/><rect x="-6" y="21" width="12" height="2.6" fill="url(#gx-haz)"/>`,
    3: shield(26, 30) + `<line x1="0" y1="23.6" x2="0" y2="32" stroke="#d9d4cc" stroke-width=".35" stroke-dasharray="1 .6"/><circle cx="0" cy="32.6" r=".9" fill="#ff9f2e"/>` },
  oruga: { badge: [0, 8.4, .9],
    2: rot(0, 0, `<rect x="-.7" y="-9.6" width="1.4" height="7" fill="#1a1712"/><circle cx="0" cy="-1" r="3" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".35"/><rect x="-1" y="-1.6" width="2" height=".9" rx=".3" fill="url(#gx-visor)"/>${flash(0, -10, 1.4, .5)}`, -35, 35, 5),
    3: `<rect x="-5.6" y="17" width="11.2" height="4.6" rx=".6" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".35"/>` + glow(0, 19.3, 2, "gx-heal", 1.2) + `<path d="M-1,19.3 h2 M0,18.3 v2" stroke="#fff" stroke-width=".4"/>` },
  torreta: { badge: [-5.6, 5.4, .9],
    2: rot(0, 0, `<rect x="-.6" y="-16" width="1.2" height="12" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/>${flash(0, -16.8, 1.3, .7)}`, -40, 40, 6),
    3: `<rect x="3.6" y="-8.6" width="5" height="4" rx=".5" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".3"/>${tubes(4.6, -7.6, 3, 2, .5, 1.5, true)}` },
  bateria: { badge: [5.8, -6.6, .8],
    2: `<circle cx="6.4" cy="6.4" r="3.6" fill="none" stroke="#d9d4cc" stroke-width=".4" opacity=".6"/><path d="M6.4,6.4 L-14,-30 L26,-30 Z" fill="url(#gx-scan)" opacity=".18"/>`,
    3: rot(0, 1, `<path d="M-3.6,-8 V-15 M0,-8 V-16 M3.6,-8 V-15" stroke="#ff9f2e" stroke-width=".5"/>${[-3.6, 0, 3.6].map((x) => flash(x, -15.6, 1, .9)).join("")}`, -30, 30, 8) },
  escudo: { badge: [0, 6.4, .8], wide: true,
    2: shield(30) + `<circle cx="0" cy="0" r="30" fill="none" stroke="#9fe9ff" stroke-width=".25" stroke-dasharray="2 2" opacity=".6"/>`,
    3: shield(30) + glow(0, 0, 5, "gx-cyan", 1) + `<rect x="-9.6" y="2.6" width="19.2" height="5" fill="#2a2d33" opacity=".95"/>` + [-8.2, 8.2].map((x) => `<rect x="${x - 1.2}" y="3" width="2.4" height="4" rx="1" fill="url(#gx-ti)"/>`).join("") },
  muro: { badge: [14, 0, .7],
    2: `<rect x="-16" y="-4.6" width="32" height="1.6" rx=".4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/><rect x="-16" y="3" width="32" height="1.6" rx=".4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/>`,
    3: Array.from({ length: 5 }, (_, i) => `<rect x="${-15 + i * 6}" y="-2" width="5" height="4" rx=".5" fill="#59d8ff" opacity=".22"><animate attributeName="opacity" values=".12;.4;.12" dur="2s" begin="${i * .3}s" repeatCount="indefinite"/></rect>`).join("") },
  mina: { badge: null,
    2: `<circle cx="0" cy="0" r="4.2" fill="#3a2f1e" opacity=".55"/>` + blink(0, 0, .6, "gx-red", 2.4),
    3: `<circle cx="0" cy="0" r="4.6" fill="none" stroke="#ff9f2e" stroke-width=".35" stroke-dasharray=".8 .8"><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="4s" repeatCount="indefinite"/></circle>` },
  laboratorio: { badge: [-11, 9, 2.4],
    2: `<rect x="26" y="-14" width="12" height="28" rx="2" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/>` + [-8, 0, 8].map((y) => `<rect x="28.4" y="${y - 2.4}" width="7" height="4.8" rx="1" fill="#1a1712"/>` + glow(32, y, 2.2, "gx-violet", 1.1)).join(""),
    3: null },
};

const inject = (svg, extra) => { const i = svg.lastIndexOf("</g>"); return svg.slice(0, i) + extra + svg.slice(i); };
// a unit's drawing at an R&D level (1, 2 or 3)
// Every Mk III wears matte black stealth: hull surfaces (the concrete, sand, olive and plate gradients and any dull or
// muted colour) go near-black by their lightness; bright saturated lights (fire, amber, cyan, signal lamps) stay, dimmed
const SURF = /url\(#gx-(con2|hull2|dark|obsid)\)/g, SURF_L = /url\(#gx-(con|hull|sand|olive|plate|ti|ivory|wing)\)/g;
const darkHex = (h, edge) => {
  const x = h.length === 4 ? h.slice(1).split("").map((c) => parseInt(c + c, 16)) : [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mx = Math.max(...x) / 255, mn = Math.min(...x) / 255, sat = mx ? (mx - mn) / mx : 0, L = (mx + mn) / 2;
  if (sat >= .6 || (sat >= .45 && mx >= .85)) return h;
  const hx = (n) => Math.round(n).toString(16).padStart(2, "0");
  // surfaces go matte black; edges go a dark grey a step lighter, so the silhouette still reads on dark ground
  const v = edge ? (.3 + L * .14) * 255 : (.08 + L * .2) * 255;
  return "#" + hx(v) + hx(v) + hx(v);
};
// Mk III: matte black stealth in black and dark grey; dull hull colours go near-black, edges and light seams go
// dark grey, fire and signal lights stay
export const stealth = (svg) => svg.replace(SURF, "#161616").replace(SURF_L, "#2b2b2b")
  .replace(/#ffb347/gi, "#6e6e6e").replace(/#d6d2ca/gi, "#4a4a4a")
  .replace(/(fill|stroke|stop-color)="(#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?)"/g, (m, a, h) => `${a}="${darkHex(h, a === "stroke")}"`)
  .replace(/values="\.45;1;\.45"/g, 'values=".4;.8;.4"');
export function drawLevel(u, lvl = 1) {
  if (lvl === 3) return stealth(drawLevel0(u, 3));
  return drawLevel0(u, lvl);
}
function drawLevel0(u, lvl) {
  const own = LEVEL_DRAW[u.id] && LEVEL_DRAW[u.id][lvl];
  if (own) return own();
  let s = u.draw();
  const e = EVO[u.id];
  if (!e || lvl < 2) return s;
  let extra = (e[2] || "") + (lvl === 3 ? e[3] || "" : "");
  if (e.badge) extra += badge(...e.badge.slice(0, 2), lvl, e.badge[2]);
  // the Mule's Mk III pulls a trailer; it goes behind the truck
  if (u.id === "mula" && lvl === 3) { s = inject(s, e[2] + badge(e.badge[0], e.badge[1], 3, e.badge[2])); const i = s.indexOf(">", s.indexOf("<g")) + 1; return s.slice(0, i) + e[3] + s.slice(i); }
  return inject(s, extra);
}

/* ================= the catalogue: every unit, its levels and its sheet ================= */
const M = (mk1, mk2, mk3) => [mk1, mk2, mk3];
export const CATALOG = [
  { group: "Recolección y base", units: [
    { id: "arca", name: "Arca", role: "Base principal", draw: arcaM, stats: "Vida 2000 · Estructura, blindaje 2 · Cañón 20 cinético, alcance 90 · +20 de mando",
      lv: M("Una hoja colosal de gris concreto en terrazas brutalistas, con cuatro patas de aterrizaje: almacena, repara y da 20 de mando.", "Hangares laterales con bahías iluminadas y un radar dorsal; vida 2600 y blindaje 3.", "Dos anillos de salto gigantes contrarrotantes, sostenidos por seis rayos, y escudo propio de 400.") },
    { id: "astillero", name: "Astillero", role: "Fábrica", draw: astilleroM, stats: "Vida 900 · Estructura, blindaje 1 · 300 hierro, 100 cobre · 60 s",
      lv: M("Plataforma de concreto con una bahía de montaje, grúa puente, torres de control y de energía; fabrica 4 máquinas en paralelo.", "Segunda bahía en paralelo con su propia grúa: fabrica 6 máquinas en paralelo.", "Tercera bahía y línea automática de salida: fabrica 8 máquinas en paralelo; tiempos 30 % menores.") },
    { id: "perforadora", name: "Perforadora", role: "Extractor de superficie", draw: perforadoraM, stats: "Vida 220 · Pesada · Hierro, cobre, silicio, titanio · 120 hierro, 40 cobre · 20 s",
      lv: M("Orugas y broca frontal: 2,2 por segundo.", "Doble broca con rociadores, faldones, cinta transportadora a la tolva trasera, jaula antivuelco y barra de luces: 40 % más rápida.", "Cuatro orugas y un tambor de corte ancho con dientes de diamante; cinta central a una tolva grande y cabina enjaulada: +80 % y vida 300.") },
    { id: "taladro", name: "Taladro profundo", role: "Extractor profundo", draw: taladroM, stats: "Vida 300 · Pesada, blindaje 1 · Iridio y plasma · 200 hierro, 60 titanio · 35 s",
      lv: M("Se ancla con cuatro patas: 0,8 por segundo de iridio o plasma.", "Plataforma hexagonal de seis patas, dos torres de enfriamiento y tubos celestes: +40 %.", "Taladro de plasma: cubierta blindada sobre el núcleo, ocho patas, torre de celosía, bancos de radiadores y conductos de refrigeración: +90 % y abre vetas profundas nuevas.") },
    { id: "segadora", name: "Segadora", role: "Cosechador", draw: segadoraM, stats: "Vida 180 · Ligera · Alimentos · 80 hierro, 40 silicio · 18 s",
      lv: M("Seis ruedas y un cabezal ancho: 2,5 por segundo.", "Ocho ruedas, cabezal doble, tanque mayor y brazo de descarga lateral: +40 %.", "Sobre orugas, cabezal triple de titanio e invernadero móvil con cúpula de paneles sobre el cultivo: +80 %; la parcela crece el doble de rápido.") },
    { id: "automata", name: "Autómata", role: "Obrero sin tripulación", draw: automataM, stats: "Vida 120 · Ligera · Construye defensas; 1,2 por segundo · 60 hierro, 20 silicio · 12 s",
      lv: M("Orugas, cortador de plasma y broca escalonada; construye torretas, muros y minas.", "Faldones, pinza pesada, soplete con manguera, pistones y portaherramientas: construye 50 % más rápido, velocidad 20.", "Cuatro módulos de oruga independientes, casco de titanio y grúa articulada con haz de reparación verde: repara máquinas a 5 por segundo.") },
    { id: "mula", name: "Tolva", role: "Transporte de carga", draw: mulaM, stats: "Vida 260 · Pesada · Carga 40 · 100 hierro, 30 cobre · 15 s",
      lv: M("Camión 6x6 con la carga bajo red.", "Todo terreno profesional: ejes pórtico, cabrestante, barras de roca, snorkel, parrilla con luces y tablas de rescate. Carga 60, vida 340.", "Camión blindado 8x8 antiminas: casco en cuña, jaula de listones, estación de armas remota, lanzahumo y tolva basculante. Carga 100, vida 480.") },
    { id: "halcon", name: "Oracle", role: "Explorador", draw: halconM, stats: "Vida 90 · Ligera, aire · Visión 220 · 60 hierro, 40 silicio, 20 combustible · 15 s",
      lv: M("Dron aguja que atraviesa un anillo de sensores; vuela sobre la niebla y revela el mapa.", "Anillo más grande con paneles de radar que giran, disco central y aletas en flecha: visión 300.", "Manto de fase: el casco parpadea hasta casi desaparecer y un contorno vibra a su alrededor; invisible mientras no se mueva.") },
    { id: "tripulante", name: "Observer", role: "Piloto y defensa a pie", draw: () => `<g transform="scale(4)">${tripulante()}</g>`, stats: "Vida 45 · Ligera · Rifle 6 cinético, alcance 50 · 50 alimentos · 8 s",
      lv: M("Traje espacial y rifle.", "Exotraje con hombreras blindadas y rifle mayor: vida 70, rifle 9.", "Armadura de titanio con escudo personal y rifle de plasma: 14 de energía.") },
  ]},
  { group: "Ataque", units: [
    { id: "centinela", name: "Quark", role: "Infantería mecanizada", draw: centinela, stats: "Vida 140 · Ligera, blindaje 1 · Ametralladora 8 cinético cada 0,6 s, alcance 60 · Tierra y aire · 75 hierro, 25 cobre",
      lv: M("Caminante de dos patas con ametralladora y placa en el brazo; barato, pelea en grupo.", "Hombreras blindadas, ametralladora doble con cinta de munición perforante y lanzacohetes en el hombro: daño 11.", "Plataforma de cuatro patas en titanio, cañón rotativo, visor de barrido, lanzahumo y emisor de escudo de 30: vida 190.") },
    { id: "rinoceronte", name: "Boson", role: "Tanque pesado", draw: rinoceronte, stats: "Vida 520 · Pesada, blindaje 3 · Cañón 40 explosivo cada 2 s, alcance 80 · Tierra · 220 hierro, 80 titanio, 20 combustible",
      lv: M("Orugas anchas y torreta con cañón largo: rompe defensas y tanques.", "Faldones sobre las orugas, ladrillos de blindaje reactivo en casco y torreta, cañón con freno de boca, lanzahumo y repuestos: blindaje 5.", "Cuatro orugas, casco en cuña, protección activa con sensores, jaula trasera y cañón de riel de bobinas celestes: 60 de energía, alcance 100.") },
    { id: "lanza", name: "Tunnel", role: "Artillería", draw: lanza, stats: "Vida 200 · Pesada · Obús 60 explosivo cada 3,5 s, alcance 200, salpicadura 20 · Tierra · 180 hierro, 60 titanio, 40 cobre",
      lv: M("Seis ruedas, palas clavadas atrás y un tubo largo: castiga de lejos, frágil de cerca.", "Autopropulsado 8x8: torreta blindada con cargador automático, tubo más largo con freno de boca y palas reforzadas: alcance 240.", "Sobre orugas, con radar de contrabatería giratorio, láser de puntería, protección activa y módulo de munición guiada: salpicadura 30.") },
    { id: "halconC", name: "Qubit", role: "Ataque aire contra tierra", draw: sable1, stats: "Vida 150 · Ligera, aire · Escudo 30 · Cohetes 24 explosivo cada 1,5 s, alcance 70 · 120 hierro, 60 silicio, 40 combustible",
      lv: M("Cubo macizo en terrazas con su núcleo de Bloch al centro (una esfera con la flecha de estado girando), dos motores cilíndricos, 1 bomba y cohetes en el borde de ataque.", "Más ancho, con cuatro motores, un anillo de salto completo y 2 bombas: daño 30.", "Negro mate stealth, anillo de salto doble, cuatro motores pesados, 3 bombas y escudo de 60.") },
    { id: "avispa", name: "Photon", role: "Caza aire contra aire", draw: avispaF1, stats: "Vida 130 · Ligera, aire · Escudo 40 · Láser 14 energía cada 0,8 s, alcance 90 · Aire · 100 hierro, 60 silicio, 20 iridio",
      lv: M("Cuña triangular pequeña en dos terrazas, costura de luz en el lomo, ranuras de cañón y dos propulsores. Caza Oracles y Teleporters.", "Cuña mayor en tres terrazas brutalistas, la hoja como espina, ranuras de cañón y un anillo de salto completo girando alrededor de la cola. Velocidad 80.", "Cuña azul, alargada y afilada, sobre un anillo de salto doble contrarrotante; bloque de propulsión pesado con cinco toberas, lanza al frente y, al acelerar, desgarra el espacio. Cadencia 0,5 s.") },
  ]},
  { group: "Transporte de tropas", units: [
    { id: "carguero", name: "Teleporter", role: "Transporte aéreo", draw: carguero, stats: "Vida 300 · Pesada, aire · Escudo 60 · Sin arma · 4 cupos · 180 hierro, 80 titanio, 60 combustible",
      lv: M("Bloque monolítico con proa de hoja, terrazas brutalistas, ranuras de sustentación en los costados y escape en rendija; lleva 4 cupos o 3 bombas.", "Más largo, con la hoja como espina, bloques de carga apernados a los costados y un anillo de salto completo en la popa: 6 cupos.", "Portacarga pesado: seis bloques de carga apernados y anillo de salto doble en la popa; escudo de 150 y suelta tropas sin aterrizar.") },
    { id: "oruga", name: "Ancilla", role: "Transporte terrestre", draw: oruga, stats: "Vida 450 · Pesada, blindaje 2 · Ametralladora 8 cinético · 6 cupos · 160 hierro, 60 titanio",
      lv: M("Orugas, escotillas y troneras: las tropas disparan desde dentro.", "Blindado 8x8 con ejes pórtico, estación de armas giratoria, lanzahumo, barra de luces y rampa trasera: daño 14.", "Sobre orugas con jaula de listones, torreta con protección activa y módulo médico trasero: 8 cupos y repara a sus tropas.") },
  ]},
  { group: "Defensas autómatas", units: [
    { id: "torreta", name: "Torreta", role: "Tierra contra tierra", draw: torreta, stats: "Vida 400 · Estructura, blindaje 2 · Cañón doble 14 cinético cada 0,8 s, alcance 90 · 120 hierro, 40 cobre",
      lv: M("Cañón doble giratorio tras sacos de arena.", "Plataforma octogonal con anillo de sacos, torreta blindada con ladrillos reactivos, cañón triple y lanzahumo: daño 20.", "Búnker de concreto con muros antiexplosión, cañón triple de titanio, protección activa y lanzamisiles antiaéreo integrado: también dispara a aire.") },
    { id: "bateria", name: "Batería antiaérea", role: "Tierra contra aire", draw: bateria, stats: "Vida 320 · Estructura, blindaje 1 · Misiles 22 explosivo cada 1,2 s, alcance 130 · Aire · 120 hierro, 60 silicio",
      lv: M("Caja de seis misiles y radar de seguimiento.", "Sistema móvil de largo alcance: lanzador de 4 contenedores con gatos, radar de barrido electrónico y generador. Alcance 160.", "Plataforma blindada 10x10 desplegada sobre gatos: módulo de 12 celdas de lanzamiento vertical, radar giratorio de cuatro caras, dos pods de 15 interceptores en brazos y cañón de defensa cercana. Salva de 3.") },
    { id: "escudo", name: "Coherence", role: "Escudo de fuerza", draw: () => escudo(24), stats: "Vida 350 · Estructura · +150 de escudo en radio 90 · 1 combustible cada 10 s · 150 hierro, 80 silicio, 30 iridio",
      lv: M("Un pilar que lanza una cúpula de fuerza sobre todo lo cercano.", "Tres pilones en triángulo unidos por arcos de energía: cúpula de radio 120.", "Núcleo hexagonal de concreto con seis emisores de titanio y doble cúpula; sin combustible: escudo extra de 250.") },
    { id: "muro", name: "Barrier", role: "Bloquea el paso", draw: () => muro(32), stats: "Vida 600 · Estructura, blindaje 3 · 40 hierro por tramo · 8 s",
      lv: M("Tramo de placas apernadas.", "Doble capa con troneras, contrafuertes y sacos de arena encima: vida 900.", "Segmentos de concreto con paneles reflectantes y emisores en cada junta: devuelve 10 % del daño recibido.") },
    { id: "mina", name: "Collapse", role: "Trampa", draw: mina, stats: "Vida 30 · Explosión 120 en radio 25, una vez · Tierra · 30 hierro, 10 plasma",
      lv: M("Disco enterrado; invisible hasta que lo descubren.", "Camuflada bajo tierra y piedras, placa de presión de seis espigas y luz tenue: invisible también al radar.", "Hexágono de titanio con lanzador de rebote, tres sensores y anillo ámbar: se rearma una vez.") },
    { id: "radar", name: "Torre de radar", role: "Vigilancia", draw: radar, stats: "Vida 250 · Estructura · Visión 300; revela minas · 100 hierro, 60 cobre",
      lv: M("Torre de concreto con un radar plano de barrido electrónico que gira.", null, null) },
  ]},
  { group: "Edificios nuevos", units: [
    { id: "arsenal", name: "Arsenal", role: "Fábrica de tierra", draw: arsenal1, stats: "Vida 900 · Estructura, blindaje 1 · Fabrica Quark, Observer, Boson, Tunnel y Ancilla · 250 hierro, 80 cobre, 40 titanio · 40 s",
      lv: M("Galpón blindado de concreto con dos portones de cortina, explanada de pruebas, sacos de arena y tanque de combustible; fabrica 4 unidades en paralelo.", null, null) },
    { id: "hangar", name: "Hangar", role: "Fábrica de aire", draw: hangar1, stats: "Vida 900 · Estructura, blindaje 1 · Fabrica Photon, Qubit y Teleporter · 250 hierro, 100 silicio, 60 titanio · 45 s",
      lv: M("Plataforma redonda de lanzamiento con anillo ámbar y techo en dos conchas abiertas; fabrica 4 naves en paralelo.", null, null) },
    { id: "laboratorio", name: "Laboratorio", role: "R&D", draw: laboratorio, stats: "Vida 700 · Estructura · 250 hierro, 150 silicio, 40 iridio · 45 s",
      lv: M("Bloque brutalista con dos cúpulas de vidrio ámbar y tanques de muestras violetas; investiga los Mk II.", "Ala nueva con un acelerador toroidal de concreto, su haz violeta girando: habilita los Mk III.", null) },
    { id: "habitat", name: "Hábitat", role: "Tripulación", draw: habitat, stats: "Vida 500 · Estructura · +10 de mando · 150 hierro, 100 alimentos · 30 s",
      lv: M("Tres cilindros habitables alrededor de un núcleo, con franjas de ventanas; uno es invernadero.", null, null) },
  ]},
];
export const BOMBS = [
  { id: "racimo", name: "Racimo", job: "8 explosiones de 30 cinético en radio 45, para grupos ligeros.", cost: "40 hierro, 20 cobre" },
  { id: "perforante", name: "Perforante", job: "220 explosivo en radio 15; ignora blindaje.", cost: "60 hierro, 30 titanio" },
  { id: "pulso", name: "Pulso", job: "Borra escudos y detiene máquinas 4 s en radio 60.", cost: "40 silicio, 15 plasma" },
  { id: "incendiaria", name: "Incendiaria", job: "10 energía por segundo durante 8 s en radio 40.", cost: "40 hierro, 30 combustible" },
  { id: "crater", name: "Cráter", job: "400 explosivo a estructuras; suelo intransitable 20 s.", cost: "80 hierro, 20 iridio" },
];

/* ================= redrawn evolutions: each level is a new machine, not a new light =================
   Mk II: the factory machine gone off-road pro (bigger tyres on portal hubs, winch, skid plates, rock rails,
   snorkel, roof rack, bolt-on armour). Mk III: the combat-grade version (wider stance, more axles, blast hull,
   slat armour, remote weapon station, sensors, smoke launchers). Jets and defence systems follow the same idea. */

const tyre = (x, y, w, h, dur = 0.45) => wheel(x, y, w, h, dur) + `<rect x="${x - w / 2 - .3}" y="${y - h / 2 + .6}" width="${w + .6}" height="${h - 1.2}" rx="${w * .35}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".3"/>`;
const hub = (x, y, side) => `<rect x="${side < 0 ? x - 1.2 : x - .6}" y="${y - 2}" width="1.8" height="4" rx=".5" fill="url(#gx-dark)" stroke="#000" stroke-width=".25"/><circle cx="${x + side * .3}" cy="${y}" r=".7" fill="#6b5634" stroke="#1a1712" stroke-width=".25"/>`;
const lumps = (pts, cols) => pts.map(([x, y, r], i) => `<path d="M${x - r},${y} L${x - r * .4},${y - r * .9} L${x + r * .7},${y - r * .6} L${x + r},${y + r * .3} L${x + r * .2},${y + r * .9} L${x - r * .8},${y + r * .6} Z" fill="${cols[i % cols.length]}" stroke="#000" stroke-opacity=".45" stroke-width=".3"/><path d="M${x - r * .4},${y - r * .9} L${x + r * .7},${y - r * .6} L${x},${y} Z" fill="#fff" opacity=".22"/>`).join("");
const heap = (x0, y0, w, h, cols) => { const p = []; for (let y = y0 + 2; y < y0 + h - 1; y += 3.6) for (let x = x0 + 2; x < x0 + w - 1; x += 3.6) p.push([x + ((y * 7) % 1.4), y + ((x * 3) % 1.2), 1.9 + ((x * y) % 1.1)]); return lumps(p, cols); };
const lightbar = (x, y, w, n) => `<rect x="${x}" y="${y}" width="${w}" height="1.5" rx=".5" fill="#1a1712"/>` + Array.from({ length: n }, (_, i) => `<circle cx="${x + (i + .5) * w / n}" cy="${y + .75}" r=".5" fill="#fffbe8"/>`).join("");
const smoke = (x, y, k) => Array.from({ length: 3 }, (_, i) => `<circle cx="${x + k * i * 1}" cy="${y + i * .9}" r=".55" fill="#1a1712" stroke="#6b5634" stroke-width=".25"/>`).join("");
const puff = (x, y, dur = 1.4) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#8a8578" opacity=".35" filter="url(#gx-blur)"><animate attributeName="r" values="1;3.6;1" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".45;0;.45" dur="${dur}s" repeatCount="indefinite"/></circle>`;
const slats = (x, y, w, h) => { let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#2b2418" stroke-width=".45"/>`; for (let i = 1; i < h / 1.1; i++) s += `<line x1="${x}" y1="${y + i * 1.1}" x2="${x + w}" y2="${y + i * 1.1}" stroke="#4a3f2a" stroke-width=".3"/>`; return s; };
const missile = (x, y, len = 6, rotDeg = 0) => `<g transform="translate(${x} ${y}) rotate(${rotDeg})"><rect x="-.45" y="${-len / 2}" width=".9" height="${len}" rx=".4" fill="#e6e1d6" stroke="#4a4234" stroke-width=".15"/><path d="M-.45,${-len / 2} L0,${-len / 2 - 1} L.45,${-len / 2} Z" fill="#c9864f"/><path d="M-.45,${len / 2 - 1.2} L-1.2,${len / 2} L.45,${len / 2 - .4} M.45,${len / 2 - 1.2} L1.2,${len / 2} L-.45,${len / 2 - .4}" fill="#6b6a44" stroke="#4a4234" stroke-width=".15"/></g>`;

// ---- Tolva Mk II: off-road pro hauler (portal axles, winch, rock rails, snorkel, roof rack, recovery boards)
function mula2() {
  let s = shadow("M-15,-32 h30 v62 h-30z", 3, 5, 0.45);
  for (const x of [-11, 11]) s += puff(x, 25, 1);
  s += `<rect x="-6.4" y="-24" width="2.2" height="48" fill="#1a1712"/><rect x="4.2" y="-24" width="2.2" height="48" fill="#1a1712"/>`;
  for (const [x, y] of [[-11.8, -16], [11.8, -16], [-11.8, 6], [11.8, 6], [-11.8, 16.4], [11.8, 16.4]]) s += tyre(x, y, 5.8, 10.2) + hub(x + (x < 0 ? -3.2 : 3.2), y, x < 0 ? -1 : 1);
  // rock rails between the axles
  for (const k of [-1, 1]) s += `<rect x="${k > 0 ? 8.6 : -10}" y="-9.6" width="1.4" height="9.6" rx=".7" fill="#2b2418" stroke="#8a7a58" stroke-width=".3"/>`;
  // flared olive fenders
  for (const [k, y, h] of [[-1, -16, 12], [1, -16, 12], [-1, 11.2, 22], [1, 11.2, 22]]) { const x0 = k < 0 ? -15.4 : 9.4; s += `<path d="M${x0},${y - h / 2 + 1.2} L${x0 + 1.2},${y - h / 2} L${x0 + 4.8},${y - h / 2} L${x0 + 6},${y - h / 2 + 1.2} L${x0 + 6},${y - h / 2 + 2.6} L${x0},${y - h / 2 + 2.6} Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>`; }
  // winch bumper, skid plate, red shackles, hook and cable
  s += `<path d="M-7.4,-30 L7.4,-30 L6,-27 L-6,-27 Z" fill="url(#gx-dark)" stroke="#000" stroke-width=".3"/>${bolts([[-5, -28.6], [0, -28.6], [5, -28.6]])}`;
  s += `<rect x="-10.4" y="-32.6" width="20.8" height="3" rx=".8" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/><rect x="-3.2" y="-32.2" width="6.4" height="2.2" rx=".5" fill="#1a1712"/><path d="M-2.4,-31.1 H2.4" stroke="#8a919c" stroke-width=".9" stroke-dasharray=".3 .25"/>`;
  s += `<path d="M0,-32.6 V-34.6" stroke="#8a919c" stroke-width=".35"/><path d="M-.6,-34.6 Q0,-35.8 .6,-34.6" fill="none" stroke="#c9864f" stroke-width=".45"/>`;
  for (const x of [-8.6, 8.6]) s += `<circle cx="${x}" cy="-33.2" r=".8" fill="none" stroke="#d8392b" stroke-width=".55"/>`;
  // cab: bigger, mesh guards over the visors, snorkel up the right pillar
  const cab = "M-7.6,-27 L7.6,-27 L9.2,-25.2 L9.2,-12 L-9.2,-12 L-9.2,-25.2 Z";
  s += `<path d="${cab}" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".45"/><path d="M-9.2,-25.2 L-7.6,-27 L7.6,-27 L9.2,-25.2 Z" fill="#fff" opacity=".2"/>`;
  for (const x of [-7, 1.2]) s += `<rect x="${x}" y="-26" width="5.8" height="1.8" rx=".3" fill="url(#gx-visor)" stroke="#21140a" stroke-width=".3"/><path d="M${x},-25.4 h5.8 M${x},-24.8 h5.8 M${x + 1.5},-26 v1.8 M${x + 2.9},-26 v1.8 M${x + 4.3},-26 v1.8" stroke="#1a1712" stroke-width=".18"/>`;
  s += `<path d="M9.4,-12.6 L10.4,-16 L10.4,-25 L9.2,-26.6" fill="none" stroke="#1a1712" stroke-width="1.5" stroke-linecap="round"/><rect x="8.2" y="-28" width="2.6" height="1.6" rx=".4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/>`;
  // roof rack: light bar, spare tyre, jerrycans, orange recovery boards
  s += `<rect x="-7.8" y="-24" width="15.6" height="11" rx=".6" fill="none" stroke="#2b2418" stroke-width=".8"/><path d="M-7.8,-20.4 H7.8 M-7.8,-16.8 H7.8" stroke="#2b2418" stroke-width=".4"/>` + lightbar(-7.2, -25.6, 14.4, 7);
  s += `<circle cx="-3.6" cy="-18.6" r="3.1" fill="#1a1712" stroke="#4a4234" stroke-width="1.3"/><circle cx="-3.6" cy="-18.6" r=".9" fill="#6b5634"/>` + jerry(1, -22.6) + jerry(3.4, -22.6);
  s += `<rect x="1" y="-18.6" width="6.2" height="1.4" rx=".4" fill="#e8731f"/><rect x="1" y="-16.4" width="6.2" height="1.4" rx=".4" fill="#e8731f"/><path d="M1.6,-18 h5 M1.6,-15.8 h5" stroke="#9a4410" stroke-width=".2" stroke-dasharray=".4 .4"/>`;
  s += `<rect x="-9.2" y="-12.6" width="18.4" height="1.6" fill="url(#gx-haz)"/>`;
  // the tub: taller sideboards, a heaped load under a net
  s += `<path d="M-9.6,-10.8 L9.6,-10.8 L10,21 L-10,21 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".45"/><rect x="-7.8" y="-9.2" width="15.6" height="28.6" rx=".6" fill="#1a1712"/>`;
  for (let y = -9; y < 20; y += 3.2) s += `<rect x="-10" y="${y}" width="1.8" height="2.2" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".2"/><rect x="8.2" y="${y}" width="1.8" height="2.2" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".2"/>`;
  s += heap(-7.8, -9.2, 15.6, 28.6, ["#b59a68", "#c9864f", "#8a7a68"]);
  s += `<g stroke="#3f4128" stroke-width=".4" opacity=".9">${Array.from({ length: 7 }, (_, i) => `<line x1="-7.8" y1="${-9 + i * 4.6}" x2="7.8" y2="${-9 + i * 4.6 + 3}"/><line x1="7.8" y1="${-9 + i * 4.6}" x2="-7.8" y2="${-9 + i * 4.6 + 3}"/>`).join("")}</g>`;
  // rear: swing-out spare, tailgate, hitch, twin stacks
  s += `<rect x="-9.6" y="21" width="19.2" height="3.4" rx=".5" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><circle cx="-4.6" cy="26.4" r="3.1" fill="#1a1712" stroke="#4a4234" stroke-width="1.3"/><circle cx="-4.6" cy="26.4" r=".9" fill="#6b5634"/>`;
  s += `<rect x="2" y="24.4" width="2" height="1.8" fill="#1a1712"/><path d="M3,26.2 V28" stroke="#2b2418" stroke-width="1"/>`;
  for (const x of [-8.4, 8.4]) s += `<circle cx="${x}" cy="-11.6" r="1" fill="#1a1712" stroke="#6b5634" stroke-width=".35"/>` + puff(x, -11.6, 1.2);
  s += bolts([[-9, -26], [9, -26], [-9.2, -13], [9.2, -13], [-9.6, 0], [9.6, 0], [-9.8, 14], [9.8, 14]]) + scuffs("M-6,-14 l1.6,-1 M5,-22 l1,1.4 M-8,8 l.6,2") + stencil(-7.2, 8, "TOLVA II", 1.5, -90) + blink(-9, 22.6, 1.2, "gx-red", 1) + blink(9, 22.6, 1.2, "gx-red", 1) + redPulse(7.4, 23.2, 1.2) + badge(0, -14.6, 2, .9);
  return `<g transform="scale(1.6)">${s}</g>`;
}

// ---- Tolva Mk III: armoured 8x8 mine-protected hauler (blast hull, slat cage, weapon station, smoke)
function mula3() {
  let s = shadow("M-17,-40 h34 v80 h-34z", 3.4, 5.4, 0.5);
  for (const x of [-13, 13]) s += puff(x, 34, .9);
  // backbone chassis and independent swing arms to eight big tyres, each with its inflation line
  s += `<rect x="-2.2" y="-34" width="4.4" height="68" rx="1.4" fill="#1a1712"/>`;
  for (const y of [-27, -16.6, 13.4, 24]) for (const k of [-1, 1]) {
    s += `<path d="M${k * 2},${y - 2.6} L${k * 9.4},${y - 1} M${k * 2},${y + 2.6} L${k * 9.4},${y + 1}" stroke="#2b2418" stroke-width="1.1"/>`;
    s += tyre(k * 13.2, y, 6.6, 11.4, .4) + hub(k * 16.6, y, k) + `<path d="M${k * 16.6},${y} Q${k * 15},${y - 5} ${k * 11},${y - 6}" fill="none" stroke="#8a7a58" stroke-width=".22"/>`;
  }
  // the cab: a blast wedge, thick slit glass, slat cage around it
  const cab = "M-5.6,-41 L5.6,-41 L10.4,-35 L11,-15 L-11,-15 L-10.4,-35 Z";
  s += slats(-12.8, -37, 1.6, 21) + slats(11.2, -37, 1.6, 21) + slats(-9, -43, 18, 1.6);
  s += `<path d="${cab}" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/><path d="M0,-41 L0,-15" stroke="#6b5634" stroke-width=".5"/><path d="M-10.4,-35 L-5.6,-41 L0,-41 L0,-15 L-11,-15 Z" fill="#fff" opacity=".14"/>`;
  s += `<path d="M-7.6,-38.6 L-1.4,-39.6 L-1.4,-37.8 L-8,-36.8 Z M7.6,-38.6 L1.4,-39.6 L1.4,-37.8 L8,-36.8 Z" fill="url(#gx-visor)" stroke="#21140a" stroke-width=".3"/>`;
  s += smoke(-10, -39.6, 1) + smoke(10, -39.6, -1);
  s += `<rect x="-9" y="-33" width="5" height="1.2" fill="#1a1712"/>` + lightbar(-8, -35, 16, 8);
  // remote weapon station on the roof, sweeping, with its sensor box
  s += rot(0, -26, `<circle cx="0" cy="-26" r="4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".4"/><rect x="-.55" y="-38" width="1.1" height="11" fill="#1a1712"/><rect x="-1.1" y="-31" width="2.2" height="3" fill="url(#gx-dark)"/>
    <rect x="1.6" y="-28.4" width="2.8" height="2.4" rx=".3" fill="url(#gx-dark)"/><circle cx="3" cy="-27.2" r=".7" fill="url(#gx-visor)"/>${flash(0, -38.8, 1.4, .3)}`, -35, 35, 6);
  for (const x of [-9.4, 9.4]) s += `<line x1="${x}" y1="-16" x2="${x * 1.25}" y2="-6" stroke="#2b2418" stroke-width=".25"/>`;
  s += `<line x1="-6" y1="-17" x2="-6" y2="-20" stroke="#2b2418" stroke-width=".5"/>` + spin(-6, -20.4, `<circle cx="-6" cy="-20.4" r="1.2" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".25"/><rect x="-6.4" y="-21.8" width=".8" height="1" fill="#1a1712"/>`, 2.4);
  s += `<rect x="-11" y="-15.6" width="22" height="1.6" fill="url(#gx-haz)"/>`;
  // exhaust stack behind the cab
  s += `<rect x="8.6" y="-14" width="2" height="3" rx=".5" fill="#1a1712"/>` + puff(9.6, -13, 1);
  // the armoured hopper: angled walls, tipper rams, a mountain of ore
  s += `<path d="M-11.2,-12 L11.2,-12 L11.6,32 L-11.6,32 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/>`;
  s += `<path d="M-11.2,-12 L-8.4,-9.6 L-8.4,29.4 L-11.6,32 Z M11.2,-12 L8.4,-9.6 L8.4,29.4 L11.6,32 Z" fill="#000" opacity=".22"/>`;
  s += `<rect x="-8.4" y="-9.6" width="16.8" height="39" rx=".6" fill="#1a1712"/>` + heap(-8.4, -9.6, 16.8, 39, ["#b59a68", "#c9864f", "#8a7a68", "#d9d4cc"]);
  for (const x of [-10, 10]) s += `<rect x="${x - .9}" y="-12.6" width="1.8" height="6" rx=".6" fill="url(#gx-amber)" stroke="#5a2e00" stroke-width=".25"/>`;
  // side stowage, a ladder, rear tailgate and pintle
  s += armour([[-13.2, -9, 1.8, 6], [11.4, -9, 1.8, 6], [-13.2, 2, 1.8, 7], [11.4, 2, 1.8, 7]]);
  s += `<path d="M-12.8,28 V34 M-11.6,28 V34" stroke="#2b2418" stroke-width=".3"/>${[29, 30.5, 32, 33.5].map((y) => `<line x1="-12.8" y1="${y}" x2="-11.6" y2="${y}" stroke="#2b2418" stroke-width=".25"/>`).join("")}`;
  s += `<rect x="-11.6" y="32" width="23.2" height="3.6" rx=".5" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35"/><rect x="-11.6" y="35.2" width="23.2" height="1.2" fill="url(#gx-haz)"/><circle cx="0" cy="37.6" r="1" fill="none" stroke="#2b2418" stroke-width=".7"/>`;
  s += bolts([[-10.6, -34], [10.6, -34], [-10.8, -17], [10.8, -17], [-11.2, -4], [11.2, -4], [-11.4, 14], [11.4, 14], [-11.5, 28], [11.5, 28]]);
  s += scuffs("M-7,-30 l2,1 M6,-20 l1.4,1.4 M-9,6 l.6,2 M9,20 l-.8,1.6") + stencil(0, -16.6, "TOLVA III", 1.5) + stencil(-6.4, 22, "8X8", 2, -90);
  s += blink(-10.4, 34, 1.3, "gx-red", 1) + blink(10.4, 34, 1.3, "gx-red", 1) + redPulse(8.6, 33.6, 1.3) + badge(0, -21, 3, .9);
  return `<g transform="scale(1.6)">${s}</g>`;
}

// ---- Avispa: insect-winged, beyond today's jets. Mk I and II are ornithopters (wings that beat, a segmented
// armoured body); Mk III leaves wings behind: a seamless monolith carried by a ring drive, its blades floating.

// one beating wing, hinged at (0,0), reaching out to the side k (-1 left, 1 right)
const owing = (k, len, wid, sweep, dur, begin = 0) => {
  const d = `M0,0 L${k * len * .35},${-wid * .55} L${k * len},${sweep - wid * .2} L${k * (len + 1)},${sweep + wid * .25} L${k * len * .4},${wid * .6} Z`;
  let ribs = ""; for (const t of [.3, .55, .8]) ribs += `<path d="M0,0 L${k * len * t},${sweep * t - wid * .25 + wid * .4 * t}" stroke="#4a3f2a" stroke-width=".22" opacity=".8"/>`;
  return `<g><path d="${d}" fill="url(#gx-wing)" stroke="#6b5634" stroke-width=".3"/>${ribs}<path d="M0,0 L${k * len},${sweep - wid * .2}" stroke="#e8dcc0" stroke-width=".35" opacity=".9"/>
    <animateTransform attributeName="transform" type="scale" values="1 1;.55 1;1 1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></g>`;
};
const wingPair = (y, len, wid, sweep, dur, begin) => [-1, 1].map((k) => `<g transform="translate(${k * 1.6} ${y})">${owing(k, len, wid, sweep, dur, begin)}</g>`).join("") +
  [-1, 1].map((k) => `<ellipse cx="${k * (len * .55)}" cy="${y + sweep * .5}" rx="${len * .5}" ry="${wid * .9}" fill="#e8dcc0" opacity=".08"/>`).join("");
const segs = (y0, n, w0, step) => { let s = ""; for (let i = 0; i < n; i++) { const w = w0 - i * (w0 / (n + 1.4)), y = y0 + i * step; s += `<path d="M${-w},${y} Q0,${y - 1.4} ${w},${y} L${w * .9},${y + step} Q0,${y + step - 1.2} ${-w * .9},${y + step} Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".35"/><path d="M${-w * .9},${y + step - .3} Q0,${y + step - 1.5} ${w * .9},${y + step - .3}" fill="none" stroke="#1a1712" stroke-width=".5" opacity=".6"/>`; } return s; };

function avispa1() {
  let s = shadow("M-14,-6 h28 v10 h-28z M-3,-14 h6 v30 h-6z", 5, 7, 0.3);
  // ion exhausts under the abdomen
  for (const x of [-1.6, 1.6]) s += `<ellipse cx="${x}" cy="17.4" rx="1.1" ry="2.6" fill="url(#gx-ion)"><animate attributeName="ry" values="2;3.2;2" dur=".2s" repeatCount="indefinite"/></ellipse>`;
  // two pairs of wings, beating out of phase
  s += wingPair(-4.6, 15, 3.4, 3, .16, 0) + wingPair(-1, 12, 3, 6, .16, .08);
  // thorax, armoured, with the wing roots
  s += `<path d="M-3.4,-8 Q0,-10 3.4,-8 L3.8,1 Q0,3 -3.8,1 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/><path d="M-3.4,-8 Q0,-10 3.4,-8 L0,-3 Z" fill="#fff" opacity=".18"/>`;
  s += `<circle cx="-1.8" cy="-4.6" r=".8" fill="url(#gx-dark)"/><circle cx="1.8" cy="-4.6" r=".8" fill="url(#gx-dark)"/><circle cx="-1.8" cy="-1" r=".7" fill="url(#gx-dark)"/><circle cx="1.8" cy="-1" r=".7" fill="url(#gx-dark)"/>`;
  // segmented abdomen
  s += segs(1.4, 4, 3, 3.6);
  // head: a long glass cockpit and two laser mandibles
  s += `<path d="M-2.2,-8.4 Q-2.6,-14 0,-17 Q2.6,-14 2.2,-8.4 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".35"/><path d="M-1.4,-9 Q-1.6,-13.4 0,-15.6 Q1.6,-13.4 1.4,-9 Z" fill="url(#gx-visor)"/>`;
  for (const k of [-1, 1]) s += `<path d="M${k * 1.8},-12 Q${k * 3.6},-15 ${k * 2.2},-18.4" fill="none" stroke="#2b2418" stroke-width=".8" stroke-linecap="round"/>` + glow(k * 2.2, -18.6, .9, "gx-cyan", .5);
  s += stencil(0, 6.4, "A5", 1.1) + blink(0, 15, .7, "gx-red", 1);
  return g(s);
}

function avispa2() {
  let s = shadow("M-18,-8 h36 v14 h-36z M-4.4,-18 h8.8 v38 h-8.8z", 5, 7, 0.3);
  // twin ion thruster rings at the tail
  for (const x of [-3, 3]) s += `<ellipse cx="${x}" cy="23" rx="1.6" ry="3.6" fill="url(#gx-ion)"><animate attributeName="ry" values="2.8;4.4;2.8" dur=".18s" repeatCount="indefinite"/></ellipse><circle cx="${x}" cy="19.4" r="1.9" fill="url(#gx-dark)" stroke="#59d8ff" stroke-width=".4"/><circle cx="${x}" cy="19.4" r="1" fill="url(#gx-ion)"/>`;
  // four long armoured wings with pods at the tips
  s += wingPair(-6, 19, 4.2, 3, .14, 0) + wingPair(-1.4, 16, 3.8, 7.4, .14, .07);
  for (const k of [-1, 1]) s += `<g transform="translate(${k * 1.6} -6)"><g><rect x="${k * 19.4 - 1}" y="1.6" width="2" height="4" rx=".9" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/>${glow(k * 19.4, 1.6, .7, "gx-cyan", .6)}<animateTransform attributeName="transform" type="scale" values="1 1;.55 1;1 1" dur=".14s" repeatCount="indefinite"/></g></g>`;
  // heavy thorax: armour plates, a dorsal twin plasma turret
  s += `<path d="M-4.6,-10.6 Q0,-13 4.6,-10.6 L5.2,2 Q0,4.4 -5.2,2 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".45"/><path d="M-4.6,-10.6 Q0,-13 4.6,-10.6 L0,-4 Z" fill="#fff" opacity=".18"/>`;
  s += armour([[-5.6, -8, 1.4, 7], [4.2, -8, 1.4, 7]]);
  s += rot(0, -3.6, `<circle cx="0" cy="-3.6" r="2.4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35"/><rect x="-1.1" y="-10" width=".7" height="5.4" fill="#1a1712"/><rect x=".4" y="-10" width=".7" height="5.4" fill="#1a1712"/>${glow(-.75, -10.2, .6, "gx-cyan", .4)}${glow(.75, -10.2, .6, "gx-cyan", .5)}`, -25, 25, 3);
  // abdomen: bulkier armoured segments with missile racks on the flanks
  s += segs(2, 5, 4.2, 3.4);
  for (const k of [-1, 1]) for (const y of [4, 7.4, 10.8]) s += missile(k * 5.2, y, 3, 0);
  // head with a long glass canopy and mandible lasers
  s += `<path d="M-3,-11 Q-3.4,-17.6 0,-21.4 Q3.4,-17.6 3,-11 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/><path d="M-1.8,-11.6 Q-2,-16.8 0,-19.6 Q2,-16.8 1.8,-11.6 Z" fill="url(#gx-visor)"/>`;
  for (const k of [-1, 1]) s += `<path d="M${k * 2.4},-15 Q${k * 4.8},-19 ${k * 2.8},-23.4" fill="none" stroke="#2b2418" stroke-width="1" stroke-linecap="round"/>` + glow(k * 2.8, -23.6, 1, "gx-cyan", .45);
  s += stencil(0, 14, "A5-II", .9) + bolts([[-4, -8.6], [4, -8.6], [-4.4, .8], [4.4, .8]]) + blink(-1, 19, .6, "gx-red", 1) + badge(0, -1.4, 2, .55);
  return g(s);
}

function avispa3() {
  let s = shadow("M-3.6,-28 h7.2 v52 h-7.2z", 7, 9, 0.28);
  // the ring drive: a halo round the hull, its segments turning, glowing
  s += `<ellipse cx="0" cy="4" rx="13" ry="13" fill="url(#gx-ion)" opacity=".18"/>`;
  s += spin(0, 4, `<circle cx="0" cy="4" r="11.4" fill="none" stroke="url(#gx-obsid)" stroke-width="2.4"/><circle cx="0" cy="4" r="11.4" fill="none" stroke="#bff3ff" stroke-width=".5" stroke-dasharray="4 2.4" opacity=".9"/>`, 6);
  s += `<circle cx="0" cy="4" r="12.8" fill="none" stroke="#59d8ff" stroke-width=".25" opacity=".6"><animate attributeName="r" values="11.8;14;11.8" dur="2s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0;.7" dur="2s" repeatCount="indefinite"/></circle>`;
  for (const a of [45, 135, 225, 315]) s += `<line x1="0" y1="4" x2="${(Math.cos(a * Math.PI / 180) * 10.4).toFixed(2)}" y2="${(4 + Math.sin(a * Math.PI / 180) * 10.4).toFixed(2)}" stroke="#2b2824" stroke-width=".5" opacity=".7"/>`;
  // four floating blades, held off the hull by fields (no struts)
  for (const [k, y, len] of [[-1, -6, 15], [1, -6, 15], [-1, 12, 10], [1, 12, 10]]) {
    const d = `M${k * 4.6},${y} L${k * (4.6 + len)},${y + 4} L${k * (4.6 + len)},${y + 5} L${k * 4.6},${y + 2.2} Z`;
    s += `<g><path d="${d}" fill="url(#gx-ivory)" stroke="#3a352c" stroke-width=".3"/><path d="M${k * 5},${y + 1} L${k * (4.4 + len)},${y + 4.4}" stroke="#d9b45a" stroke-width=".2"/>${glow(k * (4.6 + len), y + 4.5, .7, "gx-cyan", 1)}
      <animateTransform attributeName="transform" type="translate" values="0 0;${k * .5} -.4;0 0" dur="3s" repeatCount="indefinite"/></g>`;
  }
  // the hull: one seamless monolith, ivory over obsidian, a single thin seam of light
  const hullD = "M0,-28 C2.6,-22 3.8,-10 3.8,4 C3.8,14 3,20 1.6,24 L-1.6,24 C-3,20 -3.8,14 -3.8,4 C-3.8,-10 -2.6,-22 0,-28 Z";
  s += `<path d="${hullD}" fill="url(#gx-obsid)" stroke="#0c0b09" stroke-width=".3"/>`;
  s += `<path d="M0,-27 C1.6,-22 2.6,-10 2.6,4 C2.6,13 2,19 1,23 L-1,23 C-2,19 -2.6,13 -2.6,4 C-2.6,-10 -1.6,-22 0,-27 Z" fill="url(#gx-ivory)"/>`;
  s += `<path d="M0,-25 V21" stroke="#59d8ff" stroke-width=".25" opacity=".9"><animate attributeName="opacity" values=".3;1;.3" dur="2.4s" repeatCount="indefinite"/></path>`;
  s += `<path d="M-2.4,-6 Q0,-7.4 2.4,-6 M-2.6,8 Q0,6.6 2.6,8" fill="none" stroke="#d9b45a" stroke-width=".22"/>`;
  s += `<path d="M-.9,-21 Q0,-23.6 .9,-21 L.7,-15 L-.7,-15 Z" fill="#0c0b09"/><path d="M-.5,-20.4 Q0,-22 .5,-20.4 L.4,-16 L-.4,-16 Z" fill="url(#gx-cyan)" opacity=".7"/>`;
  // twin energy lances reaching ahead, charging
  for (const k of [-1, 1]) s += `<rect x="${k * 2.8 - .3}" y="-34" width=".6" height="14" fill="#1a1814"/><rect x="${k * 2.8 - .25}" y="-34" width=".5" height="14" fill="#59d8ff" opacity=".7"><animate attributeName="height" values="0;14;14;0" keyTimes="0;.6;.9;1" dur="1.4s" repeatCount="indefinite"/></rect>` + glow(k * 2.8, -34.4, 1.2, "gx-cyan", .35);
  // plasma bloom behind
  s += `<ellipse cx="0" cy="27" rx="2.4" ry="4" fill="url(#gx-ion)"><animate attributeName="ry" values="3;5;3" dur=".5s" repeatCount="indefinite"/></ellipse>`;
  s += shield(17, 31, 0, -1) + badge(0, 12, 3, .5);
  return g(s);
}

// ---- Batería Mk II: a mobile long-range system (quad-canister launcher, phased-array radar, power, cables)
function bateria2() {
  let s = `<rect x="-26" y="-20" width="52" height="40" rx="3" fill="#3a2f22" opacity=".55"/>` + shadow("M-9,-18 h18 v34 h-18z", 2.6, 3.4, 0.5);
  s += `<path d="M-16,8 C-12,12 -8,12 -5,10 M17,10 C12,14 8,14 5,12" fill="none" stroke="#1a1712" stroke-width=".5" stroke-dasharray="1 .6"/>`;
  // launcher trailer with outrigger jacks
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s += `<line x1="${x * 5}" y1="${y * 6 + 2}" x2="${x * 10}" y2="${y * 12 + 2}" stroke="#2b2418" stroke-width="1"/><rect x="${x * 10 - 1.6}" y="${y * 12 + .4}" width="3.2" height="3.2" rx=".5" fill="url(#gx-dark)"/>`;
  for (const [x, y] of [[-7.4, 10], [7.4, 10], [-7.4, 14.4], [7.4, 14.4]]) s += tyre(x, y, 2.8, 4.2);
  s += `<rect x="-6.4" y="-8" width="12.8" height="24" rx="1" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".4"/><path d="M-6.4,16 L0,20 L6.4,16" fill="none" stroke="#2b2418" stroke-width="1"/>`;
  // four big canisters, raised, slowly training
  s += rot(0, 4, `<rect x="-6" y="-19" width="12" height="25" rx=".8" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".45"/><path d="M0,-19 V6 M-6,-6.5 H6" stroke="#6b5634" stroke-width=".4"/>
    ${[[-3, -16], [3, -16]].map(([x, y]) => `<rect x="${x - 2.6}" y="${y - 2.6}" width="5.2" height="2.4" rx=".4" fill="#1a1712" stroke="#c9864f" stroke-width=".35"/>`).join("")}
    ${bolts([[-5.4, -18.4], [5.4, -18.4], [-5.4, 5.4], [5.4, 5.4]])}${stencil(-3, -10, "P4", 1.6)}`, -20, 20, 9);
  // phased-array radar on its own trailer
  s += `<g transform="translate(-17 4)">${tyre(-3.6, 5, 2.4, 3.6)}${tyre(3.6, 5, 2.4, 3.6)}<rect x="-4.4" y="-3" width="8.8" height="9" rx=".8" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35"/>` +
    rot(0, 0, `<rect x="-5" y="-6.6" width="10" height="3.6" rx=".4" fill="#20262c" stroke="#59d8ff" stroke-opacity=".5" stroke-width=".3"/>${Array.from({ length: 10 }, (_, i) => `<rect x="${-4.6 + (i % 5) * 1.9}" y="${-6.2 + Math.floor(i / 5) * 1.6}" width="1.5" height="1.2" fill="#2d5866"><animate attributeName="fill" values="#2d5866;#59d8ff;#2d5866" dur="1.6s" begin="${i * .12}s" repeatCount="indefinite"/></rect>`).join("")}
    <path d="M-5,-6.6 L-14,-26 L14,-26 L5,-6.6 Z" fill="url(#gx-scan)" opacity=".2"/>`, -40, 40, 5) + `</g>`;
  // generator
  s += `<g transform="translate(17 8)"><rect x="-4.4" y="-4" width="8.8" height="9" rx=".8" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".35"/>${vents(-3.6, -3, 5, 5, 1.4)}<circle cx="2.8" cy="-2.4" r=".8" fill="#1a1712"/>${puff(2.8, -2.4, 1.3)}</g>`;
  s += sandbags(-12, -20, 8) + redPulse(5.6, 15.4, 1) + badge(0, 12.4, 2, 1);
  return g(s);
}

// ---- Batería Mk III: a heavy 10x10 armoured air-defence carrier, deployed on its jacks: vertical launch block,
// four-face rotating radar, two interceptor pods on swing arms, a close-in gun at the back
function bateria3() {
  let s = shadow("M-17,-44 h34 v88 h-34z", 3.6, 5.6, 0.5);
  // stabiliser jacks out to the sides, dug in
  for (const y of [-20, 26]) for (const k of [-1, 1]) s += `<path d="M${k * 9},${y} L${k * 21},${y + 3}" stroke="#2b2418" stroke-width="1.6"/><path d="M${k * 9},${y} L${k * 21},${y + 3}" stroke="#8a7a58" stroke-width=".5"/><rect x="${k * 21 - 2.4}" y="${y + .6}" width="4.8" height="4.8" rx=".6" fill="url(#gx-dark)" stroke="#000" stroke-width=".3"/><rect x="${k * 21 - 1.2}" y="${y + 1.8}" width="2.4" height="2.4" fill="url(#gx-haz)"/>`;
  // backbone and five axles of big tyres
  s += `<rect x="-2.4" y="-38" width="4.8" height="78" rx="1.4" fill="#1a1712"/>`;
  for (const y of [-31, -21, 8, 18, 28]) for (const k of [-1, 1]) s += `<path d="M${k * 2},${y} L${k * 9.6},${y}" stroke="#2b2418" stroke-width="1.4"/>` + tyre(k * 13, y, 6.2, 9.6, .4) + hub(k * 16.3, y, k);
  // armoured cab with slat cage and smoke launchers
  const cab = "M-6,-45 L6,-45 L10.6,-39 L11,-25 L-11,-25 L-10.6,-39 Z";
  s += slats(-12.6, -41, 1.6, 15) + slats(11, -41, 1.6, 15);
  s += `<path d="${cab}" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/><path d="M-10.6,-39 L-6,-45 L0,-45 L0,-25 L-11,-25 Z" fill="#fff" opacity=".14"/><path d="M0,-45 V-25" stroke="#6b5634" stroke-width=".5"/>`;
  s += `<path d="M-7.6,-42.6 L-1.4,-43.6 L-1.4,-41.8 L-8,-40.8 Z M7.6,-42.6 L1.4,-43.6 L1.4,-41.8 L8,-40.8 Z" fill="url(#gx-visor)" stroke="#21140a" stroke-width=".3"/>` + smoke(-10, -43.6, 1) + smoke(10, -43.6, -1) + lightbar(-8, -39.4, 16, 8);
  s += `<rect x="-11" y="-25.6" width="22" height="1.6" fill="url(#gx-haz)"/>`;
  // rotating four-face radar on its mast
  s += `<rect x="-5" y="-23" width="10" height="9" rx="1" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".4"/>` + spin(0, -18.5, `<rect x="-4.6" y="-23.1" width="9.2" height="9.2" rx=".6" fill="#20262c" stroke="#59d8ff" stroke-opacity=".6" stroke-width=".35"/>
    ${[[-4.6, -23.1, 9.2, 1.4], [-4.6, -15.3, 9.2, 1.4], [-4.6, -23.1, 1.4, 9.2], [3.2, -23.1, 1.4, 9.2]].map(([x, y, w, hh], i) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#2d5866"><animate attributeName="fill" values="#2d5866;#59d8ff;#2d5866" dur="1.2s" begin="${i * .3}s" repeatCount="indefinite"/></rect>`).join("")}
    <circle cx="0" cy="-18.5" r="1.8" fill="url(#gx-dark)"/><path d="M-1.4,-23 L-12,-52 L12,-52 L1.4,-23 Z" fill="url(#gx-scan)" opacity=".22"/>`, 3) + glow(0, -18.5, 1, "gx-cyan", .8);
  // the armoured launch module: 3 x 4 vertical cells, two open and firing in turn
  s += `<path d="M-10.6,-12 L10.6,-12 L11.4,30 L-11.4,30 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/><path d="M-10.6,-12 L-8.6,-10 L-8.6,28 L-11.4,30 Z M10.6,-12 L8.6,-10 L8.6,28 L11.4,30 Z" fill="#000" opacity=".2"/>`;
  for (let i = 0; i < 12; i++) { const x = -7.6 + (i % 3) * 5.2, y = -9 + Math.floor(i / 3) * 5.4; s += `<rect x="${x}" y="${y}" width="4.4" height="4.6" rx=".4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><path d="M${x + .5},${y + 2.3} h3.4" stroke="#1e1f12" stroke-width=".22"/>${bolts([[x + .6, y + .6], [x + 3.8, y + .6]])}`; }
  for (const [x, y, b] of [[-5.4, -6.7, 0], [5, 9.5, 1.2]]) s += `<rect x="${x - 2.2}" y="${y - 2.3}" width="4.4" height="4.6" fill="#0d0f13"/><circle cx="${x}" cy="${y}" r="1.2" fill="#e6e1d6"/><circle cx="${x}" cy="${y}" r="3" fill="url(#gx-fire)"><animate attributeName="r" values="0;4;0" dur="2.4s" begin="${b}s" repeatCount="indefinite"/></circle><circle cx="${x}" cy="${y}" r="5" fill="#c7ccd6" opacity="0" filter="url(#gx-blur2)"><animate attributeName="opacity" values="0;.55;0" dur="2.4s" begin="${b}s" repeatCount="indefinite"/></circle>`;
  s += stencil(0, 25.8, "VLS-12", 1.6);
  // two interceptor pods on swing arms, one each side
  for (const k of [-1, 1]) s += `<path d="M${k * 11},2 L${k * 15},2" stroke="#2b2418" stroke-width="1.4"/>` + rot(k * 18.6, 2, `<g transform="translate(${k * 18.6} 2)"><rect x="-3.6" y="-6.4" width="7.2" height="12.8" rx=".6" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/>${tubes(-2.2, -5, 3, 5, .6, 2.2, true)}</g>`, -12, 12, 6 + k);
  // rear deck: close-in gun dome, power pack, stacks
  s += `<rect x="-11.4" y="30" width="22.8" height="10" rx=".8" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".4"/>${vents(-10, 31.6, 7, 5, 1.5)}`;
  s += rot(5, 35, `<rect x="4.2" y="25.6" width="1.6" height="7" fill="#1a1712"/>${flash(5, 25, 1.1, .2)}<circle cx="5" cy="35" r="3.4" fill="#e6e1d6" stroke="#6b6a44" stroke-width=".4"/><circle cx="4" cy="34" r="1" fill="#fff" opacity=".5"/>`, -70, 70, 3);
  for (const x of [-9.6, -6.6]) s += `<circle cx="${x}" cy="38.6" r=".8" fill="#1a1712"/>` + puff(x, 38.6, 1.1);
  s += `<rect x="-11.4" y="40" width="22.8" height="1.3" fill="url(#gx-haz)"/>`;
  s += bolts([[-10.4, -38], [10.4, -38], [-10.8, -27], [10.8, -27], [-11, 0], [11, 0], [-11.2, 20], [11.2, 20]]) + scuffs("M-7,-34 l2,1 M6,-30 l1.4,1.4 M-9,14 l.6,2") + stencil(-6.6, -30, "AD-3", 1.4) + blink(-10.6, 41, 1.2, "gx-red", 1) + blink(10.6, 41, 1.2, "gx-red", 1) + redPulse(9, 38, 1.2) + badge(0, -28.6, 3, .9);
  return g(s);
}

/* ---- Avispa, in the Foundation-inspired language for human spacecraft: simple shapes pushed far (a blade, a
   ring, an H frame), monolithic concrete-grey mass with few details, thin amber light lines; the jump drive is a
   ring, and a jump tears space into a dark singularity with a smoky wake. Original designs, not copies. */
const seam = (d, w = .3, dur = 2.4) => `<path d="${d}" fill="none" stroke="#ffb347" stroke-width="${w}" stroke-linecap="round"><animate attributeName="opacity" values=".45;1;.45" dur="${dur}s" repeatCount="indefinite"/></path>`;
const blade = (len, back, w, rear) => {
  // a knife hull: long point forward, the widest point well back, a cut tail; lit half and shaded half
  const L = `M0,${-len} L${-w * .55},${-len * .45} L${-w},${back} L${-rear},${back + 6} L0,${back + 5} Z`;
  const R = `M0,${-len} L${w * .55},${-len * .45} L${w},${back} L${rear},${back + 6} L0,${back + 5} Z`;
  return `<path d="${L}" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".3" stroke-linejoin="round"/><path d="${R}" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".3" stroke-linejoin="round"/>`;
};
const slab = (x, y, w, h, light = true) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".3" fill="url(#${light ? "gx-con" : "gx-con2"})" stroke="#1d1c1a" stroke-width=".3"/>`;
const plume = (x, y, w, len, dur = .25) => `<ellipse cx="${x}" cy="${y + len / 2}" rx="${w}" ry="${len / 2}" fill="url(#gx-fire)"><animate attributeName="ry" values="${len * .4};${len * .6};${len * .4}" dur="${dur}s" repeatCount="indefinite"/></ellipse><ellipse cx="${x}" cy="${y + len * .2}" rx="${w * .55}" ry="${len * .22}" fill="url(#gx-lamp)"/>`;
const ringD = (r, w, dash, dur, rev = false) => spin(0, 0, `<circle cx="0" cy="0" r="${r}" fill="none" stroke="url(#gx-con2)" stroke-width="${w}"/><circle cx="0" cy="0" r="${r}" fill="none" stroke="#d6d2ca" stroke-width="${w * .35}" stroke-dasharray="${dash}" opacity=".8"/><circle cx="0" cy="0" r="${r}" fill="none" stroke="#ffb347" stroke-width=".22" stroke-dasharray="1 ${dash.split(" ")[0] * 2}" opacity=".9"/>`, rev ? -dur : dur).replace(/to="360 0 0" dur="-([\d.]+)s"/, 'to="-360 0 0" dur="$1s"');

// a heavy engine block across the tail with n nozzles, each burning
const engines = (y, w, n, len = 7) => { let s = `<rect x="${-w / 2}" y="${y}" width="${w}" height="4.2" rx=".6" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".35"/><rect x="${-w / 2}" y="${y}" width="${w / 2}" height="4.2" rx=".6" fill="url(#gx-con)" opacity=".7"/>`; for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n; s += `<rect x="${x - 1.1}" y="${y + 3.6}" width="2.2" height="1.4" rx=".3" fill="#0b0b0a"/>` + plume(x, y + 5, 1.1, len); } return s; };
// bolted armour shoulders along the hull
const shoulders = (y0, y1, x, wd) => [-1, 1].map((k) => `<path d="M${k * x},${y0} L${k * (x + wd)},${y0 + 2} L${k * (x + wd)},${y1 - 1} L${k * x},${y1} Z" fill="url(#${k < 0 ? "gx-con" : "gx-con2"})" stroke="#1d1c1a" stroke-width=".3"/>` + bolts([[k * (x + wd * .5), y0 + 2], [k * (x + wd * .5), y1 - 1.6]])).join("");

function avispaF1() {
  // the Mk II wedge, smaller and plainer: two terraces, a spine seam, two small engines, no ring yet
  let s = shadow("M0,-24 L13,9 L9,14 L-9,14 L-13,9 Z", 5, 7, .34);
  for (const x of [-3.4, 3.4]) s += `<rect x="${x - 1.3}" y="11.6" width="2.6" height="2" rx=".4" fill="#0b0b0a"/>` + plume(x, 13.4, 1.1, 6, .22);
  s += terr([[0, -24], [12.6, 8.6], [9.2, 13.4]], TONES.slice(0, 2));
  s += seam("M0,-21 L0,11", .3) + seam("M-10.6,8.4 L-1,-17 M10.6,8.4 L1,-17", .25, 2.8);
  for (const k of [-1, 1]) s += `<path d="M${k * 6.2},-6 L${k * 8},-1.6 L${k * 7.2},-1.4 L${k * 5.6},-5.6 Z" fill="#0b0b0a"/>` + glow(k * 6.8, -4, .8, "gx-orange", .8);
  s += `<path d="M-.8,-15 L.8,-15 L1.1,-10 L-1.1,-10 Z" fill="#0b0b0a"/><path d="M-.45,-14.4 L.45,-14.4 L.7,-10.6 L-.7,-10.6 Z" fill="url(#gx-visor)"/>`;
  return g(s + stencil(0, 7.4, "E-1", .9) + blink(-12.6, 9.4, .8, "gx-red", 1.2) + blink(12.6, 9.4, .8, "gx-green", 1.2));
}

function avispaF2() {
  // the step between the knife and the ring: one monolithic wedge, built up in brutalist terraces like a
  // manta seen from above, the blade as its spine, gun slots cut into the leading edges, a slit exhaust,
  // and one full jump ring already turning around the tail
  let s = shadow("M0,-30 L17,10 L13,17 L-13,17 L-17,10 Z M-20,-14 h40 v40 h-40z", 5, 7, 0.34);
  // one full jump ring around the tail, spinning one way inside a fixed stator of four spokes
  s += `<g transform="translate(0 6)"><circle cx="0" cy="0" r="23" fill="url(#gx-ion)" opacity=".08"/>${spin(0, 0, ringS(20.4, 3.8, "5 1.4"), 8)}` +
    [45, 135, 225, 315].map((a) => { const c = Math.cos(a * Math.PI / 180), sn = Math.sin(a * Math.PI / 180); return `<line x1="${(c * 4).toFixed(2)}" y1="${(sn * 4).toFixed(2)}" x2="${(c * 19.4).toFixed(2)}" y2="${(sn * 19.4).toFixed(2)}" stroke="#262624" stroke-width="1.8"/><rect x="${(c * 20.4 - 2).toFixed(2)}" y="${(sn * 20.4 - 2).toFixed(2)}" width="4" height="4" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".3" transform="rotate(${a} ${(c * 20.4).toFixed(2)} ${(sn * 20.4).toFixed(2)})"/>`; }).join("") + `</g>`;
  // slit exhaust across the stern
  s += `<rect x="-9" y="16.6" width="18" height="1.6" rx=".4" fill="#0b0b0a"/><rect x="-8.4" y="17.6" width="16.8" height="5" rx="2" fill="url(#gx-fire)" opacity=".9"><animate attributeName="height" values="3.6;6;3.6" dur=".25s" repeatCount="indefinite"/></rect>`;
  // the terraces: three stacked wedges, each inset and lighter, lit side and shaded side
  const wedge = (t, y0) => { const sc = 1 - t * .16, oy = t * 2.2; return [`M0,${-30 + oy * 1.4} L${-17 * sc},${10 - oy * .2} L${-13 * sc},${17 - oy * .6} L0,${17 - oy * .6} Z`, `M0,${-30 + oy * 1.4} L${17 * sc},${10 - oy * .2} L${13 * sc},${17 - oy * .6} L0,${17 - oy * .6} Z`]; };
  const tones = [["#8c8880", "#3e3d3a"], ["#a9a59d", "#4f4d49"], ["#c9c5bd", "#64625d"]];
  for (let t = 0; t < 3; t++) { const [l, r] = wedge(t); s += `<path d="${l}" fill="${tones[t][0]}" stroke="#1d1c1a" stroke-width=".3" stroke-linejoin="round"/><path d="${r}" fill="${tones[t][1]}" stroke="#1d1c1a" stroke-width=".3" stroke-linejoin="round"/>`; }
  // light seams running in the step between terraces
  s += seam("M-14.2,9.6 L-1,-24.6 M14.2,9.6 L1,-24.6", .3, 2.6) + seam("M-11.4,14.6 L11.4,14.6", .28, 3.2);
  // gun slots cut into the leading edges, glowing
  for (const k of [-1, 1]) {
    s += `<path d="M${k * 8.6},-8.6 L${k * 11.4},-2 L${k * 10.4},-1.6 L${k * 7.8},-8 Z" fill="#0b0b0a"/>` + glow(k * 9.4, -6.4, 1, "gx-orange", .8);
    s += `<path d="M${k * 3},4 L${k * 9},6 L${k * 9},11 L${k * 3},11 Z" fill="none" stroke="#1d1c1a" stroke-width=".3" stroke-dasharray=".8 .5"/>`;
  }
  // the blade spine on top, and its narrow canopy
  s += blade(30, 12, 2.8, 2) + seam("M0,-27 L0,14", .32);
  s += `<path d="M-.9,-20 L.9,-20 L1.3,-13 L-1.3,-13 Z" fill="#0b0b0a"/><path d="M-.55,-19.3 L.55,-19.3 L.8,-13.8 L-.8,-13.8 Z" fill="url(#gx-visor)"/>`;
  s += bolts([[-12, 12], [12, 12], [-7, 0], [7, 0]]) + stencil(-6, 9, "E-2", 1.1) + blink(-16.4, 10.6, .9, "gx-red", 1.2) + blink(16.4, 10.6, .9, "gx-green", 1.2) + badge(0, 4, 2, .7);
  return g(s);
}

// Mk III in parts, so a page can drive it: the rings spin inside a fixed stator (four spokes and clamp blocks
// bolted to the hull hold an outer race; the rings ride in it on magnetic bearings). The two rings turn opposite
// ways, so their spin cancels and the hull is not twisted; spinning them up is what charges the jump.
const ringS = (r, w, dash) => `<circle cx="0" cy="0" r="${r}" fill="none" stroke="url(#gx-con2)" stroke-width="${w}"/><circle cx="0" cy="0" r="${r}" fill="none" stroke="#d6d2ca" stroke-width="${w * .35}" stroke-dasharray="${dash}" opacity=".8"/><circle cx="0" cy="0" r="${r}" fill="none" stroke="#ffb347" stroke-width=".22" stroke-dasharray="1 ${dash.split(" ")[0] * 2}" opacity=".9"/>`;
// Mk III is the flagship: bigger, in a deep blue hull with cyan light lines, pushed by a heavy engine block
const TONES_B = [["#3d5c82", "#18273b"], ["#55799f", "#22364f"], ["#7d9fc4", "#30496a"]];
const seamB = (d, w = .3, dur = 2.4) => seam(d, w, dur).replace('stroke="#ffb347"', 'stroke="#7fd8ff"');
const plumeB = (x, y, w, len, dur = .22) => plume(x, y, w, len, dur).replace("gx-fire", "gx-bfire");
const ringSB = (r, w, dash) => ringS(r, w, dash).replace('stroke="#ffb347"', 'stroke="#7fd8ff"').replace('stroke="#d6d2ca"', 'stroke="#b9d3ea"');
export const F3 = {
  RING_Y: 4,
  wake: () => `<circle cx="0" cy="60" r="5.4" fill="url(#gx-sing)"><animate attributeName="r" values="4.4;6.4;4.4" dur="1.6s" repeatCount="indefinite"/></circle>` +
    Array.from({ length: 5 }, (_, i) => `<circle cx="${(i % 2 ? 1 : -1) * (.6 + i * .3)}" cy="${54 + i * 3.4}" r="${2 + i * .6}" fill="#7a8796" opacity=".3" filter="url(#gx-blur)"><animate attributeName="opacity" values=".35;.05;.35" dur="${1.6 + i * .3}s" repeatCount="indefinite"/></circle>`).join(""),
  outer: () => ringSB(22, 5, "6 1.6"),
  inner: () => ringSB(15.6, 3.6, "4 1.2"),
  stator: () => `<circle cx="0" cy="0" r="25" fill="url(#gx-ion)" opacity=".16"/>` + [45, 135, 225, 315].map((a) => { const c = Math.cos(a * Math.PI / 180), sn = Math.sin(a * Math.PI / 180); return `<line x1="${(c * 4).toFixed(2)}" y1="${(sn * 4).toFixed(2)}" x2="${(c * 21).toFixed(2)}" y2="${(sn * 21).toFixed(2)}" stroke="#1a2230" stroke-width="2.2"/><rect x="${(c * 15.6 - 1.8).toFixed(2)}" y="${(sn * 15.6 - 1.8).toFixed(2)}" width="3.6" height="3.6" fill="#22364f" stroke="#0e1520" stroke-width=".3" transform="rotate(${a} ${(c * 15.6).toFixed(2)} ${(sn * 15.6).toFixed(2)})"/><rect x="${(c * 22 - 2.4).toFixed(2)}" y="${(sn * 22 - 2.4).toFixed(2)}" width="4.8" height="4.8" fill="#30496a" stroke="#0e1520" stroke-width=".35" transform="rotate(${a} ${(c * 22).toFixed(2)} ${(sn * 22).toFixed(2)})"/>`; }).join(""),
  body: () => {
    // the wedge drawn out long and sharp, its trailing edge notched into two swept tips
    let s = terr([[0, -40], [7.6, -14], [20, 11], [14, 15], [5, 10.6]], TONES_B);
    s += seamB("M0,-37 L0,8", .35) + seamB("M-16.6,10.6 L-1.4,-33 M16.6,10.6 L1.4,-33", .28, 2.6) + seamB("M-12,12.6 L-5,9.4 M12,12.6 L5,9.4", .25, 3.2);
    for (const k of [-1, 1]) s += `<path d="M${k * 9},-10 L${k * 12.4},-2.4 L${k * 11.4},-2 L${k * 8.2},-9.4 Z" fill="#0b0b0a"/>` + glow(k * 10, -6.6, 1, "gx-ion", .7);
    s += `<path d="M-1,-29 L1,-29 L1.4,-21 L-1.4,-21 Z" fill="#0b0b0a"/><path d="M-.6,-28.3 L.6,-28.3 L.9,-21.8 L-.9,-21.8 Z" fill="url(#gx-visor)"/>`;
    s += `<rect x="-.6" y="-48" width="1.2" height="8" fill="#131b26"/><rect x="-.35" y="-48" width=".7" height="8" fill="#7fd8ff" opacity=".9"><animate attributeName="height" values="0;8;8;0" keyTimes="0;.6;.9;1" dur="1.4s" repeatCount="indefinite"/></rect>` + glow(0, -48.4, 1.5, "gx-ion", .5);
    return s + stencil(0, 6, "E-3", 1) + badge(0, -4, 3, .7);
  },
  engines: () => {
    // a heavy stern block with three big nozzles, flanked by two nacelles; it reaches past the rings, with long
    // blue-white ion plumes
    let s = "";
    for (const k of [-1, 1]) {
      const x = k * 11.4;
      s += `<path d="M${x - 2.6},6 L${x + 2.6},6 L${x + 3},24 L${x - 3},24 Z" fill="${k < 0 ? "#55799f" : "#22364f"}" stroke="#0e1520" stroke-width=".4"/><rect x="${x - 3}" y="19" width="6" height="1.2" fill="#0e1520"/>` + seamB(`M${x},8 L${x},17`, .28, 2.2) + bolts([[x, 21.8]]);
      s += `<rect x="${x - 2.4}" y="23.4" width="4.8" height="2.2" rx=".5" fill="#05070a"/>` + plumeB(x, 25.4, 2.6, 20, .2);
    }
    s += `<path d="M-7,10 L7,10 L10.4,26 L-10.4,26 Z" fill="#22364f" stroke="#0e1520" stroke-width=".45"/><path d="M-7,10 L0,10 L0,26 L-10.4,26 Z" fill="#3d5c82"/>` + seamB("M-8.4,17 L8.4,17 M-9.6,22.4 L9.6,22.4", .3, 3) + bolts([[-6, 19.6], [6, 19.6]]);
    for (const x of [-5.8, 0, 5.8]) s += `<rect x="${x - 2.5}" y="25.4" width="5" height="2.6" rx=".6" fill="#05070a" stroke="#0e1520" stroke-width=".3"/>` + plumeB(x, 28, 2.9, x ? 24 : 30, .18);
    return s;
  },
};
function avispaF3() {
  let s = shadow("M0,-40 L20,11 L11,26 L-11,26 L-20,11 Z M-24,-20 h48 v48 h-48z", 6, 8, 0.3) + F3.wake();
  s += `<g transform="translate(0 ${F3.RING_Y})">${spin(0, 0, F3.outer(), 10)}${spin(0, 0, F3.inner(), 7).replace('to="360 0 0"', 'to="-360 0 0"')}${F3.stator()}</g>` + F3.engines();
  return g(`<g transform="scale(1.3)">${s + F3.body()}</g>`);
}

/* ================= the rest of the human spacecraft, same Foundation-inspired language ================= */
const terr = (pts, tones) => tones.map(([l, r], t) => {
  const sc = 1 - t * .14, oy = t * 1.6, P = pts.map(([x, y]) => [x * sc, y * sc + oy]), yl = P[P.length - 1][1].toFixed(2);
  const half = (k) => "M" + P.map(([x, y]) => `${(k * x).toFixed(2)},${y.toFixed(2)}`).join(" L") + ` L0,${yl} Z`;
  return `<path d="${half(-1)}" fill="${l}" stroke="#1d1c1a" stroke-width=".3" stroke-linejoin="round"/><path d="${half(1)}" fill="${r}" stroke="#1d1c1a" stroke-width=".3" stroke-linejoin="round"/>`;
}).join("");
const TONES = [["#8c8880", "#3e3d3a"], ["#a9a59d", "#4f4d49"], ["#c9c5bd", "#64625d"]];
const liftPad = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#141413" stroke="#1d1c1a" stroke-width=".3"/><circle cx="${x}" cy="${y}" r="${r * .7}" fill="url(#gx-ion)" opacity=".55"><animate attributeName="opacity" values=".35;.7;.35" dur="1.4s" repeatCount="indefinite"/></circle>`;
const cylinder = (x, y, w, h, tint = "#a9a59d") => `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".35"/><rect x="${x - w / 2}" y="${y}" width="${w}" height="${h / 2}" rx="${h / 2}" fill="#000" opacity=".25"/>` + [-.3, 0, .3].map((k) => `<rect x="${x + k * w - .5}" y="${y - h / 2}" width="1" height="${h}" fill="#2b2a27"/>`).join("") + `<rect x="${x - w / 2 + 2}" y="${y - h / 2 + 1}" width="${w - 4}" height="1" rx=".5" fill="${tint}" opacity=".7"/>`;
const scanCone = (y, len, wd, op = .35) => `<path d="M-1.4,${y} L${-wd},${y - len} L${wd},${y - len} L1.4,${y} Z" fill="url(#gx-scan)" opacity="${op}"><animate attributeName="opacity" values="${op * .5};${op};${op * .5}" dur="1.8s" repeatCount="indefinite"/></path>`;

// ---- Oracle (scout drone): a needle through a sensor ring
function vigia1() {
  let s = shadow("M-8,-8 h16 v16 h-16z M-1.5,-16 h3 v30 h-3z", 3, 5, 0.3) + scanCone(-14, 26, 9) + plume(0, 12.5, .8, 4);
  s += `<g>${ringD(6.4, 1.8, "2.2 1", 4)}</g>`;
  for (const k of [-1, 1]) s += `<path d="M${k * 1.2},4 L${k * 5},8 L${k * 4.6},9.4 L${k * 1.2},8 Z" fill="url(#${k < 0 ? "gx-con" : "gx-con2"})" stroke="#1d1c1a" stroke-width=".25"/>`;
  s += blade(16, 7, 1.8, 1.1) + seam("M0,-13 L0,9", .22);
  s += `<circle cx="0" cy="-9" r="1" fill="url(#gx-visor)"/><circle cx="0" cy="-9" r=".4" fill="#fff6d8"><animate attributeName="r" values=".3;.6;.3" dur="1.6s" repeatCount="indefinite"/></circle>`;
  return g(s + blink(-6.4, 0, .7, "gx-red", 1) + blink(6.4, 0, .7, "gx-green", 1));
}
function vigia2() {
  let s = shadow("M-11,-11 h22 v22 h-22z M-2,-19 h4 v36 h-4z", 3, 5, 0.3) + scanCone(-16, 40, 15) + plume(0, 15, 1, 5);
  s += `<g>${ringD(9.6, 3, "3 1", 5)}${spin(0, 0, `<rect x="-11.2" y="-1.2" width="3" height="2.4" rx=".3" fill="#20262c" stroke="#ffb347" stroke-width=".25"/><rect x="8.2" y="-1.2" width="3" height="2.4" rx=".3" fill="#20262c" stroke="#ffb347" stroke-width=".25"/>`, 2.4)}</g>`;
  for (const k of [-1, 1]) s += `<path d="M${k * 1.6},3 L${k * 8},10 L${k * 7.2},12 L${k * 1.6},9 Z" fill="url(#${k < 0 ? "gx-con" : "gx-con2"})" stroke="#1d1c1a" stroke-width=".3"/>` + seam(`M${k * 2.4},5 L${k * 7},10`, .2, 3);
  s += blade(19, 9, 2.4, 1.4) + seam("M0,-16 L0,11", .25);
  s += `<circle cx="0" cy="0" r="2.2" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".3"/>` + spin(0, 0, `<path d="M-1.8,0 A1.8,1.8 0 0 1 1.8,0" fill="none" stroke="#d6d2ca" stroke-width=".5"/>`, 1.2);
  s += `<circle cx="0" cy="-12" r="1.2" fill="url(#gx-visor)"/>` + badge(0, 5.6, 2, .5);
  return g(s + blink(-9.6, 0, .8, "gx-red", 1) + blink(9.6, 0, .8, "gx-green", 1));
}
function vigia3() {
  // the same craft fading into a phase cloak: the hull flickers, a shimmer outline runs round it
  const inner = vigia2().replace(/^<g>|<\/g>$/g, "").replace(badge(0, 5.6, 2, .5), "");
  let s = `<g opacity=".9">${inner}<animate attributeName="opacity" values=".95;.6;.95" dur="3s" repeatCount="indefinite"/></g>`;
  s += `<rect x="-13" y="-21" width="26" height="40" rx="12" fill="none" stroke="#bff3ff" stroke-width=".35" stroke-dasharray="1 1.6" opacity=".8"><animate attributeName="stroke-dashoffset" from="0" to="-5.2" dur="1s" repeatCount="indefinite"/></rect>`;
  for (let i = 0; i < 4; i++) s += `<path d="M-12,${-14 + i * 9} Q0,${-16 + i * 9} 12,${-14 + i * 9}" fill="none" stroke="#bff3ff" stroke-width=".2" opacity=".35"><animate attributeName="opacity" values="0;.5;0" dur="2s" begin="${i * .4}s" repeatCount="indefinite"/></path>`;
  return g(s + badge(0, 5.6, 3, .5));
}

// ---- Qubit (air-to-ground bomber): never a blade or a wedge, so it can't be mistaken for the Photon. A wide,
// heavy slab carried crosswise between cylinder engines (the O'Neill-cylinder idea), bomb-bay doors in its belly
// line, rocket racks on its leading edge; Mk III gets a single jump ring and a shield
const slabBody = (w, d) => `<path d="M${-w},${-d * .55} L${-w * .82},${-d} L${w * .82},${-d} L${w},${-d * .55} L${w},${d * .7} L${w * .86},${d} L${-w * .86},${d} L${-w},${d * .7} Z" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".4"/>` +
  `<path d="M${-w},${-d * .55} L${-w * .82},${-d} L0,${-d} L0,${d} L${-w * .86},${d} L${-w},${d * .7} Z" fill="url(#gx-con)" opacity=".85"/>` +
  `<rect x="${-w * .78}" y="${-d * .7}" width="${w * 1.56}" height="${d * 1.3}" rx=".6" fill="#a9a59d" opacity=".32" stroke="#1d1c1a" stroke-width=".25"/>`;
const nacelle = (x, y, len, r) => `<rect x="${x - r}" y="${y - len / 2}" width="${2 * r}" height="${len}" rx="${r}" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".35"/><rect x="${x}" y="${y - len / 2}" width="${r}" height="${len}" rx="${r * .5}" fill="#000" opacity=".25"/>` +
  [-.3, 0, .3].map((k) => `<rect x="${x - r}" y="${y + k * len - .4}" width="${2 * r}" height=".8" fill="#2b2a27"/>`).join("") + `<ellipse cx="${x}" cy="${y - len / 2 + .6}" rx="${r * .7}" ry=".9" fill="#0b0b0a"/>` + plume(x, y + len / 2, r * .7, 6, .22);
const bombBay = (w, y, n) => `<rect x="${-w / 2}" y="${y}" width="${w}" height="5" rx=".4" fill="#141413" stroke="#0b0b0a" stroke-width=".3"/>` + Array.from({ length: n }, (_, i) => `<g transform="translate(${-w / 2 + (i + .5) * w / n} ${y + 2.5}) scale(.32)">${bombs.perforante()}</g>`).join("") + `<path d="M${-w / 2},${y + 2.5} H${w / 2}" stroke="#1d1c1a" stroke-width=".3" stroke-dasharray="1 .6"/>`;
const rackRow = (x0, x1, y) => { let s = ""; for (let x = x0; x <= x1; x += 2.6) s += `<circle cx="${x}" cy="${y}" r=".8" fill="#0d0f13" stroke="#6b5634" stroke-width=".25"/><circle cx="${x}" cy="${y}" r=".35" fill="#ff9f2e"><animate attributeName="opacity" values=".3;1;.3" dur="1.2s" begin="${x * .05}s" repeatCount="indefinite"/></circle>`; return s; };
const cockpit = (y) => `<path d="M-3,${y} L3,${y} L2.2,${y - 4} L-2.2,${y - 4} Z" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".3"/><path d="M-1.8,${y - .6} L1.8,${y - .6} L1.3,${y - 3.4} L-1.3,${y - 3.4} Z" fill="url(#gx-visor)"/>`;
// Qubit: a bulky terraced cube (a qubit is the cube of quantum computing) with its Bloch sphere as a glowing core:
// a ball with an equator and a state arrow that keeps turning. Mk I has no ring, Mk II one, Mk III two, like the Photon;
// Mk III goes matte black stealth, never another hue (violets belong to another civilization)
const QV = [["#262626", "#141414"], ["#2d2d2d", "#181818"], ["#343434", "#1d1d1d"]];
const qcube = (w, tones = TONES) => tones.map(([l, r], t) => {
  const k = w * (1 - t * .17), c = k * .22, oy = t * 1.1;
  const half = (q) => `M0,${-k + oy} L${q * (k - c)},${-k + oy} L${q * k},${-k + c + oy} L${q * k},${k - c + oy} L${q * (k - c)},${k + oy} L0,${k + oy} Z`;
  return `<path d="${half(-1)}" fill="${l}" stroke="#1d1c1a" stroke-width=".35" stroke-linejoin="round"/><path d="${half(1)}" fill="${r}" stroke="#1d1c1a" stroke-width=".35" stroke-linejoin="round"/>`;
}).join("");
const bloch = (y, r, col = "#7fd8ff") => `<circle cx="0" cy="${y}" r="${r + .9}" fill="#0b0b0a" stroke="#1d1c1a" stroke-width=".3"/><circle cx="0" cy="${y}" r="${r}" fill="url(#gx-ion)" opacity=".55"><animate attributeName="opacity" values=".35;.75;.35" dur="1.6s" repeatCount="indefinite"/></circle>` +
  `<ellipse cx="0" cy="${y}" rx="${r}" ry="${r * .34}" fill="none" stroke="${col}" stroke-width=".25" opacity=".9"/><circle cx="0" cy="${y}" r="${r}" fill="none" stroke="${col}" stroke-width=".3"/>` +
  `<g transform="translate(0 ${y})">${spin(0, 0, `<line x1="0" y1="0" x2="${r * .55}" y2="${-r * .78}" stroke="#fff6d8" stroke-width=".45" stroke-linecap="round"/><circle cx="${r * .55}" cy="${-r * .78}" r=".7" fill="#fff6d8"/>`, 3.2)}</g><circle cx="0" cy="${y}" r=".55" fill="#fff6d8"/>`;
const qseam = (d, w, dur, col) => seam(d, w, dur).replace('stroke="#ffb347"', `stroke="${col}"`);
function qubitBody(w, lvl) {
  const col = "#ffb347", k = w * .66;
  let s = qcube(w, lvl === 3 ? QV : TONES);
  s += qseam(`M${-k},${-k + 2} L${-k},${k} M${k},${-k + 2} L${k},${k} M${-k + 2},${k + 1.6} L${k - 2},${k + 1.6}`, .3, 2.6, col);
  s += cockpit(-w + 4.4) + bloch(-1, w * .3);
  const n = lvl, bw = w * 1.1;
  s += bombBay(bw, w * .42, n);
  s += rackRow(-w + 2.4, -w * .45, -w + 2.2) + rackRow(w * .45, w - 2.4, -w + 2.2);
  return s + bolts([[-w + 1.6, -w + 1.6], [w - 1.6, -w + 1.6], [-w + 1.6, w - 1.6], [w - 1.6, w - 1.6]]);
}
function sable1() {
  let s = shadow("M-19,-11 h38 v22 h-38z", 5, 7, .32);
  for (const k of [-1, 1]) s += nacelle(k * 14.4, 1, 18, 3.2);
  s += qubitBody(11, 1);
  return g(s + stencil(0, 10.4, "Q-1", .9) + blink(-17.8, 1, .8, "gx-red", 1.2) + blink(17.8, 1, .8, "gx-green", 1.2));
}
function sable2() {
  let s = shadow("M-26,-14 h52 v30 h-52z", 5, 7, .32);
  s += `<g transform="translate(0 1)"><circle r="23" fill="url(#gx-ion)" opacity=".08"/>${spin(0, 0, ringS(20.6, 3.8, "5 1.4"), 8)}</g>`;
  for (const [x, len] of [[-22.6, 18], [-16.6, 22], [16.6, 22], [22.6, 18]]) s += nacelle(x, 2, len, 3);
  s += qubitBody(13, 2);
  return g(s + stencil(0, 12.6, "Q-2", .9) + badge(0, -15.6, 2, .6) + blink(-25.8, 2, .8, "gx-red", 1.2) + blink(25.8, 2, .8, "gx-green", 1.2));
}
function sable3() {
  const ringV = ringS;
  let s = shadow("M-31,-17 h62 v36 h-62z", 5, 7, .4);
  s += `<g transform="translate(0 1)"><circle r="29" fill="url(#gx-ion)" opacity=".1"/>${spin(0, 0, ringV(26, 4.6, "6 1.6"), 10)}${spin(0, 0, ringV(20.4, 3.4, "4 1.2"), 7).replace('to="360 0 0"', 'to="-360 0 0"')}</g>`;
  for (const [x, len] of [[-27, 22], [-20, 26], [20, 26], [27, 22]]) s += nacelle(x, 2.4, len, 3.6);
  s += qubitBody(15.4, 3);
  return g(`<g transform="scale(1.15)">${s + stencil(0, 14.6, "Q-3", .9) + badge(0, -18, 3, .6)}</g>`);
}

// ---- Teleporter: the same family as the Photon (a blade prow, brutalist terraces, slit exhaust, the jump ring
// growing from one full ring to a double ring), stretched into a long monolithic cargo block
const fullRing = (cy, r, w, dur = 8) => `<g transform="translate(0 ${cy})"><circle cx="0" cy="0" r="${r + 2.4}" fill="url(#gx-ion)" opacity=".08"/>${spin(0, 0, ringS(r, w, "5 1.4"), dur)}` +
  [45, 135, 225, 315].map((a) => { const c = Math.cos(a * Math.PI / 180), sn = Math.sin(a * Math.PI / 180); return `<rect x="${(c * r - 2).toFixed(2)}" y="${(sn * r - 2).toFixed(2)}" width="4" height="4" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".3" transform="rotate(${a} ${(c * r).toFixed(2)} ${(sn * r).toFixed(2)})"/>`; }).join("") + `</g>`;
const slitExhaust = (y, w) => `<rect x="${-w / 2}" y="${y}" width="${w}" height="1.6" rx=".4" fill="#0b0b0a"/><rect x="${-w / 2 + .6}" y="${y + 1}" width="${w - 1.2}" height="5" rx="2" fill="url(#gx-fire)" opacity=".9"><animate attributeName="height" values="3.6;6;3.6" dur=".25s" repeatCount="indefinite"/></rect>`;
const grooves = (x, y0, y1, step) => { let s = ""; for (let y = y0; y <= y1; y += step) s += `<rect x="${-x}" y="${y}" width="${2 * x}" height=".7" fill="#1d1c1a" opacity=".55"/>`; return s; };
const liftSlots = (x, ys) => ys.map((y) => [-1, 1].map((k) => `<rect x="${k * x - .5}" y="${y - 2.4}" width="1" height="4.8" rx=".4" fill="#0b0b0a"/><rect x="${k * x - .35}" y="${y - 2}" width=".7" height="4" rx=".3" fill="#59d8ff" opacity=".6"><animate attributeName="opacity" values=".3;.8;.3" dur="1.4s" begin="${y * .03}s" repeatCount="indefinite"/></rect>`).join("")).join("");
// a cargo block clamped to the hull: a terraced cube with a light strip
const block = (x, y, w, h, lit) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".4" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".35"/><rect x="${x}" y="${y}" width="${w / 2}" height="${h}" rx=".4" fill="url(#gx-con)" opacity=".75"/><rect x="${x + w * .18}" y="${y + h * .14}" width="${w * .64}" height="${h * .72}" rx=".3" fill="#a9a59d" opacity=".35" stroke="#1d1c1a" stroke-width=".2"/>` + (lit ? `<rect x="${x + 1}" y="${y + h - 1.6}" width="${w - 2}" height=".6" fill="#ffb347"><animate attributeName="opacity" values=".4;1;.4" dur="2.2s" repeatCount="indefinite"/></rect>` : "") + bolts([[x + .8, y + .8], [x + w - .8, y + .8], [x + .8, y + h - .8], [x + w - .8, y + h - .8]]);

function carguero1() {
  const pts = [[0, -30], [6, -22], [9, -17], [9, 18], [7, 22]];
  let s = shadow("M0,-30 L9,-17 L9,22 L-9,22 L-9,-17 Z", 5, 7, .34) + slitExhaust(21.6, 12);
  s += terr(pts, TONES) + grooves(6.6, -10, 16, 4.4) + liftSlots(8.4, [-10, 2, 14]);
  s += seam("M0,-27 L0,19", .3) + seam("M-7.8,-15 L-7.8,19 M7.8,-15 L7.8,19", .22, 3);
  s += `<path d="M-.9,-24 L.9,-24 L1.3,-18 L-1.3,-18 Z" fill="#0b0b0a"/><path d="M-.55,-23.3 L.55,-23.3 L.8,-18.6 L-.8,-18.6 Z" fill="url(#gx-visor)"/>`;
  s += `<path d="M-5.6,18.4 L5.6,18.4" stroke="#1d1c1a" stroke-width=".4" stroke-dasharray="1 .6"/>`;
  return g(s + stencil(-4.4, 4, "C-1", 1.2, -90) + blink(-8.6, 20, .9, "gx-red", 1.2) + blink(8.6, 20, .9, "gx-red", 1.2, .6));
}
function carguero2() {
  const pts = [[0, -38], [7, -28], [11, -22], [11, 24], [8, 28]];
  let s = shadow("M0,-38 L15,-16 L15,26 L-15,26 L-15,-16 Z M-21,0 h42 v42 h-42z", 5, 7, .34) + fullRing(20, 19, 4.2) + slitExhaust(27.6, 14);
  for (const k of [-1, 1]) s += block(k > 0 ? 10.6 : -15, -16, 4.4, 17, k > 0) + block(k > 0 ? 10.6 : -15, 3, 4.4, 17, k < 0);
  s += terr(pts, TONES) + grooves(7.4, -14, 22, 4.4) + liftSlots(10.2, [-16, -2, 12]);
  s += blade(36, 20, 2.6, 1.6) + seam("M0,-34 L0,22", .3) + seam("M-9.6,-20 L-9.6,24 M9.6,-20 L9.6,24", .22, 3);
  s += `<path d="M-.9,-30 L.9,-30 L1.3,-24 L-1.3,-24 Z" fill="#0b0b0a"/><path d="M-.55,-29.3 L.55,-29.3 L.8,-24.6 L-.8,-24.6 Z" fill="url(#gx-visor)"/>`;
  return g(s + stencil(-5.4, 8, "C-2", 1.2, -90) + badge(0, 12, 2, .8) + blink(-14.6, 25, .9, "gx-red", 1.2) + blink(14.6, 25, .9, "gx-red", 1.2, .6));
}
function carguero3() {
  const pts = [[0, -46], [8, -36], [12, -30], [12, 34], [9, 38]];
  let s = shadow("M-22,-46 h44 v84 h-44z", 6, 8, .3);
  s += `<g transform="translate(0 20)"><circle cx="0" cy="0" r="27" fill="url(#gx-ion)" opacity=".12"/>${ringD(24, 4.6, "5 1.4", 9)}${ringD(19.4, 3.2, "3.4 1", 6, true)}
    ${[45, 135, 225, 315].map((a) => { const c = Math.cos(a * Math.PI / 180), sn = Math.sin(a * Math.PI / 180); return `<line x1="${(c * 4).toFixed(2)}" y1="${(sn * 4).toFixed(2)}" x2="${(c * 23).toFixed(2)}" y2="${(sn * 23).toFixed(2)}" stroke="#262624" stroke-width="1.8"/><rect x="${(c * 24 - 2.2).toFixed(2)}" y="${(sn * 24 - 2.2).toFixed(2)}" width="4.4" height="4.4" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".35" transform="rotate(${a} ${(c * 24).toFixed(2)} ${(sn * 24).toFixed(2)})"/>`; }).join("")}</g>` + slitExhaust(37.6, 14);
  // three pairs of heavy cargo blocks clamped along the hull
  for (const k of [-1, 1]) [-24, -4, 16].forEach((y, i) => { s += `<rect x="${k > 0 ? 11 : -13}" y="${y + 7}" width="2" height="3" fill="#262624"/>` + block(k > 0 ? 12.6 : -21, y, 8.4, 17, (i + (k > 0 ? 1 : 0)) % 2 === 0); });
  s += terr(pts, TONES) + grooves(8, -22, 32, 4.4) + liftSlots(11.2, [-26, -6, 14, 28]);
  s += blade(44, 28, 3, 1.8) + seam("M0,-42 L0,30", .3) + seam("M-10.6,-28 L-10.6,34 M10.6,-28 L10.6,34", .22, 3);
  s += `<path d="M-1,-37 L1,-37 L1.4,-30 L-1.4,-30 Z" fill="#0b0b0a"/><path d="M-.6,-36.3 L.6,-36.3 L.9,-30.6 L-.9,-30.6 Z" fill="url(#gx-visor)"/>`;
  return g(s + stencil(-6, 10, "C-3", 1.3, -90) + badge(0, 22, 3, .8));
}

// ---- Arca (mothership and base): a vast terraced blade; Mk II adds hangars, Mk III the great rings
const arcaPts = [[0, -64], [16, -30], [26, 28], [18, 46]];
function arcaHull(extra = "") {
  let s = engines(44, 22, 4, 10);
  for (const [x, y] of [[-30, -4], [30, -4], [-24, 40], [24, 40]]) s += `<line x1="${x * .55}" y1="${y * .9}" x2="${x}" y2="${y}" stroke="#262624" stroke-width="2.4"/><rect x="${x - 3}" y="${y - 3}" width="6" height="6" rx="1" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".4"/>`;
  s += extra + terr(arcaPts, TONES);
  s += seam("M0,-60 L0,40", .5) + seam("M-22,26 L-3,-52 M22,26 L3,-52", .4, 2.8) + seam("M-14,42 L14,42", .35, 3.4);
  s += `<path d="M-3.4,-46 L3.4,-46 L5,-30 L-5,-30 Z" fill="#0b0b0a"/><path d="M-2.2,-44.6 L2.2,-44.6 L3.4,-31.6 L-3.4,-31.6 Z" fill="url(#gx-visor)"/>`;
  s += `<rect x="-8" y="-12" width="16" height="22" rx="1" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".4"/><rect x="-8" y="-12" width="8" height="22" fill="url(#gx-con)" opacity=".6"/>${vents(-6.6, -9, 13.2, 7, 2.6)}`;
  return s + stencil(0, 20, "ARCA", 3.4) + blink(-25, 28, 1.6, "gx-red", 1.4) + blink(25, 28, 1.6, "gx-red", 1.4, .7);
}
function arca1() { return g(shadow("M0,-64 L26,28 L18,48 L-18,48 L-26,28 Z", 6, 9, .35) + arcaHull()); }
function arca2() {
  let ext = "";
  for (const k of [-1, 1]) {
    ext += `<path d="M${k * 18},-14 L${k * 38},-8 L${k * 38},30 L${k * 22},34 Z" fill="url(#${k < 0 ? "gx-con" : "gx-con2"})" stroke="#1d1c1a" stroke-width=".45"/>`;
    for (const y of [-2, 10, 22]) ext += `<rect x="${k > 0 ? 30 : -36}" y="${y - 3}" width="6" height="6" rx=".4" fill="#141413"/><rect x="${k > 0 ? 30 : -36}" y="${y + 1.6}" width="6" height="1.4" fill="#ffb347" opacity=".8"><animate attributeName="opacity" values=".4;1;.4" dur="2s" begin="${y * .05}s" repeatCount="indefinite"/></rect>`;
    ext += seam(`M${k * 24},-8 L${k * 36},-4`, .3, 3) + bolts([[k * 24, 0], [k * 24, 26], [k * 36, -6], [k * 36, 28]]);
  }
  let s = shadow("M0,-64 L40,-8 L40,32 L18,48 L-18,48 L-40,32 L-40,-8 Z", 6, 9, .35) + arcaHull(ext);
  s += `<rect x="-3" y="-26" width="6" height="10" rx=".8" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".35"/>` + spin(0, -21, `<rect x="-6" y="-21.8" width="12" height="1.6" rx=".4" fill="#20262c" stroke="#ffb347" stroke-width=".25"/>`, 3);
  return g(s + badge(0, 30, 2, 2));
}
function arca3() {
  let s = shadow("M-56,-50 h112 v100 h-112z", 6, 9, .3);
  s += `<g transform="translate(0 -2)"><circle cx="0" cy="0" r="60" fill="url(#gx-ion)" opacity=".1"/>${ringD(52, 9, "10 2.4", 24)}${ringD(41, 6.4, "7 2", 16, true)}
    ${[0, 60, 120, 180, 240, 300].map((a) => { const c = Math.cos(a * Math.PI / 180), sn = Math.sin(a * Math.PI / 180); return `<line x1="${(c * 18).toFixed(1)}" y1="${(sn * 18).toFixed(1)}" x2="${(c * 50).toFixed(1)}" y2="${(sn * 50).toFixed(1)}" stroke="#262624" stroke-width="3.6"/><rect x="${(c * 52 - 5).toFixed(1)}" y="${(sn * 52 - 5).toFixed(1)}" width="10" height="10" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".5" transform="rotate(${a} ${(c * 52).toFixed(1)} ${(sn * 52).toFixed(1)})"/>`; }).join("")}</g>`;
  s += arca2().replace(/^<g>/, "").replace(/<\/g>$/, "").replace(badge(0, 30, 2, 2), "");
  s += shield(66, 74, 0, -4);
  return g(s + badge(0, 30, 3, 2));
}

/* ================= ground combat evolutions, redrawn: Mk II off-road pro, Mk III combat-grade ================= */
const legPad = (x, y, w, h, b) => `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx=".8" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"><animate attributeName="y" values="${y - 1.4};${y};${y - 1.4}" dur=".8s" begin="${b}s" repeatCount="indefinite"/></rect>`;
const skirt = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35"/>` + Array.from({ length: Math.floor(h / 4) }, (_, i) => `<line x1="${x}" y1="${y + 4 + i * 4}" x2="${x + w}" y2="${y + 4 + i * 4}" stroke="#1e1f12" stroke-width=".3"/>`).join("") + bolts(Array.from({ length: Math.floor(h / 4) }, (_, i) => [x + w / 2, y + 2 + i * 4]));
const era = (x, y, n, vert = true, w = 2.2, hh = 1.8) => Array.from({ length: n }, (_, i) => `<rect x="${vert ? x : x + i * (w + .3)}" y="${vert ? y + i * (hh + .3) : y}" width="${w}" height="${hh}" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".25"/>`).join("");
const aps = (x, y) => `<rect x="${x - 1.2}" y="${y - .9}" width="2.4" height="1.8" rx=".3" fill="#20262c" stroke="#59d8ff" stroke-width=".25"/>` + glow(x, y, .7, "gx-cyan", 1.1);

// ---- Quark
function centinela2() {
  let s = shadow("M-6,-4 h12 v11 h-12z", 1.2, 1.8, .5);
  s += legPad(-3.6, -.6, 2.8, 6.4, 0) + legPad(3.6, -.6, 2.8, 6.4, .4);
  s += hull("M-4.6,-3.6 L4.6,-3.6 L5.6,-.6 L4.2,3.6 L-4.2,3.6 L-5.6,-.6 Z") + `<path d="M-5.6,-.6 L-4.6,-3.6 L4.6,-3.6 L5.6,-.6 Z" fill="#fff" opacity=".18"/>`;
  s += armour([[-6.6, -4, 2.2, 3.4], [4.4, -4, 2.2, 3.4]]);
  s += plate(-2.8, 1.6, 5.6, 3.2) + vents(-2.2, 2.1, 4.4, 3, .9) + `<rect x="-2" y="-3.2" width="4" height="2" rx=".7" fill="url(#gx-visor)" stroke="#21140a" stroke-width=".2"/>`;
  // twin gun on the right arm with its ammo feed, rocket pod on the left shoulder
  for (const dx of [-.5, .5]) s += `<rect x="${4.9 + dx - .4}" y="-10" width=".8" height="7" fill="#1a1712"/>`;
  s += `<rect x="4" y="-4" width="2.4" height="3" rx=".4" fill="url(#gx-dark)"/>` + flash(4.9, -10.6, 1.4, .3) + `<path d="M5.6,-2 Q7.6,0 6.4,3.6" fill="none" stroke="#c9a24a" stroke-width=".9" stroke-dasharray=".45 .3"/>`;
  s += `<rect x="-7.4" y="-6.4" width="3.6" height="3.6" rx=".4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>${tubes(-6.6, -5.6, 2, 2, .55, 1.6)}`;
  s += `<line x1="-3" y1="3" x2="-5" y2="7.6" stroke="#2b2418" stroke-width=".25"/>` + stencil(0, .6, "C2", 1.1) + redPulse(3.2, 3.4, .8) + badge(0, -1.4, 2, .5);
  return g(s);
}
function centinela3() {
  let s = shield(11, 12, 0, -1) + shadow("M-8,-5 h16 v14 h-16z", 1.4, 2, .5);
  // four legs: a stable firing platform
  for (const [x, y, b] of [[-5.4, -4, 0], [5.4, -4, .2], [-5.4, 3, .4], [5.4, 3, .6]]) s += `<path d="M${x * .5},${y + 1} L${x},${y + 1}" stroke="#2b2418" stroke-width="1.4"/>` + legPad(x, y, 2.6, 4.6, b);
  s += `<path d="M-5.4,-5 L5.4,-5 L6.6,-1.4 L5.4,5.4 L-5.4,5.4 L-6.6,-1.4 Z" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".4"/><path d="M-6.6,-1.4 L-5.4,-5 L5.4,-5 L6.6,-1.4 Z" fill="#fff" opacity=".2"/>`;
  s += armour([[-4.6, -1.4, 3.4, 5], [1.2, -1.4, 3.4, 5]], "url(#gx-sand)");
  s += `<rect x="-2.6" y="-4.4" width="5.2" height="2.2" rx=".9" fill="#0b0d11"/><rect x="-2.2" y="-4" width="4.4" height="1" rx=".5" fill="url(#gx-visor)"><animate attributeName="opacity" values=".6;1;.6" dur="1.6s" repeatCount="indefinite"/></rect>`;
  // rotary cannon on the right arm, shield emitter on the back
  s += `<rect x="5.2" y="-6" width="3" height="4" rx=".5" fill="url(#gx-dark)"/>` + rot(6.7, -6, `<g>${[-.7, 0, .7].map((dx) => `<rect x="${6.7 + dx - .3}" y="-14" width=".6" height="8" fill="#1a1712"/>`).join("")}</g>`, -3, 3, .12) + flash(6.7, -14.6, 1.6, .2);
  s += `<rect x="-2" y="4.6" width="4" height="2.4" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>` + glow(0, 5.8, 1.2, "gx-cyan", 1.4);
  s += smoke(-6, -5.6, 1) + `<rect x="-7.6" y="-3" width="2.4" height="5" rx=".5" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".3"/>`;
  return g(s + stencil(-1.6, 3.4, "C3", 1) + badge(1.2, 2.4, 3, .5));
}

// ---- Boson (tank)
function ariete2() {
  let s = shadow("M-16,-20 h32 v40 h-32z", 2.6, 3.6, .5);
  s += track(-15, -17, 6, 35, .8) + track(9, -17, 6, 35, .8) + skirt(-16.4, -14, 3, 29) + skirt(13.4, -14, 3, 29);
  for (const x of [-15, 15]) s += puff(x, 19, 1);
  const body = "M-8,-18 L8,-18 L9.6,-14 L9.6,16 L7.4,18.6 L-7.4,18.6 L-9.6,16 L-9.6,-14 Z";
  s += hull(body) + `<path d="M-9.6,-14 L-8,-18 L8,-18 L9.6,-14 Z" fill="#fff" opacity=".2"/>` + era(-8.4, -17.4, 7, false, 2, 1.6);
  s += `<rect x="-9.6" y="-14.4" width="19.2" height="1.6" fill="url(#gx-haz)"/>` + plate(-7.4, 9.4, 14.8, 7.6) + vents(-6.6, 10.2, 13.2, 6, 1.2);
  s += `<path d="M-7,-16.6 h5 M2,-16.6 h5" stroke="#1a1712" stroke-width=".8" stroke-dasharray="1 .4"/>`;
  s += rot(0, 1, `<rect x="-1.2" y="-31" width="2.4" height="26" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><rect x="-1.7" y="-22" width="3.4" height="3" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><rect x="-2.2" y="-32.6" width="4.4" height="2.6" rx=".4" fill="url(#gx-dark)"/><path d="M-2.2,-31.3 h4.4" stroke="#000" stroke-width=".5"/>${flash(0, -33.8, 2.4, 2)}
    <path d="M-7,-4 L-4.4,-7.6 L4.4,-7.6 L7,-4 L7,5.4 L4.4,8.4 L-4.4,8.4 L-7,5.4 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".45"/>${era(-6.6, -3.6, 4)}${era(4.4, -3.6, 4)}
    <circle cx="-2.6" cy="3" r="2" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><rect x="-3" y="-2.4" width=".6" height="4" fill="#1a1712"/>${smoke(-6, -6, 1)}${smoke(6, -6, -1)}
    <rect x="1" y="-1.6" width="4" height="1.6" rx=".4" fill="url(#gx-visor)"/><line x1="4.4" y1="5" x2="7.6" y2="12" stroke="#2b2418" stroke-width=".25"/>`, -16, 16, 7);
  s += jerry(-9, 15.4) + jerry(7, 15.4) + bolts([[-8.6, -11], [8.6, -11], [-8.6, 6], [8.6, 6]]) + scuffs("M-6,-9 l2,1 M5,-5 l1,1.6") + stencil(-6.6, -2, "A-2", 1.6, -90) + redPulse(7, 17, 1.1);
  return g(s + badge(4.6, 12.8, 2, .9));
}
function ariete3() {
  let s = shield(26, 34, 0, -4) + shadow("M-20,-24 h40 v48 h-40z", 3, 4, .5);
  // twin tracks a side, wide stance
  s += track(-20, -20, 4.8, 41, .7) + track(-15, -20, 4.8, 41, .7) + track(10.2, -20, 4.8, 41, .7) + track(15.2, -20, 4.8, 41, .7);
  for (const x of [-18, 18]) s += puff(x, 23, .9);
  const body = "M-6,-25 L6,-25 L10.4,-19 L10.4,19 L8,22 L-8,22 L-10.4,19 L-10.4,-19 Z";
  s += `<path d="${body}" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/><path d="M0,-25 V22" stroke="#6b5634" stroke-width=".5"/><path d="M-10.4,-19 L-6,-25 L0,-25 L0,22 L-8,22 L-10.4,19 Z" fill="#fff" opacity=".13"/>`;
  s += slats(-9.6, 14, 19.2, 7) + aps(-9, -18) + aps(9, -18);
  s += rot(0, 0, `<rect x="-1.8" y="-44" width="3.6" height="36" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".3"/>${coil(0, -42, -12, 2.2)}${glow(0, -44.8, 2.4, "gx-cyan", .5)}
    <path d="M-8,-6 L-5,-10.6 L5,-10.6 L8,-6 L8.6,6 L5,10 L-5,10 L-8.6,6 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/><path d="M0,-10.6 V10" stroke="#6b5634" stroke-width=".4"/>
    ${aps(-7, -6)}${aps(7, -6)}<rect x="-6" y="4" width="4" height="3.4" rx=".5" fill="url(#gx-olive)"/><circle cx="3.4" cy="5" r="1.8" fill="url(#gx-dark)"/><rect x="3" y=".4" width=".8" height="3.6" fill="#1a1712"/>${smoke(-7.4, -9, 1)}${smoke(7.4, -9, -1)}`, -14, 14, 7);
  s += bolts([[-9.6, -15], [9.6, -15], [-9.8, 10], [9.8, 10]]) + stencil(-7.6, 0, "A-3", 1.6, -90) + redPulse(8, 20.6, 1.2);
  return g(s + badge(-5, 15, 3, .9));
}

// ---- Tunnel (artillery)
function lanza2() {
  let s = shadow("M-12,-16 h24 v42 h-24z", 2.6, 3.6, .45);
  for (const [x, y] of [[-10, -10], [10, -10], [-10, 0], [10, 0], [-10, 10], [10, 10], [-10, 18], [10, 18]]) s += tyre(x, y, 4, 7, .55);
  for (const k of [-1, 1]) s += `<path d="M${k * 5},22 L${k * 9.4},30 L${k * 12},29 L${k * 7.4},21 Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35"/>` + bolts([[k * 9.2, 27.4]]);
  s += hull("M-7.6,-17 L7.6,-17 L8.6,-13 L8.6,23 L-8.6,23 L-8.6,-13 Z") + `<rect x="-7" y="-16" width="14" height="4.6" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>`;
  for (const x of [-6, 1.4]) s += `<rect x="${x}" y="-15.2" width="4.6" height="1.6" rx=".3" fill="url(#gx-visor)"/><path d="M${x},-14.4 h4.6 M${x + 1.5},-15.2 v1.6 M${x + 3},-15.2 v1.6" stroke="#1a1712" stroke-width=".18"/>`;
  s += lightbar(-7, -18.4, 14, 6) + `<rect x="-8.6" y="-11" width="17.2" height="1.4" fill="url(#gx-haz)"/>`;
  // armoured turret housing with the autoloader magazine behind, a long barrel with a muzzle brake
  s += `<g><rect x="-.9" y="-44" width="1.8" height="40" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".3"/><rect x="-1.4" y="-30" width="2.8" height="4" rx=".6" fill="url(#gx-olive)"/><rect x="-2" y="-46" width="4" height="2.6" rx=".3" fill="url(#gx-dark)"/><path d="M-2,-45.2 h4 M-2,-44.2 h4" stroke="#000" stroke-width=".35"/>${flash(0, -47, 2.6, 3.5)}
    <rect x="-6.4" y="-6" width="12.8" height="16" rx="1" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".45"/><path d="M-6.4,-6 L6.4,-6 L5,-8 L-5,-8 Z" fill="#fff" opacity=".2"/><rect x="-5" y="10" width="10" height="6" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>${vents(-4.2, 10.8, 8.4, 4, 1.2)}
    ${era(-6.2, -4, 5)}${era(4.2, -4, 5)}<circle cx="3.4" cy="6.4" r="1.6" fill="url(#gx-dark)"/>
    <animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 2.6;0 0" keyTimes="0;.78;.8;1" dur="3.5s" repeatCount="indefinite"/></g>`;
  s += jerry(-8.4, 19) + bolts([[-7.8, -8], [7.8, -8], [-7.8, 20], [7.8, 20]]) + stencil(6.6, 18, "L-2", 1.4, -90) + redPulse(-6.6, 21.6, 1);
  return g(s + badge(0, 21, 2, .8));
}
function lanza3() {
  let s = shadow("M-15,-18 h30 v46 h-30z", 2.8, 3.8, .45);
  s += track(-15, -16, 5.6, 42, .9) + track(9.4, -16, 5.6, 42, .9) + skirt(-15.8, -12, 2.6, 33) + skirt(13.2, -12, 2.6, 33);
  for (const k of [-1, 1]) s += `<path d="M${k * 6},25 L${k * 11},34 L${k * 14},33 L${k * 9},24 Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35"/>`;
  s += hull("M-6,-20 L6,-20 L9.4,-15 L9.4,26 L-9.4,26 L-9.4,-15 Z") + `<path d="M-6,-20 L6,-20 L9.4,-15 L-9.4,-15 Z" fill="#fff" opacity=".2"/>` + smoke(-8, -19, 1) + smoke(8, -19, -1);
  s += `<rect x="-5.6" y="-18.6" width="11.2" height="1.4" rx=".3" fill="url(#gx-visor)"/>`;
  // counter-battery radar on a mast, the targeting laser reaching out
  s += `<g transform="translate(-6 -10)"><rect x="-2" y="-2" width="4" height="4" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>` + spin(0, 0, `<rect x="-4.4" y="-.8" width="8.8" height="1.6" rx=".3" fill="#20262c" stroke="#59d8ff" stroke-opacity=".6" stroke-width=".25"/>`, 2.4) + `</g>`;
  s += `<line x1="-6" y1="-10" x2="-16" y2="-60" stroke="#ff2d2d" stroke-width=".3" opacity=".8"><animate attributeName="opacity" values=".2;.9;.2" dur="1s" repeatCount="indefinite"/></line>`;
  // heavy turret, longer barrel, ammo module behind
  s += `<g><rect x="-1.1" y="-52" width="2.2" height="46" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".3"/><rect x="-1.7" y="-36" width="3.4" height="4" rx=".6" fill="url(#gx-dark)"/><rect x="-2.4" y="-54" width="4.8" height="3" rx=".3" fill="url(#gx-dark)"/><path d="M-2.4,-53 h4.8 M-2.4,-51.9 h4.8" stroke="#000" stroke-width=".35"/>${flash(0, -55.4, 3, 3.5)}
    <path d="M-7.6,-6 L-5,-9 L5,-9 L7.6,-6 L7.6,12 L-7.6,12 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/>${era(-7.2, -5, 6)}${era(5.2, -5, 6)}${aps(-5.6, -7)}${aps(5.6, -7)}
    <animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 3;0 0" keyTimes="0;.78;.8;1" dur="3.5s" repeatCount="indefinite"/></g>`;
  s += `<rect x="-7.4" y="13" width="14.8" height="11" rx=".8" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35"/>${tubes(-5.4, 15, 6, 4, .6, 2.2, true)}`;
  s += bolts([[-8.8, -10], [8.8, -10], [-8.8, 22], [8.8, 22]]) + stencil(-7.8, 6, "L-3", 1.4, -90) + redPulse(7.6, 24.4, 1.1);
  return g(s + badge(4.6, 9.4, 3, .8));
}

// ---- Ancilla (troop carrier)
function bastion2() {
  let s = shadow("M-13,-20 h26 v42 h-26z", 2.6, 3.6, .5);
  for (const [x, y] of [[-11.6, -13], [11.6, -13], [-11.6, -3.6], [11.6, -3.6], [-11.6, 7], [11.6, 7], [-11.6, 16], [11.6, 16]]) s += tyre(x, y, 4.4, 7.6, .45) + hub(x + (x < 0 ? -2.4 : 2.4), y, x < 0 ? -1 : 1);
  const body = "M-6,-21 L6,-21 L9.6,-15 L9.6,19 L7.6,21 L-7.6,21 L-9.6,19 L-9.6,-15 Z";
  s += hull(body) + `<path d="M-9.6,-15 L-6,-21 L6,-21 L9.6,-15 Z" fill="#fff" opacity=".22"/>` + smoke(-8.4, -18, 1) + smoke(8.4, -18, -1);
  s += `<rect x="-5" y="-19.4" width="4" height="1.4" rx=".3" fill="url(#gx-visor)"/><rect x="1" y="-19.4" width="4" height="1.4" rx=".3" fill="url(#gx-visor)"/>` + lightbar(-6, -22.4, 12, 5);
  s += `<rect x="-9.6" y="-14.4" width="19.2" height="1.4" fill="url(#gx-haz)"/>`;
  for (const y of [-8, -1, 6, 13]) s += `<rect x="-10" y="${y}" width="1" height="1.8" fill="#0d0f13"/><rect x="9" y="${y}" width="1" height="1.8" fill="#0d0f13"/>`;
  for (const [x, y] of [[-4, 4], [4, 4], [-4, 11], [4, 11]]) s += `<circle cx="${x}" cy="${y}" r="2" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><path d="M${x - 1.3},${y} H${x + 1.3}" stroke="#1e1f12" stroke-width=".3"/>`;
  s += rot(0, -7, `<circle cx="0" cy="-7" r="3.4" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/><rect x="-.6" y="-17" width="1.2" height="8" fill="#1a1712"/><rect x="1" y="-8.6" width="2" height="1.6" rx=".3" fill="url(#gx-visor)"/>${flash(0, -17.6, 1.4, .4)}`, -30, 30, 5);
  s += `<path d="M-6,16 L6,16 L6,21 L-6,21 Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><path d="M-6,18.5 H6" stroke="#1e1f12" stroke-width=".3"/>`;
  s += jerry(7.4, 12) + bolts([[-9, -10], [9, -10], [-9, 15], [9, 15]]) + stencil(-6.6, 7, "B-2", 1.4, -90) + redPulse(7, 20, 1);
  return g(s + badge(0, -1, 2, .8));
}
function bastion3() {
  let s = shadow("M-16,-24 h32 v50 h-32z", 2.8, 3.8, .5);
  s += track(-15.6, -20, 5.4, 43, .7) + track(10.2, -20, 5.4, 43, .7) + skirt(-16.6, -16, 2.8, 33) + skirt(13.8, -16, 2.8, 33);
  const body = "M-5.6,-25 L5.6,-25 L10.4,-18 L10.4,22 L8,24.6 L-8,24.6 L-10.4,22 L-10.4,-18 Z";
  s += `<path d="${body}" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/><path d="M0,-25 V24.6" stroke="#6b5634" stroke-width=".4"/><path d="M-10.4,-18 L-5.6,-25 L0,-25 L0,24.6 L-8,24.6 L-10.4,22 Z" fill="#fff" opacity=".13"/>`;
  s += slats(-12, -14, 1.4, 30) + slats(10.6, -14, 1.4, 30) + smoke(-9, -22, 1) + smoke(9, -22, -1);
  s += `<path d="M-5.4,-23 L-1,-23.6 L-1,-22 L-5.8,-21.4 Z M5.4,-23 L1,-23.6 L1,-22 L5.8,-21.4 Z" fill="url(#gx-visor)" stroke="#21140a" stroke-width=".25"/>`;
  s += rot(0, -8, `<rect x="-.9" y="-25" width="1.8" height="14" fill="url(#gx-ti)"/><path d="M-5,-10 L-3.4,-13 L3.4,-13 L5,-10 L5,-4 L-5,-4 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/>${aps(-3.8, -11.4)}${aps(3.8, -11.4)}<rect x="1.4" y="-8" width="2.4" height="2" rx=".3" fill="url(#gx-visor)"/>${flash(0, -25.6, 1.8, .6)}`, -30, 30, 6);
  for (const [x, y] of [[-4.6, 1], [4.6, 1], [-4.6, 8], [4.6, 8]]) s += `<circle cx="${x}" cy="${y}" r="2.2" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><path d="M${x - 1.4},${y} H${x + 1.4}" stroke="#1e1f12" stroke-width=".3"/>`;
  // the medical module at the back, repairing the crew
  s += `<rect x="-6.6" y="14" width="13.2" height="9" rx=".8" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/>` + glow(0, 18.5, 2.6, "gx-heal", 1.2) + `<path d="M-1.4,18.5 h2.8 M0,17.1 v2.8" stroke="#fff" stroke-width=".55"/>`;
  s += bolts([[-9.8, -14], [9.8, -14], [-9.8, 12], [9.8, 12]]) + stencil(-7.2, 3, "B-3", 1.4, -90) + redPulse(8, 23, 1.1);
  return g(s + badge(0, 11.4, 3, .8));
}

/* ================= harvesting evolutions, redrawn ================= */
const cone = (x, y, len, w, tip = false) => `<path d="M${x - w},${y} L${x},${y - len} L${x + w},${y} Z" fill="url(#${tip ? "gx-ti" : "gx-olive"})" stroke="#1c1f25" stroke-width=".35"/>` + Array.from({ length: 5 }, (_, i) => `<line x1="${x - w * (1 - i * .18)}" y1="${y - 1 - i * len / 6}" x2="${x + w * (1 - i * .18) - .6}" y2="${y - i * len / 6}" stroke="#1c1f25" stroke-width=".45"><animate attributeName="opacity" values="1;.2;1" dur=".3s" begin="${i * .05}s" repeatCount="indefinite"/></line>`).join("") + (tip ? `<path d="M${x - w * .3},${y - len * .78} L${x},${y - len} L${x + w * .3},${y - len * .78} Z" fill="#bff3ff"/>` + glow(x, y - len, 1.3, "gx-cyan", .4) : "");
const conveyor = (x, y0, y1, w) => `<rect x="${x - w / 2}" y="${y0}" width="${w}" height="${y1 - y0}" rx=".4" fill="#1a1712" stroke="#2b2418" stroke-width=".3"/><line x1="${x}" y1="${y0 + .4}" x2="${x}" y2="${y1 - .4}" stroke="#4b5059" stroke-width="${w - .8}" stroke-dasharray=".6 .8"><animate attributeName="stroke-dashoffset" from="0" to="1.4" dur=".4s" repeatCount="indefinite"/></line>` + Array.from({ length: Math.floor((y1 - y0) / 3) }, (_, i) => `<rect x="${x - w * .28}" y="${y0 + 1 + i * 3}" width="${w * .56}" height="1.2" fill="#b59a68"><animate attributeName="y" values="${y0 + 1 + i * 3};${y0 + 4 + i * 3}" dur=".9s" repeatCount="indefinite"/></rect>`).join("");
const cabin = (x, y, w, hh) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="1" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/><rect x="${x + .6}" y="${y + .6}" width="${w - 1.2}" height="${hh * .38}" rx=".4" fill="url(#gx-visor)"/><path d="M${x + .6},${y + .6 + hh * .19} h${w - 1.2}" stroke="#1a1712" stroke-width=".2"/>` + Array.from({ length: 3 }, (_, i) => `<path d="M${x + .6 + (i + 1) * (w - 1.2) / 4},${y + .6} v${hh * .38}" stroke="#1a1712" stroke-width=".18"/>`).join("");

// ---- Perforadora
function perforadora2() {
  let s = shadow("M-19,-18 h38 v40 h-38z M-10,-36 h20 v18 h-20z", 2.4, 3.4, .45);
  s += `<path d="M-12,-17 L-20,-46 L-2,-46 L-5,-17 Z M12,-17 L20,-46 L2,-46 L5,-17 Z" fill="url(#gx-beam)" opacity=".7"/>`;
  s += track(-19, -17, 6, 38, .7) + track(13, -17, 6, 38, .7) + skirt(-20, -12, 2.6, 28) + skirt(17.4, -12, 2.6, 28);
  s += cone(-5, -18, 17, 4.2) + cone(5, -18, 17, 4.2) + `<rect x="-11" y="-20" width="22" height="3.6" rx=".6" fill="url(#gx-dark)"/>`;
  for (const x of [-9.6, 9.6]) s += `<circle cx="${x}" cy="-20.6" r=".8" fill="#59d8ff"/><path d="M${x},-21 l${x > 0 ? 2 : -2},-4" stroke="#bff3ff" stroke-width=".3" stroke-dasharray=".4 .4" opacity=".8"/>`;
  s += hull("M-12,-16 L12,-16 L13,-13 L13,18 L10,21 L-10,21 L-13,18 L-13,-13 Z") + `<rect x="-13" y="-13" width="26" height="2.2" fill="url(#gx-haz)"/>`;
  s += cabin(-11.4, -10, 9, 9) + rollbar(-11, -11, 9, 3) + lightbar(-11, -17.6, 22, 8);
  s += conveyor(5, -10, 7, 3.6) + `<rect x="1.4" y="7" width="10.4" height="11" rx=".6" fill="#1a1712" stroke="#2b2418" stroke-width=".35"/>` + heap(1.4, 7, 10.4, 11, ["#d9d4cc", "#c9864f", "#9fb8c8"]);
  s += plate(-11.4, 2, 10, 13) + vents(-10.6, 3, 8.4, 7, 1.6) + jerry(-12, 16) + bolts([[-12.4, -6], [12.4, -6], [-12.4, 14], [12.4, 14]]) + stencil(-6, 0, "P-2", 1.6) + redPulse(10, 19.6, 1.1);
  return g(s + badge(-6.4, 16.6, 2, 1));
}
function perforadora3() {
  let s = shadow("M-24,-22 h48 v50 h-48z M-18,-40 h36 v18 h-36z", 2.8, 3.8, .45);
  s += `<path d="M-16,-22 L-26,-54 L26,-54 L16,-22 Z" fill="url(#gx-beam)" opacity=".5"/>`;
  s += track(-24, -20, 5, 46, .8) + track(-18.6, -20, 5, 46, .8) + track(13.6, -20, 5, 46, .8) + track(19, -20, 5, 46, .8);
  // the cutting drum: a wide rotor of teeth across the front, diamond-tipped
  s += `<rect x="-19" y="-40" width="38" height="11" rx="4" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".5"/>`;
  s += `<line x1="-18" y1="-34.5" x2="18" y2="-34.5" stroke="#2a2f38" stroke-width="9" stroke-dasharray="1.2 1.6"><animate attributeName="stroke-dashoffset" from="0" to="2.8" dur=".18s" repeatCount="indefinite"/></line>`;
  for (let x = -17; x <= 17; x += 3.4) s += `<path d="M${x - .8},-40 L${x},-42.4 L${x + .8},-40 Z" fill="#bff3ff"/>`;
  s += glow(-12, -42, 1.4, "gx-cyan", .3) + glow(12, -42, 1.4, "gx-cyan", .35) + `<rect x="-21" y="-39" width="3" height="9" rx=".8" fill="url(#gx-amber)"/><rect x="18" y="-39" width="3" height="9" rx=".8" fill="url(#gx-amber)"/>`;
  for (let i = 0; i < 6; i++) s += `<circle cx="${-14 + i * 5.6}" cy="-28" r="1.6" fill="#c9b48a" opacity=".4" filter="url(#gx-blur)"><animate attributeName="r" values="1;3.4;1" dur=".7s" begin="${i * .1}s" repeatCount="indefinite"/></circle>`;
  s += `<path d="M-13,-28 L13,-28 L13.6,26 L-13.6,26 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/><rect x="-13" y="-28" width="26" height="2" fill="url(#gx-haz)"/>`;
  s += conveyor(0, -26, 8, 5) + `<rect x="-12" y="8" width="24" height="16" rx=".8" fill="#1a1712" stroke="#2b2418" stroke-width=".4"/>` + heap(-12, 8, 24, 16, ["#d9d4cc", "#c9864f", "#9fb8c8", "#b59a68"]);
  s += `<g transform="translate(-12.6 -24)">${cabin(0, 0, 8, 10)}</g>` + slats(-13.4, -25, 1.4, 12);
  for (const [x, y] of [[8, -20], [8, -12]]) s += `<circle cx="${x}" cy="${y}" r="3" fill="#1a1712" stroke="url(#gx-olive)" stroke-width="1"/>` + spin(x, y, `<path d="M${x - 2.4},${y} H${x + 2.4} M${x},${y - 2.4} V${y + 2.4}" stroke="#8a7a58" stroke-width=".6"/>`, .4);
  s += bolts([[-12.6, -2], [12.6, -2], [-12.8, 22], [12.8, 22]]) + stencil(0, 3, "P-3", 1.8) + redPulse(11, 24.6, 1.2);
  return g(s + badge(-6, -3, 3, 1));
}

// ---- Taladro (deep drill)
function taladro2() {
  let s = shadow("M-18,-18 h36 v36 h-36z", 2.6, 3.6, .45);
  for (let i = 0; i < 3; i++) s += `<circle cx="0" cy="0" r="8" fill="none" stroke="#59d8ff" stroke-width=".8"><animate attributeName="r" values="8;36" dur="2.4s" begin="${i * .8}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".8;0" dur="2.4s" begin="${i * .8}s" repeatCount="indefinite"/></circle>`;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6, x = Math.cos(a), y = Math.sin(a); s += `<line x1="${x * 13}" y1="${y * 13}" x2="${x * 27}" y2="${y * 27}" stroke="#2b2418" stroke-width="3.2"/><line x1="${x * 13}" y1="${y * 13}" x2="${x * 27}" y2="${y * 27}" stroke="#9a8a6a" stroke-width="1.4"/><rect x="${x * 27 - 3.4}" y="${y * 27 - 3.4}" width="6.8" height="6.8" rx="1" fill="url(#gx-olive)" stroke="#000" stroke-width=".4"/><rect x="${x * 27 - 1.6}" y="${y * 27 - 1.6}" width="3.2" height="3.2" fill="url(#gx-haz)"/>`; }
  s += `<path d="M-9,-16 L9,-16 L16,-6 L16,6 L9,16 L-9,16 L-16,6 L-16,-6 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/>`;
  s += `<rect x="-8" y="-8" width="16" height="16" fill="url(#gx-dark)" stroke="#000" stroke-width=".4"/><path d="M-8,-8 L8,8 M8,-8 L-8,8 M-8,0 H8 M0,-8 V8" stroke="#ff9f2e" stroke-width=".7"/>`;
  s += `<circle cx="0" cy="0" r="3.4" fill="#0a1a22"/><circle cx="0" cy="0" r="2.6" fill="url(#gx-cyan)"><animate attributeName="r" values="1.8;3.2;1.8" dur=".8s" repeatCount="indefinite"/></circle>`;
  // two cooling towers and their pipes
  for (const k of [-1, 1]) s += `<circle cx="${k * 11}" cy="-9" r="3.6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".4"/><circle cx="${k * 11}" cy="-9" r="2.2" fill="#1a1712"/>` + puff(k * 11, -9, 1.3) + `<path d="M${k * 8},-6 Q${k * 9},-2 ${k * 8},2" fill="none" stroke="#59d8ff" stroke-width=".9"/>`;
  s += `<g transform="translate(-14 9)">${cabin(0, 0, 9, 5)}</g><rect x="5" y="9" width="9" height="5" rx=".8" fill="url(#gx-dark)"/>${vents(6, 9.6, 7, 3, 1.3)}`;
  s += sandbags(-10, 16, 7) + bolts([[-14, -4], [14, -4], [-14, 4], [14, 4]]) + stencil(0, 12, "T-2", 1.6) + redPulse(14, 12, 1.1);
  return g(s + badge(0, -12.4, 2, 1));
}
function taladro3() {
  // the Mk II rig grown into a heavy plasma bore: square armoured deck, eight outriggers, the plasma core
  // sealed in an armoured housing under a lattice derrick, radiator banks, coolant lines, a crew cabin
  let s = shadow("M-22,-22 h44 v44 h-44z", 2.8, 3.8, .45);
  for (let i = 0; i < 3; i++) s += `<circle r="10" fill="none" stroke="#ffb347" stroke-width=".9"><animate attributeName="r" values="10;42" dur="2.2s" begin="${i * .73}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".8;0" dur="2.2s" begin="${i * .73}s" repeatCount="indefinite"/></circle>`;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8, x = Math.cos(a), y = Math.sin(a); s += `<line x1="${(x * 16).toFixed(2)}" y1="${(y * 16).toFixed(2)}" x2="${(x * 31).toFixed(2)}" y2="${(y * 31).toFixed(2)}" stroke="#2b2418" stroke-width="3.6"/><line x1="${(x * 16).toFixed(2)}" y1="${(y * 16).toFixed(2)}" x2="${(x * 31).toFixed(2)}" y2="${(y * 31).toFixed(2)}" stroke="#9a8a6a" stroke-width="1.6"/><rect x="${(x * 31 - 3.6).toFixed(2)}" y="${(y * 31 - 3.6).toFixed(2)}" width="7.2" height="7.2" rx="1" fill="url(#gx-olive)" stroke="#000" stroke-width=".4"/><rect x="${(x * 31 - 1.8).toFixed(2)}" y="${(y * 31 - 1.8).toFixed(2)}" width="3.6" height="3.6" fill="url(#gx-haz)"/>`; }
  s += `<path d="M-15,-20 L15,-20 L20,-15 L20,15 L15,20 L-15,20 L-20,15 L-20,-15 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".6"/><path d="M-20,-15 L-15,-20 L15,-20 L20,-15 Z" fill="#fff" opacity=".2"/><rect x="-20" y="-16" width="40" height="1.8" fill="url(#gx-haz)"/>`;
  // radiator banks on both flanks
  for (const k of [-1, 1]) s += `<rect x="${k > 0 ? 13 : -18}" y="-11" width="5" height="18" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35"/>` + Array.from({ length: 8 }, (_, i) => `<rect x="${k > 0 ? 13.6 : -17.4}" y="${-10 + i * 2.2}" width="3.8" height=".9" fill="#1e1f12" opacity=".7"/>`).join("") + `<path d="M${k * 11},-8 L${k * 13},-8 M${k * 11},4 L${k * 13},4" stroke="#59d8ff" stroke-width="1"/>`;
  // the armoured bore housing with the lattice derrick over it and the plasma glow showing through
  s += `<rect x="-10" y="-10" width="20" height="20" rx="1" fill="url(#gx-dark)" stroke="#000" stroke-width=".5"/>` + glow(0, 0, 9, "gx-violet", 1.1);
  s += `<path d="M-10,-10 L10,10 M10,-10 L-10,10 M-10,0 H10 M0,-10 V10" stroke="#ff9f2e" stroke-width=".9"/><rect x="-5" y="-5" width="10" height="10" fill="url(#gx-ti)" stroke="#000" stroke-width=".35"/>`;
  s += `<circle r="3.2" fill="#1a0e22"/><circle r="2.4" fill="#f3e6ff"><animate attributeName="r" values="1.6;3;1.6" dur=".6s" repeatCount="indefinite"/></circle>`;
  s += bolts([[-8.6, -8.6], [8.6, -8.6], [-8.6, 8.6], [8.6, 8.6]]);
  s += `<g transform="translate(-17 12.4)">${cabin(0, 0, 11, 6)}</g><rect x="5" y="12.4" width="12" height="6" rx=".8" fill="url(#gx-dark)"/>${vents(6, 13, 10, 3, 1.5)}`;
  for (const x of [-11, 11]) s += `<circle cx="${x}" cy="-15" r="2" fill="#1a1712" stroke="#6b5634" stroke-width=".4"/>` + puff(x, -15, 1.2);
  s += sandbags(-14, 20.4, 9) + stencil(0, -12.2, "T-3", 1.6) + redPulse(18, 18, 1.2);
  return g(s + badge(13, 15, 3, 1));
}

// ---- Segadora (harvester)
function segadora2() {
  let s = shadow("M-28,-28 h56 v14 h-56z M-13,-14 h26 v38 h-26z", 2.4, 3.4, .4);
  for (const [x, y] of [[-14, -6], [14, -6], [-14, 4], [14, 4], [-14, 14], [14, 14], [-14, 22], [14, 22]]) s += tyre(x, y, 5, 8.4, .45);
  for (const y of [-27, -20.6]) s += `<rect x="-28" y="${y}" width="56" height="6.4" rx="2" fill="url(#gx-dark)" stroke="#000" stroke-width=".4"/><line x1="-27" y1="${y + 3.2}" x2="27" y2="${y + 3.2}" stroke="#c9d26a" stroke-width="4.4" stroke-dasharray=".8 1.6" opacity=".85"><animate attributeName="stroke-dashoffset" from="0" to="-2.4" dur=".25s" repeatCount="indefinite"/></line>`;
  s += `<rect x="-29" y="-27.6" width="3" height="14" rx=".8" fill="url(#gx-amber)"/><rect x="26" y="-27.6" width="3" height="14" rx=".8" fill="url(#gx-amber)"/><rect x="-28" y="-27.6" width="56" height="1.6" fill="url(#gx-haz)"/>`;
  s += hull("M-10,-14 L10,-14 L12,-11 L12,24 L9,27 L-9,27 L-12,24 L-12,-11 Z");
  s += `<g transform="translate(-6 -12)">${cabin(0, 0, 12, 7)}</g>` + rollbar(-6, -13, 12, 2.6) + lightbar(-8, -15.6, 16, 6);
  s += `<circle cx="0" cy="9" r="9" fill="#20251a" stroke="url(#gx-olive)" stroke-width="1.6"/><circle cx="0" cy="9" r="7.2" fill="#9fbf4a"/>`;
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 1 + (i % 4) * 1.6; s += `<circle cx="${(Math.cos(a) * r).toFixed(2)}" cy="${(9 + Math.sin(a) * r).toFixed(2)}" r=".6" fill="#e2ec8a"/>`; }
  // unloading auger swung out to the side
  s += `<path d="M-9,9 L-24,2" stroke="url(#gx-olive)" stroke-width="2.2" stroke-linecap="round"/><circle cx="-24" cy="2" r="1.6" fill="#9fbf4a" opacity=".8"><animate attributeName="opacity" values="0;.9;0" dur=".6s" repeatCount="indefinite"/></circle>`;
  s += jerry(-11, 22) + jerry(9, 22) + bolts([[-11, -8], [11, -8], [-11, 20], [11, 20]]) + stencil(0, 23, "S-2", 1.6) + redPulse(10, 25.6, 1.1);
  return g(s + badge(8, 0, 2, .9));
}
function segadora3() {
  let s = shadow("M-34,-34 h68 v16 h-68z M-16,-18 h32 v46 h-32z", 2.6, 3.6, .4);
  s += track(-17.6, -16, 5.6, 44, .7) + track(12, -16, 5.6, 44, .7) + skirt(-18.6, -12, 2.6, 34) + skirt(16, -12, 2.6, 34);
  for (const y of [-34, -27.6, -21.2]) s += `<rect x="-34" y="${y}" width="68" height="6.4" rx="2" fill="url(#gx-ti)" stroke="#000" stroke-width=".4"/><line x1="-33" y1="${y + 3.2}" x2="33" y2="${y + 3.2}" stroke="#c9d26a" stroke-width="4.4" stroke-dasharray=".8 1.6" opacity=".85"><animate attributeName="stroke-dashoffset" from="0" to="-2.4" dur=".2s" repeatCount="indefinite"/></line>`;
  s += `<rect x="-35" y="-34.6" width="3" height="20" rx=".8" fill="url(#gx-amber)"/><rect x="32" y="-34.6" width="3" height="20" rx=".8" fill="url(#gx-amber)"/>`;
  s += `<path d="M-12,-15 L12,-15 L13,28 L-13,28 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/>` + `<g transform="translate(-7 -13)">${cabin(0, 0, 14, 7)}</g>`;
  // the mobile greenhouse: a hex-panelled dome over the crop tank, glowing
  s += `<circle cx="0" cy="10" r="11.4" fill="#20251a" stroke="url(#gx-olive)" stroke-width="1.4"/><circle cx="0" cy="10" r="10" fill="#7fae3a"/>`;
  for (let i = 0; i < 18; i++) { const a = i * 2.39, r = 1.4 + (i % 5) * 1.8; s += `<circle cx="${(Math.cos(a) * r).toFixed(2)}" cy="${(10 + Math.sin(a) * r).toFixed(2)}" r=".9" fill="#c9e06a"/>`; }
  s += `<circle cx="0" cy="10" r="10" fill="url(#gx-glass)" opacity=".3"/>`;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; s += `<line x1="0" y1="10" x2="${(Math.cos(a) * 10).toFixed(2)}" y2="${(10 + Math.sin(a) * 10).toFixed(2)}" stroke="#bff3ff" stroke-width=".35" opacity=".8"/>`; }
  s += `<circle cx="0" cy="10" r="5" fill="none" stroke="#bff3ff" stroke-width=".35" opacity=".8"/>` + glow(0, 10, 6, "gx-heal", 2.2);
  s += `<path d="M-12,10 L-30,4" stroke="url(#gx-olive)" stroke-width="2.4" stroke-linecap="round"/>` + bolts([[-12, -4], [12, -4], [-12, 24], [12, 24]]) + stencil(0, 25.4, "S-3", 1.6) + redPulse(11, 26.6, 1.2);
  return g(s + badge(9, -6, 3, .9));
}

// ---- Autómata (unmanned worker)
function automata2() {
  let s = shadow("M-10,-7 h20 v16 h-20z", 1.8, 2.4, .5);
  for (const x of [-10.2, 6.4]) s += `<rect x="${x}" y="-7" width="3.8" height="15" rx="1.3" fill="#1a1712"/><line x1="${x + 1.9}" y1="-6.6" x2="${x + 1.9}" y2="7.6" stroke="#5a5040" stroke-width="3.2" stroke-dasharray=".55 .65"><animate attributeName="stroke-dashoffset" from="0" to="-1.2" dur=".45s" repeatCount="indefinite"/></line>` + skirt(x + (x < 0 ? -.6 : 1.6), -4, 2.8, 9);
  // right: a heavy gripper claw; left: a welding torch with its hose
  s += `<path d="M5.4,-3 L7.6,-8.4" stroke="url(#gx-olive)" stroke-width="1.8" stroke-linecap="round"/><path d="M6.4,-9 L8.8,-9 L9.6,-12 L8.6,-11.4 L8,-9.8 L7.2,-9.8 L6.6,-11.4 L5.6,-12 Z" fill="url(#gx-dark)" stroke="#000" stroke-width=".25"/>`;
  s += `<path d="M-5.4,-3 L-7.4,-8.4" stroke="url(#gx-olive)" stroke-width="1.8" stroke-linecap="round"/><rect x="-8.6" y="-10.6" width="2.4" height="2.8" rx=".4" fill="url(#gx-dark)"/><circle cx="-7.4" cy="-11.4" r="1.8" fill="url(#gx-fire)"><animate attributeName="r" values=".6;2.2;.6" dur=".25s" repeatCount="indefinite"/></circle><path d="M-7,-6 Q-10,-2 -7,3" fill="none" stroke="#2b2418" stroke-width=".5"/>`;
  for (const x of [-5.6, 5.6]) s += `<rect x="${x - .5}" y="-5" width="1" height="3" rx=".4" fill="url(#gx-amber)"/>`;
  const body = "M-5.4,-5.4 L5.4,-5.4 L6.2,-3.2 L6.2,6 L4.6,7.6 L-4.6,7.6 L-6.2,6 L-6.2,-3.2 Z";
  s += `<path d="${body}" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".45"/><path d="M-6.2,-3.2 L-5.4,-5.4 L5.4,-5.4 L6.2,-3.2 Z" fill="#fff" opacity=".18"/>`;
  s += `<rect x="-3.8" y="2.6" width="7.6" height="4.2" rx=".5" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>${vents(-3.2, 3.1, 6.4, 3, 1.1)}` + rollbar(-4.6, -2.4, 9.2, 2.4);
  s += `<rect x="-2.4" y="-4.6" width="4.8" height="3.2" rx=".8" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/><rect x="-2" y="-4.2" width="4" height="1" rx=".5" fill="#0b0d11"/><rect x="-1.8" y="-4.1" width="1.2" height=".8" rx=".3" fill="#ff9f2e"><animate attributeName="x" values="-1.8;.6;-1.8" dur="2s" repeatCount="indefinite"/></rect>`;
  s += `<rect x="4.4" y="-1" width="2" height="5" rx=".3" fill="url(#gx-dark)"/>${[0, 1.6, 3.2].map((d) => `<rect x="4.8" y="${-.4 + d}" width="1.2" height=".9" fill="#8a919c"/>`).join("")}`;
  for (const x of [-8.3, 8.3]) s += `<ellipse cx="${x}" cy="9.4" rx=".8" ry="1.6" fill="url(#gx-fire)"><animate attributeName="ry" values="1;2;1" dur=".3s" repeatCount="indefinite"/></ellipse>`;
  s += stencil(0, 1.8, "07", 1.7) + redPulse(4.6, 7, .9);
  return g(s + badge(-3.2, 5.6, 2, .6));
}
function automata3() {
  let s = shadow("M-12,-9 h24 v20 h-24z", 2, 2.6, .5);
  // four independent track pods
  for (const [x, y] of [[-12, -9], [8, -9], [-12, 2], [8, 2]]) s += `<rect x="${x}" y="${y}" width="4" height="8" rx="1.4" fill="#1a1712"/><line x1="${x + 2}" y1="${y + .4}" x2="${x + 2}" y2="${y + 7.6}" stroke="#5a5040" stroke-width="3.4" stroke-dasharray=".55 .65"><animate attributeName="stroke-dashoffset" from="0" to="-1.2" dur=".4s" repeatCount="indefinite"/></line><path d="M${x + (x < 0 ? 4 : 0)},${y + 4} L${x < 0 ? -6 : 6},${y + 4}" stroke="#2b2418" stroke-width="1.2"/>`;
  const body = "M-6,-7 L6,-7 L7.2,-4 L7.2,7.6 L5.4,9.4 L-5.4,9.4 L-7.2,7.6 L-7.2,-4 Z";
  s += `<path d="${body}" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".45"/><path d="M-7.2,-4 L-6,-7 L6,-7 L7.2,-4 Z" fill="#fff" opacity=".2"/>` + armour([[-6.4, -2, 3, 6], [3.4, -2, 3, 6]], "url(#gx-sand)");
  // the crane arm: two segments reaching out front, a repair beam at its end
  s += rot(0, -4, `<path d="M0,-4 L4.4,-10 L1.4,-15" fill="none" stroke="#2b2418" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M0,-4 L4.4,-10 L1.4,-15" fill="none" stroke="url(#gx-amber)" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="4.4" cy="-10" r="1.1" fill="url(#gx-dark)"/><rect x="0" y="-17.4" width="2.8" height="2.6" rx=".5" fill="url(#gx-dark)"/>${glow(1.4, -18.4, 2.2, "gx-heal", .6)}<path d="M1.4,-18 L-.6,-22 M1.4,-18 L3.4,-22" stroke="#7dffb1" stroke-width=".35" opacity=".8"><animate attributeName="opacity" values=".2;1;.2" dur=".5s" repeatCount="indefinite"/></path>`, -25, 25, 4);
  s += `<rect x="-2.6" y="-6.4" width="5.2" height="3" rx=".8" fill="#0b0d11"/><rect x="-2.2" y="-5.8" width="4.4" height="1" rx=".5" fill="url(#gx-visor)"/>`;
  s += `<line x1="-5" y1="6" x2="-5" y2="-2" stroke="#2b2418" stroke-width=".4"/>` + spin(-5, -2.4, `<circle cx="-5" cy="-2.4" r="1.2" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".25"/><rect x="-5.4" y="-3.8" width=".8" height="1" fill="#1a1712"/>`, 2);
  s += `<circle cx="2.6" cy="5.6" r="2" fill="#1a1712" stroke="#2dff7a" stroke-width=".5"/><path d="M1.6,5.6 h2 M2.6,4.6 v2" stroke="#2dff7a" stroke-width=".45"/>`;
  return `<g transform="scale(1.25)">${s + stencil(-2, 7.6, "07", 1.4) + badge(-3, 3.4, 3, .6)}</g>`;
}

/* ================= defences, redrawn ================= */
const oct = (r, fill = "#2a2d33") => { const q = r * .42; return `<path d="M${-r},${-q} L${-q},${-r} L${q},${-r} L${r},${-q} L${r},${q} L${q},${r} L${-q},${r} L${-r},${q} Z" fill="${fill}" stroke="#14161a" stroke-width=".6"/><path d="M${-r},${-q} L${-q},${-r} L${q},${-r} L${r},${-q} L${r},${q} L${q},${r} L${-q},${r} L${-r},${q} Z" fill="url(#gx-plate)"/>`; };
const ringBags = (r, n) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; return `<rect x="${(x - 1.6).toFixed(2)}" y="${(y - 1.2).toFixed(2)}" width="3.2" height="2.4" rx="1" fill="#b59a68" stroke="#5a4a2c" stroke-width=".3" transform="rotate(${(a * 180 / Math.PI + 90).toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})"/>`; }).join("");
const blastWall = (r, n) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; return `<rect x="${(x - 2).toFixed(2)}" y="${(y - 1.3).toFixed(2)}" width="4" height="2.6" rx=".3" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".3" transform="rotate(${(a * 180 / Math.PI + 90).toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})"/>`; }).join("");

function torreta2() {
  let s = shadow("M-12,-12 h24 v24 h-24z", 2.4, 3.4, .5) + oct(12) + ringBags(13.6, 22);
  s += rot(0, 0, `${[-2.6, 0, 2.6].map((x) => `<rect x="${x - .7}" y="-21" width="1.4" height="15" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".25"/><rect x="${x - 1}" y="-21.6" width="2" height="1.6" rx=".3" fill="url(#gx-dark)"/>${flash(x, -22.6, 1.4, .7 + x * .03)}`).join("")}
    <path d="M-6.6,-4 L-4,-7.4 L4,-7.4 L6.6,-4 L6.6,5 L4,7.6 L-4,7.6 L-6.6,5 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".45"/>${era(-6.2, -3.6, 4)}${era(4.2, -3.6, 4)}
    <rect x="-2.6" y="-1.6" width="5.2" height="2" rx=".5" fill="url(#gx-visor)"/><rect x="-5" y="3.4" width="4" height="3" rx=".5" fill="url(#gx-olive)"/>${smoke(-6, -6.6, 1)}${smoke(6, -6.6, -1)}`, -40, 40, 6);
  return g(s + bolts([[-9, -9], [9, -9], [-9, 9], [9, 9]]) + redPulse(9.4, 9.4, 1) + badge(-8.2, 7, 2, .9));
}
function torreta3() {
  let s = shadow("M-16,-16 h32 v32 h-32z", 2.6, 3.6, .5) + oct(16, "#3a3936") + blastWall(17.6, 24);
  s += `<path d="M-11,-4 L-4,-11 L4,-11 L11,-4 L11,4 L4,11 L-4,11 L-11,4 Z" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".5"/>` + seam("M-9,-4 L-4,-9 L4,-9 L9,-4", .3, 2.6);
  s += rot(0, 0, `${[-3, 0, 3].map((x) => `<rect x="${x - .8}" y="-27" width="1.6" height="20" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".25"/>${flash(x, -27.8, 1.6, .6 + x * .03)}`).join("")}
    <path d="M-8,-5 L-5,-9 L5,-9 L8,-5 L8,6 L5,9 L-5,9 L-8,6 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".5"/><path d="M0,-9 V9" stroke="#6b5634" stroke-width=".4"/>${aps(-6.4, -6)}${aps(6.4, -6)}
    <rect x="2" y="1" width="7" height="6" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3" transform="rotate(12 5.5 4)"/>${tubes(3.4, 2.4, 3, 2, .6, 2, true)}<rect x="-2.6" y="-2" width="5.2" height="2" rx=".5" fill="url(#gx-visor)"/>`, -40, 40, 6);
  return g(s + redPulse(12, 12, 1.2) + badge(-9, 9, 3, 1));
}

function escudo2() {
  let s = shield(32) + shadow("M-12,-12 h24 v24 h-24z", 2.4, 3.4, .5) + oct(10.4);
  const P = [[0, -10], [8.7, 5], [-8.7, 5]];
  s += P.map(([x, y], i) => `<path d="M${x},${y} L${P[(i + 1) % 3][0]},${P[(i + 1) % 3][1]}" stroke="#59d8ff" stroke-width=".6" opacity=".8"><animate attributeName="opacity" values=".3;1;.3" dur=".8s" begin="${i * .25}s" repeatCount="indefinite"/></path>`).join("");
  for (const [x, y] of P) s += `<circle cx="${x}" cy="${y}" r="2.8" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35"/>` + glow(x, y, 2, "gx-cyan", 1.2);
  s += `<path d="M0,-4.6 L4,-2.3 L4,2.3 L0,4.6 L-4,2.3 L-4,-2.3 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/>` + glow(0, 0, 3, "gx-cyan", 1.6);
  for (let i = 0; i < 3; i++) s += `<circle r="4" fill="none" stroke="#9fe9ff" stroke-width=".35"><animate attributeName="r" values="4;32" dur="3s" begin="${i}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0" dur="3s" begin="${i}s" repeatCount="indefinite"/></circle>`;
  s += jerry(-11, 7) + jerry(9, 7);
  return g(s + badge(0, 8.6, 2, .8));
}
function escudo3() {
  let s = shield(40) + shield(30) + shadow("M-15,-15 h30 v30 h-30z", 2.6, 3.6, .5) + oct(14, "#3a3936");
  s += `<path d="M0,-12 L10.4,-6 L10.4,6 L0,12 L-10.4,6 L-10.4,-6 Z" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".5"/>`;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2, x = Math.cos(a) * 12.6, y = Math.sin(a) * 12.6; s += `<line x1="0" y1="0" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" stroke="#59d8ff" stroke-width=".5" opacity=".7"/><rect x="${(x - 1.6).toFixed(2)}" y="${(y - 1.6).toFixed(2)}" width="3.2" height="3.2" rx=".4" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".3"/>` + glow(x, y, 1.4, "gx-cyan", .9 + i * .1); }
  s += spin(0, 0, `<circle r="6.4" fill="none" stroke="#bff3ff" stroke-width=".8" stroke-dasharray="2 1.2"/>`, 3) + glow(0, 0, 5, "gx-cyan", 1) + `<circle r="1.6" fill="#e9fdff"/>`;
  for (let i = 0; i < 3; i++) s += `<circle r="5" fill="none" stroke="#9fe9ff" stroke-width=".4"><animate attributeName="r" values="5;40" dur="2.6s" begin="${i * .86}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".8;0" dur="2.6s" begin="${i * .86}s" repeatCount="indefinite"/></circle>`;
  return g(s + badge(0, 9, 3, .8));
}

function muro2(w = 34) {
  let s = shadow(`M${-w / 2},-5 h${w} v10 h${-w}z`, 1.6, 2.4, .5);
  for (const x of [-w / 2 + 2, -4, 8]) s += `<path d="M${x},4 L${x + 2},8.6 L${x + 6},8.6 L${x + 8},4 Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>`;
  s += `<rect x="${-w / 2}" y="-4.6" width="${w}" height="9" rx=".6" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".45"/><rect x="${-w / 2}" y="-4.6" width="${w}" height="2" fill="#fff" opacity=".2"/>`;
  for (let x = -w / 2 + 1; x < w / 2 - 4; x += 5.6) s += plate(x, -3.6, 4.8, 7) + bolts([[x + .6, -3], [x + 4.2, -3], [x + .6, 2.8], [x + 4.2, 2.8]]) + `<rect x="${x + 1.6}" y="-.4" width="1.6" height=".8" fill="#0b0b0a"/>`;
  s += sandbags(-w / 2, -7, Math.floor(w / 3.2));
  return g(s + `<rect x="${-w / 2}" y="3.6" width="${w}" height="1" fill="url(#gx-haz)"/>` + badge(w / 2 - 2.4, 0, 2, .7));
}
function muro3(w = 36) {
  let s = shadow(`M${-w / 2},-6 h${w} v12 h${-w}z`, 1.8, 2.6, .5);
  for (let i = 0; i < 4; i++) { const x = -w / 2 + i * (w / 4); s += `<path d="M${x + .4},-5.6 L${x + w / 4 - .4},-5.6 L${x + w / 4 - 1.4},5.6 L${x + 1.4},5.6 Z" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".45"/><path d="M${x + 1.6},-4 L${x + w / 4 - 1.6},-4 L${x + w / 4 - 2.2},4 L${x + 2.2},4 Z" fill="#59d8ff" opacity=".18"><animate attributeName="opacity" values=".1;.38;.1" dur="2s" begin="${i * .3}s" repeatCount="indefinite"/></path>`; }
  for (let i = 0; i <= 4; i++) { const x = -w / 2 + i * (w / 4); s += `<rect x="${x - 1.4}" y="-6.6" width="2.8" height="13.2" rx=".4" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".35"/>` + glow(x, -6.8, 1, "gx-cyan", 1 + i * .15); }
  s += seam(`M${-w / 2},6.2 L${w / 2},6.2`, .3, 2.4) + `<path d="M${-w / 2},-7.6 L${w / 2},-7.6" stroke="#9fe9ff" stroke-width=".3" stroke-dasharray="1.4 1" opacity=".7"><animate attributeName="stroke-dashoffset" from="0" to="-4.8" dur="1s" repeatCount="indefinite"/></path>`;
  return g(s + badge(w / 2 - 4.4, 0, 3, .7));
}

function mina2() {
  let s = `<circle r="6" fill="#5a4a2c" opacity=".55" filter="url(#gx-blur)"/>`;
  for (let i = 0; i < 9; i++) { const a = i * 2.1, r = 2 + (i % 3) * 1.4; s += `<circle cx="${(Math.cos(a) * r).toFixed(2)}" cy="${(Math.sin(a) * r).toFixed(2)}" r="${.5 + (i % 2) * .4}" fill="${i % 2 ? "#6b5634" : "#8a7a58"}"/>`; }
  s += `<circle r="3.6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".35" opacity=".85"/>`;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; s += `<line x1="${(Math.cos(a) * 3.6).toFixed(2)}" y1="${(Math.sin(a) * 3.6).toFixed(2)}" x2="${(Math.cos(a) * 5.6).toFixed(2)}" y2="${(Math.sin(a) * 5.6).toFixed(2)}" stroke="#1a1712" stroke-width=".4"/>`; }
  s += `<circle r="1.8" fill="url(#gx-dark)"/>` + blink(0, 0, .6, "gx-red", 2.4);
  return g(s + badge(3, 4.6, 2, .45));
}
function mina3() {
  let s = `<circle r="7" fill="#5a4a2c" opacity=".5" filter="url(#gx-blur)"/>`;
  s += `<path d="M0,-5.4 L4.7,-2.7 L4.7,2.7 L0,5.4 L-4.7,2.7 L-4.7,-2.7 Z" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".4"/>`;
  s += `<circle r="3" fill="url(#gx-dark)" stroke="#000" stroke-width=".3"/><circle r="2" fill="#1a1712"/>` + `<circle r="1.4" fill="url(#gx-sand)"><animate attributeName="r" values="1;1.8;1" dur="2s" repeatCount="indefinite"/></circle>`;
  s += spin(0, 0, `<circle r="6.6" fill="none" stroke="#ff9f2e" stroke-width=".5" stroke-dasharray="1 1"/>`, 4);
  for (const [x, y] of [[0, -5.4], [4.7, 2.7], [-4.7, 2.7]]) s += glow(x, y, .7, "gx-red", 1.6);
  return g(s + badge(3.6, 5, 3, .45));
}

/* ================= base buildings in the Arca's brutalist concrete; the crew ================= */
// a concrete block seen from above: lit and shaded halves, an inset terrace on top
const conBlock = (x, y, w, hh, inset = true) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx=".6" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".4"/><rect x="${x}" y="${y}" width="${w / 2}" height="${hh}" rx=".6" fill="url(#gx-con)" opacity=".8"/>` + (inset ? `<rect x="${x + w * .12}" y="${y + hh * .12}" width="${w * .76}" height="${hh * .76}" rx=".4" fill="#a9a59d" opacity=".4" stroke="#1d1c1a" stroke-width=".25"/>` : "");
const padBase = (w, hh) => `<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" rx="2" fill="#3a3936" stroke="#1d1c1a" stroke-width=".6"/><rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" rx="2" fill="url(#gx-plate)"/>`;
const gantry = (x0, x1, y0, y1, dur) => `<rect x="${x0 - 1.6}" y="${y0}" width="1.6" height="${y1 - y0}" fill="url(#gx-amber)"/><rect x="${x1}" y="${y0}" width="1.6" height="${y1 - y0}" fill="url(#gx-amber)"/><g><rect x="${x0 - 2}" y="-1.6" width="${x1 - x0 + 4}" height="3.2" fill="url(#gx-con2)" stroke="#000" stroke-width=".35"/><rect x="${(x0 + x1) / 2 - 2.4}" y="-2.4" width="4.8" height="4.8" rx=".8" fill="url(#gx-dark)"/><circle cx="${(x0 + x1) / 2}" cy="0" r=".9" fill="#ff9f2e"/><animateTransform attributeName="transform" type="translate" values="0 ${y0 + 6};0 ${y1 - 6};0 ${y0 + 6}" dur="${dur}s" repeatCount="indefinite"/></g>`;
const bay = (x, y, w, hh, dur = 9) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="1" fill="#141413" stroke="#4a4844" stroke-width=".6"/><rect x="${x + w * .2}" y="${y + hh * .28}" width="${w * .6}" height="${hh * .5}" fill="none" stroke="#8a919c" stroke-width=".6" stroke-dasharray="2 1.2"/>` + flash(x + w * .7, y + hh * .55, 1.8, .6) + `<g transform="translate(0 0)">${gantry(x + 1.6, x + w - 1.6, y + 1, y + hh - 1, dur)}</g>` + `<rect x="${x + 2}" y="${y + hh - 2.6}" width="${w - 4}" height="2.2" fill="url(#gx-amber)"/>`;

function astillero1() {
  let s = shadow("M-34,-30 h68 v62 h-68z", 4, 5, .45) + padBase(68, 62) + `<rect x="-34" y="27" width="68" height="3" fill="url(#gx-haz)"/>`;
  s += bay(-14, -26, 28, 46, 9);
  s += conBlock(-31, -27, 14, 22) + vents(-29, -24, 10, 7, 2.4) + conBlock(-31, 10, 14, 14);
  s += conBlock(18, -27, 13, 13) + `<rect x="20" y="-25" width="9" height="4" rx=".8" fill="url(#gx-visor)"/>` + conBlock(18, -11, 13, 18);
  for (const [x, y] of [[21.5, 13], [27.5, 13]]) s += `<circle cx="${x}" cy="${y}" r="2.6" fill="#1c1f25" stroke="#6b717c" stroke-width=".6"/>` + puff(x, y, 1.6);
  s += `<circle cx="-24" cy="4" r="5" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".5"/>` + glow(-24, 4, 2.4, "gx-orange", 1.2);
  s += seam("M-32,-29 L32,-29", .35, 3) + seam("M-16,-28 L-16,24 M16,-28 L16,24", .3, 2.6);
  return g(s + stencil(0, -27.6, "ASTILLERO", 2.2) + blink(-33, -29, 1.6, "gx-red", 1.4) + blink(33, 31, 1.6, "gx-red", 1.4, .7));
}
function astillero2() {
  let s = shadow("M-46,-30 h92 v62 h-92z", 4, 5, .45) + padBase(92, 62) + `<rect x="-46" y="27" width="92" height="3" fill="url(#gx-haz)"/>`;
  s += bay(-30, -26, 26, 46, 9) + bay(4, -26, 26, 46, 7);
  s += conBlock(-44, -27, 12, 22) + vents(-42.6, -24, 9, 7, 2.4) + conBlock(-44, 8, 12, 16);
  s += conBlock(32, -27, 12, 12) + `<rect x="33.6" y="-25" width="8.8" height="4" rx=".8" fill="url(#gx-visor)"/>` + conBlock(32, -12, 12, 20) + conBlock(32, 10, 12, 14);
  for (const [x, y] of [[35, 17], [41, 17]]) s += `<circle cx="${x}" cy="${y}" r="2.4" fill="#1c1f25" stroke="#6b717c" stroke-width=".6"/>` + puff(x, y, 1.6);
  s += `<rect x="-3" y="-28" width="6" height="52" rx=".6" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".4"/>` + seam("M0,-26 L0,22", .35) + seam("M-45,-29 L45,-29", .35, 3);
  return g(s + stencil(0, -27.6, "ASTILLERO II", 2.2) + badge(0, 26, 2, 1.6) + blink(-45, -29, 1.6, "gx-red", 1.4) + blink(45, 31, 1.6, "gx-red", 1.4, .7));
}
function astillero3() {
  // three bays side by side, each with its own gantry, and the automatic launch line along the front
  let s = shadow("M-62,-30 h124 v72 h-124z", 4, 5, .45) + padBase(124, 62) + `<rect x="-62" y="27" width="124" height="3" fill="url(#gx-haz)"/>`;
  s += bay(-46, -26, 26, 46, 9) + bay(-13, -26, 26, 46, 7) + bay(20, -26, 26, 46, 8);
  s += conBlock(-60, -27, 12, 22) + vents(-58.6, -24, 9, 7, 2.4) + conBlock(-60, 8, 12, 16);
  s += conBlock(48, -27, 12, 12) + `<rect x="49.6" y="-25" width="8.8" height="4" rx=".8" fill="url(#gx-visor)"/>` + conBlock(48, -12, 12, 20) + conBlock(48, 10, 12, 14);
  for (const [x, y] of [[51, 17], [57, 17]]) s += `<circle cx="${x}" cy="${y}" r="2.4" fill="#1c1f25" stroke="#6b717c" stroke-width=".6"/>` + puff(x, y, 1.6);
  for (const x of [-18.5, 14.5]) s += `<rect x="${x}" y="-28" width="4" height="52" rx=".6" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".4"/>` + seam(`M${x + 2},-26 L${x + 2},22`, .3);
  s += seam("M-61,-29 L61,-29", .35, 3);
  s += `<rect x="-58" y="31" width="116" height="9" fill="#2a2926" stroke="#1d1c1a" stroke-width=".5"/><line x1="-57" y1="35.5" x2="57" y2="35.5" stroke="#4b5059" stroke-width="6" stroke-dasharray="1 1.4"><animate attributeName="stroke-dashoffset" from="0" to="-4.8" dur=".6s" repeatCount="indefinite"/></line>`;
  [-44, -22, 0, 22, 44].forEach((x, i) => { s += `<rect x="${x}" y="33" width="5" height="5" fill="${["#b59a68", "#8a8578", "#6b6a44", "#c9864f", "#a9a59d"][i]}" stroke="#1d1c1a" stroke-width=".3"><animate attributeName="x" values="${x};${x + 22}" dur="2.6s" repeatCount="indefinite"/></rect>`; });
  return g(s + stencil(0, -27.6, "ASTILLERO III", 2.2) + badge(0, 26, 3, 1.6) + blink(-61, -29, 1.6, "gx-red", 1.4) + blink(61, 31, 1.6, "gx-red", 1.4, .7));
}

// Arsenal: the ground-forces factory; a low armoured concrete hall in the rugged military language, two heavy roll-up
// doors with hazard frames opening onto a test apron, sandbags, a fuel tank and a firing berm
function arsenal1() {
  let s = shadow("M-34,-26 h68 v56 h-68z", 4, 5, .45) + padBase(68, 56);
  // the hall: a concrete block with roof ribs, its lit half and a sand-coloured band
  s += `<rect x="-30" y="-24" width="60" height="30" rx="1" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".5"/><rect x="-30" y="-24" width="30" height="30" rx="1" fill="url(#gx-con)" opacity=".8"/>`;
  for (let x = -26; x <= 26; x += 6.5) s += `<rect x="${x - .5}" y="-23" width="1" height="28" fill="#1d1c1a" opacity=".5"/>`;
  s += `<rect x="-30" y="-6" width="60" height="3" fill="url(#gx-sand)" stroke="#1d1c1a" stroke-width=".3"/>`;
  // two armoured doors, half open, hazard frames, light spilling out
  for (const x of [-21, 3]) s += `<rect x="${x - 1.4}" y="2.4" width="20.8" height="6" fill="url(#gx-haz)"/><rect x="${x}" y="3" width="18" height="4.6" fill="#0d0e10"/><rect x="${x}" y="3" width="18" height="2" fill="url(#gx-plate)" stroke="#1d1c1a" stroke-width=".3"/><rect x="${x + 1}" y="5.6" width="16" height="2" fill="url(#gx-amber)" opacity=".7"><animate attributeName="opacity" values=".4;.85;.4" dur="2.4s" repeatCount="indefinite"/></rect>`;
  // the apron with tread marks, sandbags, a fuel tank and the firing berm
  s += `<path d="M-14,9 L-14,26 M-8,9 L-8,26 M8,9 L8,26 M14,9 L14,26" stroke="#1d1c1a" stroke-width="1.6" stroke-dasharray="1.4 1" opacity=".45"/>`;
  s += Array.from({ length: 6 }, (_, i) => `<ellipse cx="${-31 + i * 3.4}" cy="25" rx="1.9" ry="1.3" fill="url(#gx-sand)" stroke="#3a2f1e" stroke-width=".25"/>`).join("") + Array.from({ length: 6 }, (_, i) => `<ellipse cx="${14 + i * 3.4}" cy="25" rx="1.9" ry="1.3" fill="url(#gx-sand)" stroke="#3a2f1e" stroke-width=".25"/>`).join("");
  s += `<circle cx="-24" cy="16" r="4.4" fill="url(#gx-olive)" stroke="#1d1c1a" stroke-width=".4"/><circle cx="-24" cy="16" r="1.6" fill="#1d1c1a" opacity=".5"/>` + puff(24, 15, 1.8);
  s += `<rect x="20" y="12" width="9" height="7" rx=".6" fill="url(#gx-olive)" stroke="#1d1c1a" stroke-width=".35"/><rect x="21" y="13" width="7" height="2" fill="#0d0e10"/>`;
  s += seam("M-29,-23 L29,-23", .3, 3) + bolts([[-28, -22], [28, -22], [-28, 4], [28, 4]]);
  return g(s + stencil(0, -14, "ARSENAL", 3.4) + blink(-33, -25, 1.4, "gx-red", 1.4) + blink(33, 29, 1.4, "gx-red", 1.4, .7));
}
// Hangar: the air-forces factory in the Foundation language; a brutalist square with a round launch pad lit by an
// amber ring, two terraced clamshell roof halves drawn open to the sides, and a Photon on the pad
function hangar1() {
  let s = shadow("M-36,-34 h72 v68 h-72z", 4, 5, .45) + padBase(72, 68);
  s += `<circle r="22" fill="#2a2926" stroke="#1d1c1a" stroke-width=".6"/><circle r="18.6" fill="none" stroke="#ff9f2e" stroke-width=".7" stroke-dasharray="2 2.4" opacity=".85"><animate attributeName="stroke-dashoffset" from="0" to="-8.8" dur="1.6s" repeatCount="indefinite"/></circle><circle r="12" fill="none" stroke="#4a4844" stroke-width=".5"/>`;
  s += `<g transform="scale(.55)">${avispaF1()}</g>`;
  // the clamshell roof halves, open
  for (const k of [-1, 1]) TONES.forEach(([l, r], t) => { const x0 = 24 + t * 2.2, x1 = 35 - t * 1.4, y = 31 - t * 2.6; s += `<path d="M${k * x0},${-y} L${k * x1},${-y + 4} L${k * x1},${y - 4} L${k * x0},${y} Z" fill="${k < 0 ? l : r}" stroke="#1d1c1a" stroke-width=".35"/>`; });
  s += conBlock(-24, -33, 14, 7) + conBlock(10, -33, 14, 7) + `<rect x="12" y="-31.6" width="10" height="3" rx=".6" fill="url(#gx-visor)"/>`;
  s += seam("M-34,-27 L-34,27 M34,-27 L34,27", .3, 2.6) + seam("M-22,30 L22,30", .3, 3);
  return g(s + stencil(0, 33, "HANGAR", 2.6) + blink(-35, -33, 1.4, "gx-red", 1.4) + blink(35, 33, 1.4, "gx-red", 1.4, .7));
}

function laboratorio1() {
  let s = shadow("M-26,-20 h52 v40 h-52z", 4, 5, .45) + padBase(52, 40);
  s += conBlock(-24, -18, 26, 24, false) + vents(-22, -16, 9, 6, 2.2);
  s += `<circle cx="-5" cy="-6" r="7" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".4"/><circle cx="-5" cy="-6" r="5.6" fill="url(#gx-visor)" opacity=".9"/><path d="M-10.6,-6 H.6 M-5,-11.6 V-.4" stroke="#21140a" stroke-width=".3" opacity=".6"/>`;
  s += `<circle cx="14" cy="-8" r="8.6" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".5"/><circle cx="14" cy="-8" r="6.6" fill="url(#gx-visor)" opacity=".85"/>` + spin(14, -8, `<path d="M8,-8 H20" stroke="#21140a" stroke-width=".35" opacity=".6"/>`, 12);
  for (const [x, y] of [[-20, 12], [-14, 12], [-8, 12]]) s += `<rect x="${x - 2}" y="${y - 3.4}" width="4" height="6.8" rx="2" fill="#1a1712" stroke="#4a4844" stroke-width=".3"/>` + glow(x, y, 2.6, "gx-violet", 1.4 + x * .02);
  s += conBlock(4, 6, 20, 12) + `<rect x="6" y="8" width="7" height="3" rx=".5" fill="url(#gx-visor)"/><rect x="15" y="8" width="7" height="3" rx=".5" fill="url(#gx-visor)"/>`;
  s += `<line x1="20" y1="-18" x2="23" y2="-26" stroke="#2b2418" stroke-width=".6"/>` + blink(23, -26, 1.4, "gx-red", 1.2) + seam("M-25,19 L25,19", .35, 3) + seam("M-24,6.4 L2,6.4", .3, 2.4);
  return g(s + stencil(-11, 4, "LAB", 2.6));
}
function laboratorio2() {
  let s = shadow("M-28,-24 h90 v48 h-90z", 4, 5, .45);
  s += `<g transform="translate(44 0)"><rect x="-18" y="-23" width="36" height="46" rx="2" fill="#3a3936" stroke="#1d1c1a" stroke-width=".6"/><rect x="-18" y="-23" width="36" height="46" rx="2" fill="url(#gx-plate)"/>
    <circle r="15" fill="none" stroke="url(#gx-con2)" stroke-width="6.4"/><circle r="15" fill="none" stroke="#d6d2ca" stroke-width="2" stroke-dasharray="3.4 1.4" opacity=".7"/>
    <circle r="15" fill="none" stroke="#b57bff" stroke-width=".9" stroke-dasharray="4 90"><animate attributeName="stroke-dashoffset" from="0" to="-94" dur="1s" repeatCount="indefinite"/></circle>${glow(0, 0, 5, "gx-violet", 1)}${conBlock(-5, -5, 10, 10)}
    ${[45, 135, 225, 315].map((a) => `<rect x="-2.4" y="-21.4" width="4.8" height="4.8" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".3" transform="rotate(${a})"/>`).join("")}${seam("M-16,21 L16,21", .3, 3)}</g>`;
  s += `<rect x="24" y="-4" width="4" height="8" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".3"/>`;
  s += `<g transform="scale(1.12)">${laboratorio1().replace(/^<g>/, "").replace(/<\/g>$/, "")}</g>`;
  return g(s + badge(-12, 10, 2, 2.2));
}

function habitat1() {
  // O'Neill-style cylinder modules round a hub; lit windows in bands; one is a greenhouse
  let s = `<circle r="24" fill="#000" opacity=".25" filter="url(#gx-blur2)" transform="translate(3 4)"/>`;
  s += `<circle r="7" fill="url(#gx-con2)" stroke="#1d1c1a" stroke-width=".5"/>` + glow(0, 0, 3, "gx-orange", 2);
  [0, 120, 240].forEach((a, i) => {
    const green = i === 2;
    s += `<g transform="rotate(${a})"><rect x="-1.6" y="-10" width="3.2" height="4" fill="url(#gx-con)" stroke="#1d1c1a" stroke-width=".3"/>${cylinder(0, -16, 9, 22, "#a9a59d").replace(/width="9" height="22"/, 'width="9" height="22"')}</g>`;
  });
  // windows along each cylinder: drawn rotated with them
  [0, 120, 240].forEach((a, i) => {
    s += `<g transform="rotate(${a})">` + Array.from({ length: 4 }, (_, k) => `<rect x="${-2.6}" y="${-24 + k * 4.4}" width="5.2" height="1" fill="${i === 2 ? "#9fbf4a" : "#ffd27a"}"><animate attributeName="opacity" values="1;.4;1" dur="${3 + k}s" repeatCount="indefinite"/></rect>`).join("") + `</g>`;
  });
  s += seam("M0,-6 L0,6", .3);
  return g(s + stencil(0, 1, "H-1", 1.8) + redPulse(18, 18, 1.4));
}
function radar1() {
  let s = shadow("M-9,-9 h18 v18 h-18z", 3, 4, .5) + padBase(18, 18);
  s += conBlock(-6, -6, 12, 12) + seam("M-5,5.2 L5,5.2", .3, 2.6);
  s += spin(0, 0, `<rect x="-11" y="-1.6" width="22" height="3.2" rx=".4" fill="#20262c" stroke="#59d8ff" stroke-opacity=".6" stroke-width=".3"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${-10.4 + i * 2.3}" y="-1.1" width="1.9" height="2.2" fill="#2d5866"><animate attributeName="fill" values="#2d5866;#59d8ff;#2d5866" dur="1.2s" begin="${i * .12}s" repeatCount="indefinite"/></rect>`).join("")}
    <path d="M-2,-1.6 L-16,-34 L16,-34 L2,-1.6 Z" fill="url(#gx-scan)" opacity=".28"/>`, 4);
  return g(s + `<circle r="1.8" fill="url(#gx-con2)"/>` + blink(7.6, 7.6, 1, "gx-red", 1));
}

// ---- Observer: suit, exosuit, power armour
const crewBase = (body, shoulder, gun, c = "#ff9f2e") => `${shadow("M-1.4,-1.4 h2.8 v2.8 h-2.8z", .5, .7, .5)}<rect x="-1.2" y=".1" width="2.4" height="1.4" rx=".45" fill="${body}"/>${shoulder}<circle cx="0" cy="-.35" r=".78" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".1"/><path d="M-.55,-.7 Q0,-1.15 .55,-.7" stroke="#21140a" stroke-width=".42" fill="none"/><path d="M-.45,-.72 Q0,-1.05 .45,-.72" stroke="${c}" stroke-width=".2" fill="none"/>${gun}`;
function tripulante1() { return `<g transform="scale(4)">${crewBase("url(#gx-olive)", `<ellipse cx="0" cy=".2" rx="1.35" ry=".85" fill="url(#gx-amber)" stroke="#5a2e00" stroke-width=".1"/><path d="M-1.2,.2 h2.4" stroke="#fff6d8" stroke-width=".18" opacity=".8"/>`, `<rect x=".9" y="-1.6" width=".3" height="1.8" fill="#1a1712"/>`)}</g>`; }
function tripulante2() { return `<g transform="scale(4)">${crewBase("#6b6a44", `<rect x="-1.8" y="-.4" width="3.6" height="1.8" rx=".6" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".12"/><rect x="-1.2" y=".9" width="2.4" height=".8" rx=".3" fill="url(#gx-sand)"/>`, `<rect x="1.1" y="-2.6" width=".4" height="2.8" fill="#1a1712"/><rect x="1" y="-.6" width=".6" height=".6" fill="url(#gx-dark)"/>`)}${badge(-1.2, 1.2, 2, .18)}</g>`; }
function tripulante3() { return `<g transform="scale(4)">${shield(2.6, 2.8, 0, -.2)}${crewBase("#6c7482", `<rect x="-2.1" y="-.6" width="4.2" height="2.2" rx=".7" fill="url(#gx-ti)" stroke="#1c1f25" stroke-width=".12"/><rect x="-.9" y="1.2" width="1.8" height=".7" rx=".3" fill="url(#gx-olive)"/>${glow(0, 1.55, .35, "gx-cyan", 1.2)}`, `<rect x="1.2" y="-3" width=".45" height="3.2" fill="#1a1712"/>${glow(1.42, -3.2, .5, "gx-cyan", .6)}`)}${badge(-1.3, 1.3, 3, .18)}</g>`; }

export const LEVEL_DRAW = { mula: { 2: mula2, 3: mula3 }, avispa: { 1: avispaF1, 2: avispaF2, 3: avispaF3 }, bateria: { 2: bateria2, 3: bateria3 },
  halcon: { 1: vigia1, 2: vigia2, 3: vigia3 }, halconC: { 1: sable1, 2: sable2, 3: sable3 }, carguero: { 1: carguero1, 2: carguero2, 3: carguero3 }, arca: { 1: arca1, 2: arca2, 3: arca3 },
  centinela: { 2: centinela2, 3: centinela3 }, rinoceronte: { 2: ariete2, 3: ariete3 }, lanza: { 2: lanza2, 3: lanza3 }, oruga: { 2: bastion2, 3: bastion3 },
  perforadora: { 2: perforadora2, 3: perforadora3 }, taladro: { 2: taladro2, 3: taladro3 }, segadora: { 2: segadora2, 3: segadora3 }, automata: { 2: automata2, 3: automata3 },
  torreta: { 2: torreta2, 3: torreta3 }, escudo: { 2: escudo2, 3: escudo3 }, muro: { 2: () => muro2(34), 3: () => muro3(36) }, mina: { 2: mina2, 3: mina3 },
  astillero: { 1: astillero1, 2: astillero2, 3: astillero3 }, arsenal: { 1: arsenal1 }, hangar: { 1: hangar1 }, laboratorio: { 1: laboratorio1, 2: laboratorio2 }, habitat: { 1: habitat1 }, radar: { 1: radar1 }, tripulante: { 1: tripulante1, 2: tripulante2, 3: tripulante3 } };

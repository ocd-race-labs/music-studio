// Galaxia: the humans' war machines, defences, buildings and bombs, plus the R&D evolutions (Mk I, II, III) of
// every unit. Same rules as units.js: drawn from above, facing up, light from the top left, centred on (0, 0),
// in metres, in the military paint (desert sand, olive, amber visors).
import { arcaM, halconM, perforadoraM, taladroM, segadoraM, automataM, mulaM, astilleroM, halcon, tripulante,
  shadow, blink, track, wheel, vents, bolts, scuffs, stencil, jerry, redPulse, rollbar, sandbags, military } from "./units.js?v=14";

// extra paint for this file: titanium (Mk III), energy and shields
export const WAR_DEFS = `
<linearGradient id="gx-ti" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9ced8"/><stop offset=".5" stop-color="#6c7482"/><stop offset="1" stop-color="#2a2f38"/></linearGradient>
<radialGradient id="gx-cyan" r=".5"><stop offset="0" stop-color="#e9fdff"/><stop offset=".4" stop-color="#59d8ff"/><stop offset="1" stop-color="#59d8ff" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-violet" r=".5"><stop offset="0" stop-color="#f3e6ff"/><stop offset=".4" stop-color="#b57bff"/><stop offset="1" stop-color="#7b3dff" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-shield" r=".5"><stop offset="0" stop-color="#59d8ff" stop-opacity="0"/><stop offset=".78" stop-color="#59d8ff" stop-opacity=".06"/><stop offset=".96" stop-color="#9fe9ff" stop-opacity=".45"/><stop offset="1" stop-color="#59d8ff" stop-opacity="0"/></radialGradient>
<radialGradient id="gx-heal" r=".5"><stop offset="0" stop-color="#c8ffd9"/><stop offset=".4" stop-color="#2dff7a"/><stop offset="1" stop-color="#2dff7a" stop-opacity="0"/></radialGradient>`;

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

// Centinela: a two-legged armoured walker with a machine gun; cheap, fights in groups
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
  s += jerry(-8, 14.4) + jerry(6, 14.4) + bolts([[-7.6, -10], [7.6, -10], [-7.6, 6], [7.6, 6]]) + scuffs("M-6,-8 l2,1 M5,-4 l1,1.6") + stencil(-6, -4, "R-1", 1.6, -90) + redPulse(6.4, 15.4, 1.1);
  return g(s);
}

// Lanza: six-wheeled long-range artillery; braces itself with two spades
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
  s += sandbags(-6.6, 12.6, 4) + bolts([[-6.6, -6], [6.6, -6], [-6.6, 10], [6.6, 10]]) + stencil(4.6, 10.4, "L-4", 1.5) + redPulse(-5.6, 9.4, .9);
  return g(s);
}

// Halcón de combate: the scout made bigger and armed with rocket pods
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

// Carguero: heavy four-fan air transport; four crew slots, drops by a rear ramp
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
  s += jerry(-8, 14) + bolts([[-7.6, -9], [7.6, -9], [-7.6, 12], [7.6, 12]]) + stencil(-6, 6, "OB-2", 1.4, -90) + redPulse(6, 16.4, 1);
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

// Generador de escudo: a pylon that throws a force field over everything near it
export function escudo(r = 24) {
  let s = shield(r) + shadow("M-7,-7 h14 v14 h-14z", 2, 3, 0.5);
  s += `<path d="M0,-8 L7,-4 L7,4 L0,8 L-7,4 L-7,-4 Z" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/>`;
  s += `<path d="M0,-5 L4.4,-2.5 L4.4,2.5 L0,5 L-4.4,2.5 L-4.4,-2.5 Z" fill="url(#gx-olive)" stroke="#1e1f12" stroke-width=".3"/>`;
  s += glow(0, 0, 3.4, "gx-cyan", 1.6) + `<circle cx="0" cy="0" r="1" fill="#e9fdff"/>`;
  for (let i = 0; i < 3; i++) s += `<circle cx="0" cy="0" r="3" fill="none" stroke="#9fe9ff" stroke-width=".3"><animate attributeName="r" values="3;${r}" dur="3s" begin="${i}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0" dur="3s" begin="${i}s" repeatCount="indefinite"/></circle>`;
  s += `<g class="tanks"><rect x="-9.4" y="3" width="2.4" height="4" rx="1" fill="#5c6236" stroke="#1e1f12" stroke-width=".25"/><rect x="7" y="3" width="2.4" height="4" rx="1" fill="#5c6236" stroke="#1e1f12" stroke-width=".25"/></g>`;
  return g(s);
}

// Muro: a wall segment, bolted plates over a core
export function muro(w = 32) {
  let s = shadow(`M${-w / 2},-3 h${w} v6 h${-w}z`, 1.6, 2.4, 0.5);
  s += `<rect x="${-w / 2}" y="-3" width="${w}" height="6" rx=".6" fill="url(#gx-sand)" stroke="#2b2418" stroke-width=".4"/><rect x="${-w / 2}" y="-3" width="${w}" height="1.6" fill="#fff" opacity=".2"/>`;
  for (let x = -w / 2 + 1; x < w / 2 - 1; x += 6) s += plate(x, -2, 5, 4) + bolts([[x + .6, -1.4], [x + 4.4, -1.4], [x + .6, 1.4], [x + 4.4, 1.4]]);
  s += `<rect x="${-w / 2}" y="2.4" width="${w}" height=".9" fill="url(#gx-haz)"/>`;
  return g(s);
}

// Mina: buried disc that waits; a red light under the dust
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
export function drawLevel(u, lvl = 1) {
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
      lv: M("La nave nodriza aterrizada: almacena, repara y da 20 de mando.", "Placas: vida 2600 y blindaje 3; placas de refuerzo en alas y patas.", "Escudo propio de 400: una burbuja de fuerza cubre toda la nave.") },
    { id: "astillero", name: "Astillero", role: "Fábrica", draw: astilleroM, stats: "Vida 900 · Estructura, blindaje 1 · 300 hierro, 100 cobre · 60 s",
      lv: M("Una bahía de montaje con grúa puente; fabrica una máquina a la vez.", "Segunda bahía: fabrica dos máquinas a la vez.", "Línea automática: cinta y brazos robóticos; tiempos 30 % menores.") },
    { id: "perforadora", name: "Perforadora", role: "Extractor de superficie", draw: perforadoraM, stats: "Vida 220 · Pesada · Hierro, cobre, silicio, titanio · 120 hierro, 40 cobre · 20 s",
      lv: M("Orugas y broca frontal: 2,2 por segundo.", "Broca templada (anillos ámbar) y faldones de blindaje: 40 % más rápida.", "Triple broca de diamante (puntas celestes): +80 % y vida 300.") },
    { id: "taladro", name: "Taladro profundo", role: "Extractor profundo", draw: taladroM, stats: "Vida 300 · Pesada, blindaje 1 · Iridio y plasma · 200 hierro, 60 titanio · 35 s",
      lv: M("Se ancla con cuatro patas: 0,8 por segundo de iridio o plasma.", "Refrigeración (tubos celestes): +40 %.", "Taladro de plasma (anillo violeta): +90 % y abre vetas profundas nuevas.") },
    { id: "segadora", name: "Segadora", role: "Cosechador", draw: segadoraM, stats: "Vida 180 · Ligera · Alimentos · 80 hierro, 40 silicio · 18 s",
      lv: M("Seis ruedas y un cabezal ancho: 2,5 por segundo.", "Cuchillas dobles (segundo cabezal): +40 %.", "Invernadero móvil (cúpula sobre el tanque): +80 %; la parcela crece el doble de rápido.") },
    { id: "automata", name: "Autómata", role: "Obrero sin tripulación", draw: automataM, stats: "Vida 120 · Ligera · Construye defensas; 1,2 por segundo · 60 hierro, 20 silicio · 12 s",
      lv: M("Orugas, cortador de plasma y broca escalonada; construye torretas, muros y minas.", "Servos (pistones ámbar) e impulsores: construye 50 % más rápido, velocidad 20.", "Brazo de reparación (luz verde): repara máquinas a 5 por segundo.") },
    { id: "mula", name: "Mula", role: "Transporte de carga", draw: mulaM, stats: "Vida 260 · Pesada · Carga 40 · 100 hierro, 30 cobre · 15 s",
      lv: M("Camión 6x6 con la carga bajo red.", "Chasis reforzado (placas laterales, carga más alta): carga 60, vida 340.", "Remolque 6x6: carga 100, velocidad 34.") },
    { id: "halcon", name: "Halcón", role: "Explorador", draw: halconM, stats: "Vida 90 · Ligera, aire · Visión 220 · 60 hierro, 40 silicio, 20 combustible · 15 s",
      lv: M("Dron de dos ventiladores: vuela sobre la niebla y revela el mapa.", "Sensores (antena giratoria, cono más largo): visión 300.", "Camuflaje (contorno que vibra): invisible mientras no se mueva.") },
    { id: "tripulante", name: "Tripulante", role: "Piloto y defensa a pie", draw: () => `<g transform="scale(4)">${tripulante()}</g>`, stats: "Vida 45 · Ligera · Rifle 6 cinético, alcance 50 · 50 alimentos · 8 s",
      lv: M("Traje espacial y rifle.", "Exotraje (hombreras oliva): vida 70, rifle 9.", "Rifle de plasma (punta celeste): 14 de energía.") },
  ]},
  { group: "Ataque", units: [
    { id: "centinela", name: "Centinela", role: "Infantería mecanizada", draw: centinela, stats: "Vida 140 · Ligera, blindaje 1 · Ametralladora 8 cinético cada 0,6 s, alcance 60 · Tierra y aire · 75 hierro, 25 cobre",
      lv: M("Caminante de dos patas con ametralladora y placa de escudo en el brazo; barato, pelea en grupo.", "Munición perforante (cinta dorada): daño 11.", "Exoesqueleto de titanio y escudo de 30: vida 190.") },
    { id: "rinoceronte", name: "Rinoceronte", role: "Tanque pesado", draw: rinoceronte, stats: "Vida 520 · Pesada, blindaje 3 · Cañón 40 explosivo cada 2 s, alcance 80 · Tierra · 220 hierro, 80 titanio, 20 combustible",
      lv: M("Orugas anchas y torreta con cañón largo: rompe defensas y tanques.", "Blindaje reactivo (ladrillos en los costados): blindaje 5.", "Cañón de riel (bobinas celestes): 60 de energía, alcance 100.") },
    { id: "lanza", name: "Lanza", role: "Artillería", draw: lanza, stats: "Vida 200 · Pesada · Obús 60 explosivo cada 3,5 s, alcance 200, salpicadura 20 · Tierra · 180 hierro, 60 titanio, 40 cobre",
      lv: M("Seis ruedas, palas clavadas atrás y un tubo largo: castiga de lejos, frágil de cerca.", "Tubo largo: alcance 240.", "Obuses guiados (radar y láser de puntería): salpicadura 30, distancia mínima 35.") },
    { id: "halconC", name: "Halcón de combate", role: "Ataque aire contra tierra", draw: halconC, stats: "Vida 150 · Ligera, aire · Escudo 30 · Cohetes 24 explosivo cada 1,5 s, alcance 70 · 120 hierro, 60 silicio, 40 combustible",
      lv: M("El Halcón en grande con dos lanzacohetes; lleva 1 bomba.", "Cohetes de racimo (contenedores extra): daño 30.", "Carga 2 bombas y escudo de 60.") },
    { id: "avispa", name: "Avispa", role: "Caza aire contra aire", draw: avispa, stats: "Vida 130 · Ligera, aire · Escudo 40 · Láser 14 energía cada 0,8 s, alcance 90 · Aire · 100 hierro, 60 silicio, 20 iridio",
      lv: M("Ala delta con láseres en las puntas: caza Halcones y Cargueros.", "Postquemador (llama azul): velocidad 80.", "Láser doble (segundo par de cañones): cadencia 0,5 s.") },
  ]},
  { group: "Transporte de tropas", units: [
    { id: "carguero", name: "Carguero", role: "Transporte aéreo", draw: carguero, stats: "Vida 300 · Pesada, aire · Escudo 60 · Sin arma · 4 cupos · 180 hierro, 80 titanio, 60 combustible",
      lv: M("Cuatro ventiladores y rampa trasera; lleva 4 cupos o 3 bombas.", "Bodega ampliada: 6 cupos.", "Escudo de 150 y suelta tropas sin aterrizar (cable de descenso).") },
    { id: "oruga", name: "Oruga blindada", role: "Transporte terrestre", draw: oruga, stats: "Vida 450 · Pesada, blindaje 2 · Ametralladora 8 cinético · 6 cupos · 160 hierro, 60 titanio",
      lv: M("Orugas, escotillas y troneras: las tropas disparan desde dentro.", "Torreta (daño 14).", "8 cupos y repara a sus tropas a 2 por segundo (módulo verde).") },
  ]},
  { group: "Defensas autómatas", units: [
    { id: "torreta", name: "Torreta", role: "Tierra contra tierra", draw: torreta, stats: "Vida 400 · Estructura, blindaje 2 · Cañón doble 14 cinético cada 0,8 s, alcance 90 · 120 hierro, 40 cobre",
      lv: M("Cañón doble giratorio tras sacos de arena.", "Cañón triple: daño 20.", "Lanzamisiles extra: también dispara a aire.") },
    { id: "bateria", name: "Batería antiaérea", role: "Tierra contra aire", draw: bateria, stats: "Vida 320 · Estructura, blindaje 1 · Misiles 22 explosivo cada 1,2 s, alcance 130 · Aire · 120 hierro, 60 silicio",
      lv: M("Caja de seis misiles y radar de seguimiento.", "Radar mayor: alcance 160.", "Misiles en salva: 3 por disparo.") },
    { id: "escudo", name: "Generador de escudo", role: "Escudo de fuerza", draw: () => escudo(24), stats: "Vida 350 · Estructura · +150 de escudo en radio 90 · 1 combustible cada 10 s · 150 hierro, 80 silicio, 30 iridio",
      lv: M("Un pilar que lanza una cúpula de fuerza sobre todo lo cercano.", "Radio 120 (cúpula mayor).", "Escudo extra de 250 y sin gasto de combustible (sin bidones).") },
    { id: "muro", name: "Muro", role: "Bloquea el paso", draw: () => muro(32), stats: "Vida 600 · Estructura, blindaje 3 · 40 hierro por tramo · 8 s",
      lv: M("Tramo de placas apernadas.", "Doble capa: vida 900.", "Placas reflectantes: devuelve 10 % del daño recibido.") },
    { id: "mina", name: "Mina", role: "Trampa", draw: mina, stats: "Vida 30 · Explosión 120 en radio 25, una vez · Tierra · 30 hierro, 10 plasma",
      lv: M("Disco enterrado; invisible hasta que lo descubren.", "Invisible también al radar (más tapada, luz tenue).", "Se rearma una vez (anillo ámbar).") },
    { id: "radar", name: "Torre de radar", role: "Vigilancia", draw: radar, stats: "Vida 250 · Estructura · Visión 300; revela minas · 100 hierro, 60 cobre",
      lv: M("Mástil con antena giratoria.", null, null) },
  ]},
  { group: "Edificios nuevos", units: [
    { id: "laboratorio", name: "Laboratorio", role: "R&D", draw: laboratorio, stats: "Vida 700 · Estructura · 250 hierro, 150 silicio, 40 iridio · 45 s",
      lv: M("Cúpulas sobre los mesones y tanques de muestras violetas; investiga los Mk II.", "Ala nueva de investigación: habilita los Mk III.", null) },
    { id: "habitat", name: "Hábitat", role: "Tripulación", draw: habitat, stats: "Vida 500 · Estructura · +10 de mando · 150 hierro, 100 alimentos · 30 s",
      lv: M("Módulos unidos por tubos y un invernadero pequeño.", null, null) },
  ]},
];
export const BOMBS = [
  { id: "racimo", name: "Racimo", job: "8 explosiones de 30 cinético en radio 45, para grupos ligeros.", cost: "40 hierro, 20 cobre" },
  { id: "perforante", name: "Perforante", job: "220 explosivo en radio 15; ignora blindaje.", cost: "60 hierro, 30 titanio" },
  { id: "pulso", name: "Pulso", job: "Borra escudos y detiene máquinas 4 s en radio 60.", cost: "40 silicio, 15 plasma" },
  { id: "incendiaria", name: "Incendiaria", job: "10 energía por segundo durante 8 s en radio 40.", cost: "40 hierro, 30 combustible" },
  { id: "crater", name: "Cráter", job: "400 explosivo a estructuras; suelo intransitable 20 s.", cost: "80 hierro, 20 iridio" },
];

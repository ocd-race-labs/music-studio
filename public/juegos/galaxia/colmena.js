// Galaxia: the second civilization, La Colmena. Their machines are alive: nothing is built, everything grows.
// Chitin carapaces in deep plum, membranes of pink flesh, acid-green bioluminescence; they breathe, crawl and bite.
// Drawn from above, facing up, centred on (0, 0), in metres, like the human machines.

const f = (n) => Math.round(n * 100) / 100;

export const COLMENA_DEFS = `
<linearGradient id="gc-shell" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b0668a"/><stop offset=".4" stop-color="#5e2648"/><stop offset="1" stop-color="#1e0a18"/></linearGradient>
<linearGradient id="gc-shell2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a3e62"/><stop offset="1" stop-color="#26101e"/></linearGradient>
<radialGradient id="gc-flesh" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffd0e0"/><stop offset=".45" stop-color="#d9708f"/><stop offset="1" stop-color="#5a1c38"/></radialGradient>
<radialGradient id="gc-sac" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#f6ffb8" stop-opacity=".9"/><stop offset=".5" stop-color="#9dff4a" stop-opacity=".55"/><stop offset="1" stop-color="#2a5a10" stop-opacity=".7"/></radialGradient>
<radialGradient id="gc-glow" r=".5"><stop offset="0" stop-color="#f4ffb0"/><stop offset=".4" stop-color="#9dff4a" stop-opacity=".6"/><stop offset="1" stop-color="#9dff4a" stop-opacity="0"/></radialGradient>
<radialGradient id="gc-eye" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#d8ff5a"/><stop offset="1" stop-color="#2e5a00"/></radialGradient>
<radialGradient id="gc-creep" r=".5"><stop offset="0" stop-color="#5a1e4a" stop-opacity=".9"/><stop offset=".7" stop-color="#3a1232" stop-opacity=".6"/><stop offset="1" stop-color="#3a1232" stop-opacity="0"/></radialGradient>
<radialGradient id="gc-pool" r=".5"><stop offset="0" stop-color="#e8ff8a"/><stop offset=".5" stop-color="#7acc2a"/><stop offset="1" stop-color="#1a3a08"/></radialGradient>
<linearGradient id="gc-wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb3d6" stop-opacity=".55"/><stop offset="1" stop-color="#8a2a5a" stop-opacity=".25"/></linearGradient>
<filter id="gc-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".8"/></filter>
<filter id="gc-blur2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>`;

const shadow = (d, dx = 1.6, dy = 2.2, op = 0.45) => `<path d="${d}" transform="translate(${dx} ${dy})" fill="#000" opacity="${op}" filter="url(#gc-blur)"/>`;
const ell = (cx, cy, rx, ry) => `M${cx - rx},${cy} a${rx},${ry} 0 1,0 ${2 * rx},0 a${rx},${ry} 0 1,0 ${-2 * rx},0`;
// it breathes: a slow swell of the whole body
const breathe = (amt = 0.035, dur = 2.6) => `<animateTransform attributeName="transform" type="scale" values="1;${1 + amt};1" dur="${dur}s" repeatCount="indefinite"/>`;
// a glowing spot that pulses
const glowDot = (x, y, r, dur = 1.8, begin = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gc-glow)"><animate attributeName="opacity" values=".35;1;.35" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></circle>`;
// a jointed insect leg from the body to a foot, stepping
function leg(x0, y0, x1, y1, side, begin, dur = 0.7, w = 1) {
  const kx = (x0 + x1) / 2 + side * Math.abs(y1 - y0) * 0.25 + side * 1.4, ky = Math.min(y0, y1) - 1.2;
  return `<g><path d="M${x0},${y0} L${f(kx)},${f(ky)} L${x1},${y1}" fill="none" stroke="#1e0a18" stroke-width="${1.6 * w}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M${x0},${y0} L${f(kx)},${f(ky)} L${x1},${y1}" fill="none" stroke="#7a3e62" stroke-width="${0.6 * w}" stroke-linecap="round" stroke-linejoin="round"/>
    <animateTransform attributeName="transform" type="rotate" values="0 ${x0} ${y0};${side * 9} ${x0} ${y0};0 ${x0} ${y0}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></g>`;
}
// overlapping carapace plates along a body
function plates(cx, y0, y1, w0, w1, n, fill = "url(#gc-shell)") {
  let s = "";
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1 || 1), y = y0 + (y1 - y0) * t, w = w0 + (w1 - w0) * Math.sin(t * Math.PI), h = (y1 - y0) / n * 1.5;
    s += `<path d="M${f(cx - w)},${f(y + h * 0.3)} Q${f(cx)},${f(y - h * 0.7)} ${f(cx + w)},${f(y + h * 0.3)} Q${f(cx)},${f(y + h * 0.75)} ${f(cx - w)},${f(y + h * 0.3)} Z" fill="${fill}" stroke="#12060e" stroke-width=".35"/>`;
    s += `<path d="M${f(cx - w * 0.7)},${f(y)} Q${f(cx)},${f(y - h * 0.5)} ${f(cx + w * 0.7)},${f(y)}" fill="none" stroke="#ffc2dc" stroke-opacity=".28" stroke-width=".35"/>`;
  }
  return s;
}

/* ---------- 1. Madre: the mother ship, a giant that lands and becomes the hive ---------- */
export function madre() {
  let s = shadow(ell(0, 4, 30, 58), 4, 6, 0.5);
  // trailing tendrils at the back, swaying
  for (let i = -3; i <= 3; i++) s += `<path d="M${i * 4},52 Q${i * 6},64 ${i * 5 + 2},76" fill="none" stroke="#5e2648" stroke-width="${2.4 - Math.abs(i) * 0.25}" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" values="${-6 + i} ${i * 4} 52;${6 + i} ${i * 4} 52;${-6 + i} ${i * 4} 52" dur="${2.4 + Math.abs(i) * 0.3}s" repeatCount="indefinite"/></path>`;
  // membrane wings folded along the sides, quivering
  for (const sd of [-1, 1]) s += `<path d="M${sd * 14},-26 Q${sd * 46},-6 ${sd * 38},34 Q${sd * 24},20 ${sd * 16},24 Z" fill="url(#gc-wing)" stroke="#ff9ad0" stroke-opacity=".5" stroke-width=".5"><animateTransform attributeName="transform" type="scale" values="1 1;1.05 1;1 1" dur="1.8s" repeatCount="indefinite"/></path>
    <path d="M${sd * 16},-20 Q${sd * 34},-2 ${sd * 32},28 M${sd * 16},-8 Q${sd * 28},8 ${sd * 24},24" fill="none" stroke="#ff9ad0" stroke-opacity=".35" stroke-width=".4"/>`;
  // the body
  s += `<g>${breathe(0.02, 3.4)}<path d="${ell(0, 4, 26, 54)}" fill="url(#gc-shell2)" stroke="#12060e" stroke-width=".6"/>`;
  s += plates(0, -36, 48, 18, 24, 9);
  // the glowing spine: sacs down the middle
  for (let i = 0; i < 7; i++) s += `<ellipse cx="0" cy="${-28 + i * 11}" rx="${4.4 - Math.abs(i - 3) * 0.4}" ry="3.4" fill="url(#gc-sac)" stroke="#2a5a10" stroke-width=".4"><animate attributeName="opacity" values=".7;1;.7" dur="2s" begin="${i * 0.25}s" repeatCount="indefinite"/></ellipse>`;
  // veins
  s += `<path d="M-12,-20 Q-18,0 -14,30 M12,-20 Q18,0 14,30" stroke="#ff5fa8" stroke-opacity=".5" stroke-width=".7" fill="none"/>`;
  // the head: an armoured crown with a cluster of eyes
  s += `<path d="M-14,-40 Q0,-62 14,-40 Q0,-46 -14,-40 Z" fill="url(#gc-shell)" stroke="#12060e" stroke-width=".5"/>`;
  for (const [x, y, r] of [[-5, -48, 2.4], [5, -48, 2.4], [-2, -53, 1.6], [2, -53, 1.6], [-8.4, -44, 1.4], [8.4, -44, 1.4]]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gc-eye)"/>`;
  s += `</g>`;
  s += glowDot(0, -48, 9, 2.2);
  return `<g>${s}</g>`;
}

/* ---------- 2. Espora: the scout, a floating spore pod ---------- */
export function espora() {
  let s = shadow(ell(0, 0, 4, 4), 3, 5, 0.3);
  // tendrils trailing behind, swaying
  for (const [x, l] of [[-2, 9], [0, 11], [2, 8.5]]) s += `<path d="M${x},2 Q${x * 2},${2 + l / 2} ${x},${2 + l}" fill="none" stroke="#d9708f" stroke-width=".55" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" values="-14 ${x} 2;14 ${x} 2;-14 ${x} 2" dur="${1.2 + x * 0.1}s" repeatCount="indefinite"/></path>`;
  // fins that beat
  for (const sd of [-1, 1]) s += `<path d="M${sd * 3},-1 Q${sd * 9},-4 ${sd * 7},3 Z" fill="url(#gc-wing)" stroke="#ff9ad0" stroke-opacity=".6" stroke-width=".3"><animateTransform attributeName="transform" type="rotate" values="0 ${sd * 3} -1;${sd * 18} ${sd * 3} -1;0 ${sd * 3} -1" dur=".45s" repeatCount="indefinite"/></path>`;
  // the pod: a translucent sac with a glowing nucleus
  s += `<g>${breathe(0.06, 1.4)}<circle cx="0" cy="0" r="4.2" fill="url(#gc-flesh)" opacity=".85" stroke="#5a1c38" stroke-width=".4"/><circle cx="0" cy="-.4" r="2" fill="url(#gc-sac)"/></g>`;
  s += glowDot(0, -0.4, 6, 1.4);
  // what it sees: a faint green sense ahead
  s += `<path d="M-1,-4 L-7,-16 L7,-16 L1,-4 Z" fill="#9dff4a" opacity=".12"><animate attributeName="opacity" values=".05;.2;.05" dur="1.6s" repeatCount="indefinite"/></path>`;
  return `<g>${s}</g>`;
}

/* ---------- 3. Mandíbula: works surface veins with huge jaws ---------- */
export function mandibula() {
  let s = shadow(ell(0, 2, 10, 16), 2, 3, 0.45);
  for (const [y, b] of [[-6, 0], [2, 0.23], [10, 0.46]]) { s += leg(-6, y, -15, y + 3, -1, b); s += leg(6, y, 15, y + 3, 1, b + 0.35); }
  // the jaws: two hooked mandibles that open and close on the rock
  for (const sd of [-1, 1]) s += `<g><path d="M${sd * 3},-13 Q${sd * 10},-20 ${sd * 3},-27 Q${sd * 6},-20 ${sd * 1},-15 Z" fill="url(#gc-shell)" stroke="#12060e" stroke-width=".4"/><path d="M${sd * 4},-18 l${sd * -1.4},-.6 M${sd * 5},-21 l${sd * -1.4},-.4" stroke="#ffe3ef" stroke-width=".5"/>
    <animateTransform attributeName="transform" type="rotate" values="0 ${sd * 3} -13;${sd * 16} ${sd * 3} -13;0 ${sd * 3} -13" dur=".6s" repeatCount="indefinite"/></g>`;
  s += `<g>${breathe(0.03, 1.8)}<path d="${ell(0, 2, 9, 15)}" fill="url(#gc-shell2)" stroke="#12060e" stroke-width=".45"/>${plates(0, -6, 15, 7, 8.6, 5)}`;
  s += `<path d="M-6,-12 Q0,-18 6,-12 Q0,-9 -6,-12 Z" fill="url(#gc-shell)" stroke="#12060e" stroke-width=".4"/>`;
  s += `<circle cx="-2.6" cy="-12.4" r="1.1" fill="url(#gc-eye)"/><circle cx="2.6" cy="-12.4" r="1.1" fill="url(#gc-eye)"/></g>`;
  // crushed rock flying
  for (const [dx, dy] of [[-3, -30], [2, -31], [0, -33]]) s += `<circle cx="${dx}" cy="${dy}" r=".7" fill="#cfc6b8"><animate attributeName="opacity" values="0;1;0" dur=".6s" begin="${dx * 0.05 + 0.2}s" repeatCount="indefinite"/></circle>`;
  s += glowDot(0, 6, 2.4, 1.6);
  return `<g>${s}</g>`;
}

/* ---------- 4. Gusano excavador: a worm that bores into the deep veins ---------- */
export function gusano() {
  let s = `<circle cx="0" cy="-14" r="13" fill="url(#gc-creep)" opacity=".9"/>`;
  // cracks in the ground around the hole
  s += `<path d="M-6,-24 l-5,-4 l-2,-5 M7,-23 l4,-6 l5,-1 M-10,-12 l-7,1 l-3,4 M10,-10 l6,3" stroke="#1a0c08" stroke-width=".7" fill="none"/>`;
  s += shadow("M-9,-2 h18 v30 h-18z", 2, 3, 0.4);
  // the body: segments rippling back from the hole
  for (let i = 7; i >= 0; i--) {
    const y = -6 + i * 4.4, r = 8.4 - i * 0.55;
    s += `<g><ellipse cx="0" cy="${y}" rx="${r}" ry="3.4" fill="url(#gc-shell2)" stroke="#12060e" stroke-width=".4"/><path d="M${-r * 0.8},${y - 0.6} Q0,${y - 3} ${r * 0.8},${y - 0.6}" stroke="#ffc2dc" stroke-opacity=".3" stroke-width=".4" fill="none"/><circle cx="${-r * 0.6}" cy="${y}" r=".6" fill="url(#gc-glow)"/><circle cx="${r * 0.6}" cy="${y}" r=".6" fill="url(#gc-glow)"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;${i % 2 ? 0.6 : -0.6} 0;0 0" dur="1s" begin="${i * 0.12}s" repeatCount="indefinite"/></g>`;
  }
  // the head going down into the hole: a ring of teeth, turning
  s += `<circle cx="0" cy="-12" r="9" fill="url(#gc-shell)" stroke="#12060e" stroke-width=".5"/><circle cx="0" cy="-12" r="6" fill="#12060e"/>`;
  s += `<g>${Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return `<path d="M${f(Math.cos(a) * 6)},${f(-12 + Math.sin(a) * 6)} L${f(Math.cos(a + 0.15) * 3)},${f(-12 + Math.sin(a + 0.15) * 3)} L${f(Math.cos(a + 0.35) * 6)},${f(-12 + Math.sin(a + 0.35) * 6)} Z" fill="#ffe3ef"/>`; }).join("")}<animateTransform attributeName="transform" type="rotate" from="0 0 -12" to="360 0 -12" dur="2.4s" repeatCount="indefinite"/></g>`;
  s += `<circle cx="0" cy="-12" r="2" fill="url(#gc-pool)"><animate attributeName="r" values="1.4;2.6;1.4" dur="1s" repeatCount="indefinite"/></circle>`;
  return `<g>${s}</g>`;
}

/* ---------- 5. Rumiante: grazes fertile ground for food ---------- */
export function rumiante() {
  let s = shadow(ell(0, 4, 15, 15), 2, 3, 0.42);
  for (const [y, b] of [[-2, 0], [6, 0.3], [14, 0.6]]) { s += leg(-10, y, -17, y + 2, -1, b, 1); s += leg(10, y, 17, y + 2, 1, b + 0.5, 1); }
  // a fringe of feeding tentacles sweeping the ground ahead
  for (let i = -6; i <= 6; i++) s += `<path d="M${i * 1.6},-10 Q${i * 2},-15 ${i * 2.2},-19" fill="none" stroke="#d9708f" stroke-width=".7" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" values="${-10 + i} ${i * 1.6} -10;${10 + i} ${i * 1.6} -10;${-10 + i} ${i * 1.6} -10" dur="${0.9 + Math.abs(i) * 0.05}s" begin="${i * 0.05}s" repeatCount="indefinite"/></path><circle cx="${i * 2.2}" cy="-19" r=".5" fill="url(#gc-glow)"/>`;
  s += `<g>${breathe(0.03, 2.2)}<path d="${ell(0, 5, 13, 15)}" fill="url(#gc-shell2)" stroke="#12060e" stroke-width=".45"/>`;
  // two stomach sacs on its back, glowing with what it has eaten
  s += `${[[-5.6, 2], [5.6, 2], [-3.4, 10], [3.4, 10]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="4" fill="url(#gc-sac)" stroke="#2a5a10" stroke-width=".4"><animate attributeName="opacity" values=".7;1;.7" dur="1.8s" begin="${i * 0.3}s" repeatCount="indefinite"/></ellipse>`).join("")}`;
  s += plates(0, -9, -3, 10, 11, 2) + plates(0, 14, 18, 7, 6, 2);
  s += `<circle cx="-3" cy="-7.4" r=".8" fill="url(#gc-eye)"/><circle cx="3" cy="-7.4" r=".8" fill="url(#gc-eye)"/></g>`;
  return `<g>${s}</g>`;
}

/* ---------- 6. Larva: the worker, a grub with small jaws ---------- */
export function larva() {
  let s = shadow(ell(0, 1, 4, 7), 1.2, 1.8, 0.4);
  // crawling: segments pulse front to back
  for (let i = 4; i >= 0; i--) {
    const y = -4 + i * 2.4, r = 3.6 - Math.abs(i - 1.5) * 0.4;
    s += `<g><ellipse cx="0" cy="${y}" rx="${r}" ry="1.7" fill="url(#gc-flesh)" stroke="#5a1c38" stroke-width=".3"/><circle cx="${-r + 0.6}" cy="${y}" r=".35" fill="#5a1c38"/><circle cx="${r - 0.6}" cy="${y}" r=".35" fill="#5a1c38"/>
      <animateTransform attributeName="transform" type="scale" values="1 1;1.12 .9;1 1" dur=".9s" begin="${i * 0.12}s" repeatCount="indefinite"/></g>`;
  }
  // head with small jaws, chewing
  s += `<circle cx="0" cy="-6" r="2.4" fill="url(#gc-shell)" stroke="#12060e" stroke-width=".3"/>`;
  for (const sd of [-1, 1]) s += `<path d="M${sd * 0.8},-7.8 q${sd * 1.6},-1 ${sd * 0.6},-2.4" fill="none" stroke="#ffe3ef" stroke-width=".55" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" values="0 ${sd * 0.8} -7.8;${sd * 22} ${sd * 0.8} -7.8;0 ${sd * 0.8} -7.8" dur=".35s" repeatCount="indefinite"/></path>`;
  s += `<circle cx="-.9" cy="-6.6" r=".55" fill="url(#gc-eye)"/><circle cx=".9" cy="-6.6" r=".55" fill="url(#gc-eye)"/>`;
  s += glowDot(0, 2, 1.6, 1.2);
  return `<g>${s}</g>`;
}

/* ---------- 7. Buche: the carrier, a beetle with a swollen, see-through belly full of ore ---------- */
export function buche(load = ["#d9d4cc", "#c9864f"]) {
  let s = shadow(ell(0, 6, 14, 24), 3, 4, 0.42);
  for (const [y, b] of [[-10, 0], [0, 0.3], [10, 0.6]]) { s += leg(-8, y, -18, y + 4, -1, b, 0.9, 1.2); s += leg(8, y, 18, y + 4, 1, b + 0.45, 0.9, 1.2); }
  // the belly: a big translucent sac, swaying, with ore inside
  s += `<g>${breathe(0.05, 1.6)}<path d="${ell(0, 10, 13, 17)}" fill="url(#gc-flesh)" opacity=".55" stroke="#ff9ad0" stroke-opacity=".7" stroke-width=".5"/>`;
  const lumps = [[-5, 4, 2.6], [1, 2, 3], [5.6, 6, 2.2], [-3, 11, 3], [3.4, 12, 2.8], [-6, 17, 2], [0.6, 19, 2.6], [5.4, 18, 2]];
  lumps.forEach(([x, y, r], i) => { s += `<path d="M${x - r},${y} L${x - r * 0.4},${y - r * 0.9} L${x + r * 0.7},${y - r * 0.6} L${x + r},${y + r * 0.3} L${x + r * 0.2},${y + r * 0.9} L${x - r * 0.8},${y + r * 0.6} Z" fill="${load[i % load.length]}" opacity=".85"/>`; });
  s += `<path d="${ell(0, 10, 13, 17)}" fill="url(#gc-flesh)" opacity=".28"/><path d="M-9,0 Q-12,10 -8,22 M9,0 Q12,10 8,22" stroke="#ff5fa8" stroke-opacity=".6" stroke-width=".6" fill="none"/></g>`;
  // the armoured front half and head
  s += `<path d="M-9,-6 Q-11,-16 -6,-20 Q0,-24 6,-20 Q11,-16 9,-6 Q0,-3 -9,-6 Z" fill="url(#gc-shell2)" stroke="#12060e" stroke-width=".45"/>${plates(0, -18, -7, 6, 8, 3)}`;
  s += `<path d="M-4,-21 Q0,-27 4,-21 Q0,-19 -4,-21 Z" fill="url(#gc-shell)" stroke="#12060e" stroke-width=".4"/><circle cx="-1.6" cy="-22.4" r=".9" fill="url(#gc-eye)"/><circle cx="1.6" cy="-22.4" r=".9" fill="url(#gc-eye)"/>`;
  s += glowDot(0, -12, 3, 1.8);
  return `<g transform="scale(1.4)">${s}</g>`;
}

/* ---------- 8. Criadero: the hatchery, where new creatures are born ---------- */
export function criadero() {
  // the creep: living ground spreading around it
  let s = `<circle cx="0" cy="0" r="46" fill="url(#gc-creep)"><animate attributeName="r" values="44;48;44" dur="4s" repeatCount="indefinite"/></circle>`;
  // veins out across the creep
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.3; s += `<path d="M${f(Math.cos(a) * 18)},${f(Math.sin(a) * 18)} Q${f(Math.cos(a + 0.25) * 30)},${f(Math.sin(a + 0.25) * 30)} ${f(Math.cos(a + 0.1) * 42)},${f(Math.sin(a + 0.1) * 42)}" stroke="#ff5fa8" stroke-opacity=".35" stroke-width=".7" fill="none"><animate attributeName="stroke-opacity" values=".15;.5;.15" dur="2.4s" begin="${i * 0.27}s" repeatCount="indefinite"/></path>`; }
  s += shadow(ell(0, 0, 28, 26), 3, 4, 0.5);
  // the mound: thick fleshy walls in lobes
  s += `<g>${breathe(0.015, 3)}`;
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; s += `<ellipse cx="${f(Math.cos(a) * 18)}" cy="${f(Math.sin(a) * 16)}" rx="13" ry="11" transform="rotate(${f(a * 180 / Math.PI)} ${f(Math.cos(a) * 18)} ${f(Math.sin(a) * 16)})" fill="url(#gc-shell2)" stroke="#12060e" stroke-width=".5"/>`; }
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.45; s += `<path d="M${f(Math.cos(a) * 12)},${f(Math.sin(a) * 11)} Q${f(Math.cos(a) * 22)},${f(Math.sin(a) * 20)} ${f(Math.cos(a + 0.4) * 26)},${f(Math.sin(a + 0.4) * 23)}" stroke="#ffc2dc" stroke-opacity=".25" stroke-width=".6" fill="none"/>`; }
  // the pool in the middle and the eggs around it, pulsing in turn
  s += `<ellipse cx="0" cy="0" rx="13" ry="11" fill="#2a0e22" stroke="#12060e" stroke-width=".6"/><ellipse cx="0" cy="1" rx="8" ry="6" fill="url(#gc-pool)"><animate attributeName="opacity" values=".7;1;.7" dur="2s" repeatCount="indefinite"/></ellipse>`;
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.5, x = f(Math.cos(a) * 10), y = f(Math.sin(a) * 8.4); s += `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="3.2" transform="rotate(${f(a * 180 / Math.PI + 90)} ${x} ${y})" fill="url(#gc-sac)" stroke="#2a5a10" stroke-width=".35"><animate attributeName="opacity" values=".55;1;.55" dur="1.6s" begin="${i * 0.27}s" repeatCount="indefinite"/></ellipse>`; }
  s += `</g>`;
  // tendrils at the rim, reaching
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - 1.2, x = f(Math.cos(a) * 28), y = f(Math.sin(a) * 25); s += `<path d="M${x},${y} q${f(Math.cos(a) * 6)},${f(Math.sin(a) * 6 - 3)} ${f(Math.cos(a) * 10)},${f(Math.sin(a) * 10)}" stroke="#d9708f" stroke-width="1.1" stroke-linecap="round" fill="none"><animateTransform attributeName="transform" type="rotate" values="-12 ${x} ${y};12 ${x} ${y};-12 ${x} ${y}" dur="${2 + i * 0.2}s" repeatCount="indefinite"/></path>`; }
  s += glowDot(0, 1, 16, 2.4);
  return `<g>${s}</g>`;
}

export const COLMENA = [
  { id: "madre", name: "Madre", role: "Nave nodriza", job: "Una criatura gigante que cruza el espacio; al posarse se vuelve la colmena.", draw: madre },
  { id: "espora", name: "Espora", role: "Explorador", job: "Una vaina que flota con sus aletas y siente lo que hay bajo la niebla.", draw: espora },
  { id: "mandibula", name: "Mandíbula", role: "Extractor de superficie", job: "Un escarabajo que muerde la roca de las vetas con sus tenazas.", draw: mandibula },
  { id: "gusano", name: "Gusano excavador", role: "Extractor profundo", job: "Se hunde girando su boca de dientes hasta las vetas profundas.", draw: gusano },
  { id: "rumiante", name: "Rumiante", role: "Cosechador", job: "Pasta los suelos fértiles con sus tentáculos y guarda el alimento en sus sacos.", draw: rumiante },
  { id: "larva", name: "Larva", role: "Obrero", job: "Pequeña y sin descanso: mastica, carga y cuida la colmena.", draw: larva },
  { id: "buche", name: "Buche", role: "Transporte de carga", job: "Lleva el mineral dentro de su vientre transparente.", draw: buche },
  { id: "criadero", name: "Criadero", role: "Fábrica", job: "De sus huevos nacen las criaturas; su tierra viva se extiende alrededor.", draw: criadero },
];

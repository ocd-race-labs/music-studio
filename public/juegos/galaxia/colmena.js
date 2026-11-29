// Galaxia: the second civilization, La Colmena. Their machines are alive: nothing is built, everything grows.
// Look: near-black glossy chitin with a plum sheen, a mottled organic grain, spined ridges, recessed pores that
// leak acid-green light, thin dark membranes. Volume comes from light (a key light top left, rim light, a soft
// bloom on what glows), not from outlines. Drawn from above, facing up, centred on (0, 0), in metres.

const f = (n) => Math.round(n * 100) / 100;

export const COLMENA_DEFS = `
<linearGradient id="gc-chitin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a5a80"/><stop offset=".28" stop-color="#4c1f3e"/><stop offset=".7" stop-color="#1d0b18"/><stop offset="1" stop-color="#08030a"/></linearGradient>
<linearGradient id="gc-chitin2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5d2a4c"/><stop offset=".5" stop-color="#22101d"/><stop offset="1" stop-color="#07030a"/></linearGradient>
<radialGradient id="gc-vol" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#ffd6ec" stop-opacity=".28"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient>
<linearGradient id="gc-sheen" x1="0" y1="0" x2="1" y2=".4"><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#ffe6f4" stop-opacity=".38"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="gc-pore" r=".5"><stop offset="0" stop-color="#fbffd0"/><stop offset=".3" stop-color="#b4ff3c"/><stop offset=".7" stop-color="#3a7a10"/><stop offset="1" stop-color="#0a1404"/></radialGradient>
<radialGradient id="gc-bloom" r=".5"><stop offset="0" stop-color="#d9ff7a" stop-opacity=".75"/><stop offset=".35" stop-color="#9dff3a" stop-opacity=".3"/><stop offset="1" stop-color="#9dff3a" stop-opacity="0"/></radialGradient>
<radialGradient id="gc-eye" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#e9ff9a"/><stop offset=".25" stop-color="#3a5a1a"/><stop offset="1" stop-color="#020302"/></radialGradient>
<radialGradient id="gc-membrane" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#7a3a62" stop-opacity=".55"/><stop offset="1" stop-color="#1a0814" stop-opacity=".75"/></radialGradient>
<radialGradient id="gc-belly" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#c06a96" stop-opacity=".4"/><stop offset=".6" stop-color="#4a1838" stop-opacity=".55"/><stop offset="1" stop-color="#12050e" stop-opacity=".9"/></radialGradient>
<radialGradient id="gc-creep" r=".5"><stop offset="0" stop-color="#2a0c22" stop-opacity=".95"/><stop offset=".65" stop-color="#1e0818" stop-opacity=".8"/><stop offset="1" stop-color="#1e0818" stop-opacity="0"/></radialGradient>
<radialGradient id="gc-pool" r=".5"><stop offset="0" stop-color="#f4ffc0"/><stop offset=".35" stop-color="#9dff3a"/><stop offset=".8" stop-color="#2a5a0c"/><stop offset="1" stop-color="#0c1806"/></radialGradient>
<radialGradient id="gc-egg" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#e8ffb0" stop-opacity=".9"/><stop offset=".35" stop-color="#5a9a2a" stop-opacity=".8"/><stop offset="1" stop-color="#0e1a08"/></radialGradient>
<filter id="gc-tex" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .02  0 0 0 0 0  0 0 0 0 .02  0 0 0 -1.6 1.05" result="d"/><feComposite in="d" in2="SourceAlpha" operator="in" result="d2"/><feBlend in="SourceGraphic" in2="d2" mode="multiply"/></filter>
<filter id="gc-glowf" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="gc-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".9"/></filter>`;

const shadow = (d, dx = 1.8, dy = 2.6, op = 0.6) => `<path d="${d}" transform="translate(${dx} ${dy})" fill="#000" opacity="${op}" filter="url(#gc-blur)"/>`;
const ell = (cx, cy, rx, ry) => `M${cx - rx},${cy} a${rx},${ry} 0 1,0 ${2 * rx},0 a${rx},${ry} 0 1,0 ${-2 * rx},0`;
const breathe = (amt = 0.025, dur = 2.8) => `<animateTransform attributeName="transform" type="scale" values="1;${1 + amt};1" dur="${dur}s" repeatCount="indefinite"/>`;
// a lit body: dark glossy chitin with grain, volume and a specular streak, a faint rim light on the lit side
function shell(d, fill = "url(#gc-chitin)") {
  return `<path d="${d}" fill="${fill}" filter="url(#gc-tex)"/><path d="${d}" fill="url(#gc-vol)"/><path d="${d}" fill="url(#gc-sheen)"/>
    <path d="${d}" fill="none" stroke="#ffb3da" stroke-opacity=".22" stroke-width=".35"/><path d="${d}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".2"/>`;
}
// a pore that leaks light, pulsing
const pore = (x, y, r, begin = 0, dur = 2) => `<circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="url(#gc-bloom)"><animate attributeName="opacity" values=".35;.9;.35" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></circle><circle cx="${x}" cy="${y}" r="${r}" fill="url(#gc-pore)"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#0a0408" stroke-width=".25"/>`;
// a glossy black eye with a green glint
const eye = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gc-eye)"/><circle cx="${f(x - r * 0.35)}" cy="${f(y - r * 0.35)}" r="${f(r * 0.22)}" fill="#f4ffd0" opacity=".85"/>`;
// spines along an edge (points on a path), pointing outward from a centre
function spines(pts, cx, cy, len, w = 0.9) {
  return pts.map(([x, y]) => { const a = Math.atan2(y - cy, x - cx), nx = Math.cos(a), ny = Math.sin(a), tx = -ny * w / 2, ty = nx * w / 2;
    return `<path d="M${f(x + tx)},${f(y + ty)} L${f(x + nx * len)},${f(y + ny * len)} L${f(x - tx)},${f(y - ty)} Z" fill="url(#gc-chitin2)"/><path d="M${f(x + tx)},${f(y + ty)} L${f(x + nx * len)},${f(y + ny * len)}" stroke="#d98ab8" stroke-opacity=".35" stroke-width=".18"/>`; }).join("");
}
const onEll = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (n - 1); return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
// a jointed, tapering insect leg with a claw, stepping
function leg(x0, y0, x1, y1, side, begin, dur = 0.7, w = 1) {
  const kx = (x0 + x1) / 2 + side * 1.6, ky = Math.min(y0, y1) - 1.8 * w;
  return `<g><path d="M${x0},${y0} L${f(kx)},${f(ky)}" stroke="#0a0408" stroke-width="${1.5 * w}" stroke-linecap="round"/><path d="M${f(kx)},${f(ky)} L${x1},${y1}" stroke="#0a0408" stroke-width="${0.9 * w}" stroke-linecap="round"/>
    <path d="M${x0},${y0} L${f(kx)},${f(ky)} L${x1},${y1}" fill="none" stroke="#8a4a72" stroke-opacity=".55" stroke-width="${0.3 * w}"/><circle cx="${f(kx)}" cy="${f(ky)}" r="${0.6 * w}" fill="#2a1022"/>
    <path d="M${x1},${y1} l${side * 0.9 * w},${0.9 * w}" stroke="#0a0408" stroke-width="${0.5 * w}" stroke-linecap="round"/>
    <animateTransform attributeName="transform" type="rotate" values="0 ${x0} ${y0};${side * 8} ${x0} ${y0};0 ${x0} ${y0}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></g>`;
}
// overlapping plates down a body, each a lit shell
function plates(cx, y0, y1, w0, w1, n) {
  let s = "";
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1 || 1), y = y0 + (y1 - y0) * t, w = w0 + (w1 - w0) * Math.sin(t * Math.PI), h = (y1 - y0) / n * 1.45;
    s += shell(`M${f(cx - w)},${f(y + h * 0.3)} Q${f(cx)},${f(y - h * 0.75)} ${f(cx + w)},${f(y + h * 0.3)} Q${f(cx)},${f(y + h * 0.7)} ${f(cx - w)},${f(y + h * 0.3)} Z`);
  }
  return s;
}

/* ---------- 1. Madre: the mother ship, a giant that lands and becomes the hive ---------- */
export function madre() {
  let s = shadow(ell(0, 4, 30, 58), 5, 8, 0.6);
  for (let i = -3; i <= 3; i++) s += `<g><path d="M${i * 4},50 Q${i * 6},62 ${i * 5 + 2},74" fill="none" stroke="#12060e" stroke-width="${1.8 - Math.abs(i) * 0.2}" stroke-linecap="round"/><circle cx="${i * 5 + 2}" cy="74" r=".9" fill="#c6ff5a" filter="url(#gc-glowf)"/><animateTransform attributeName="transform" type="rotate" values="${-6 + i} ${i * 4} 50;${6 + i} ${i * 4} 50;${-6 + i} ${i * 4} 50" dur="${2.4 + Math.abs(i) * 0.3}s" repeatCount="indefinite"/></g>`;
  // membrane wings: dark, veined, quivering
  for (const sd of [-1, 1]) s += `<g><path d="M${sd * 14},-24 Q${sd * 48},-4 ${sd * 38},36 Q${sd * 26},22 ${sd * 16},24 Z" fill="url(#gc-membrane)" stroke="#d98ab8" stroke-opacity=".3" stroke-width=".35"/>
    <path d="M${sd * 15},-20 Q${sd * 36},-2 ${sd * 34},30 M${sd * 15},-10 Q${sd * 30},6 ${sd * 27},26 M${sd * 16},0 Q${sd * 24},12 ${sd * 21},24 M${sd * 24},-10 l${sd * 4},6 M${sd * 28},6 l${sd * 4},4" fill="none" stroke="#c070a0" stroke-opacity=".35" stroke-width=".3"/>
    <animateTransform attributeName="transform" type="scale" values="1 1;1.04 1;1 1" dur="1.6s" repeatCount="indefinite"/></g>`;
  s += `<g>${breathe(0.015, 3.4)}`;
  s += shell(ell(0, 4, 25, 53), "url(#gc-chitin2)");
  s += spines(onEll(0, 4, 25, 53, -2.6, -0.55, 9), 0, 4, 5) + spines(onEll(0, 4, 25, 53, 0.55, 2.6, 9), 0, 4, 5);
  s += plates(0, -34, 46, 17, 23, 10);
  // a ridge of spines down the back, and two rows of pores glowing between the plates
  s += Array.from({ length: 9 }, (_, i) => { const y = -28 + i * 9; return `<path d="M-1.2,${y + 2} L0,${y - 3} L1.2,${y + 2} Z" fill="#12060e"/><path d="M0,${y - 3} L-1.2,${y + 2}" stroke="#e8a0c8" stroke-opacity=".4" stroke-width=".2"/>`; }).join("");
  for (let i = 0; i < 8; i++) { const y = -24 + i * 9.4; s += pore(-7.6, y, 1, i * 0.2) + pore(7.6, y, 1, i * 0.2 + 0.1); }
  // the head: a horned crown and a cluster of small glossy eyes
  s += shell("M-15,-38 Q-10,-56 0,-60 Q10,-56 15,-38 Q0,-44 -15,-38 Z");
  s += spines([[-11, -46], [11, -46], [-6, -54], [6, -54]], 0, -42, 6, 1.4);
  for (const [x, y, r] of [[-4.4, -48, 1.8], [4.4, -48, 1.8], [-1.6, -52.6, 1.2], [1.6, -52.6, 1.2], [-7.6, -44, 1.1], [7.6, -44, 1.1]]) s += eye(x, y, r);
  s += `</g>`;
  return `<g>${s}</g>`;
}

/* ---------- 2. Espora: the scout, a seed pod half open on a glowing core ---------- */
export function espora() {
  let s = shadow(ell(0, 0, 4.4, 5), 3, 6, 0.4);
  for (const [x, l] of [[-1.6, 9], [0, 11], [1.6, 8.5]]) s += `<g><path d="M${x},3 Q${x * 2.2},${3 + l / 2} ${x},${3 + l}" fill="none" stroke="#12060e" stroke-width=".5" stroke-linecap="round"/><circle cx="${x}" cy="${3 + l}" r=".45" fill="#c6ff5a" filter="url(#gc-glowf)"/><animateTransform attributeName="transform" type="rotate" values="-14 ${x} 3;14 ${x} 3;-14 ${x} 3" dur="${1.2 + x * 0.1}s" repeatCount="indefinite"/></g>`;
  for (const sd of [-1, 1]) s += `<g><path d="M${sd * 3},-1 Q${sd * 10},-5 ${sd * 8},3 Q${sd * 5},2 ${sd * 3},2 Z" fill="url(#gc-membrane)" stroke="#d98ab8" stroke-opacity=".35" stroke-width=".25"/><path d="M${sd * 3.4},0 Q${sd * 7},-2 ${sd * 7.6},2" stroke="#c070a0" stroke-opacity=".4" stroke-width=".2" fill="none"/><animateTransform attributeName="transform" type="rotate" values="0 ${sd * 3} 0;${sd * 18} ${sd * 3} 0;0 ${sd * 3} 0" dur=".45s" repeatCount="indefinite"/></g>`;
  // the core glowing through the split
  s += `<circle cx="0" cy="0" r="6" fill="url(#gc-bloom)"><animate attributeName="opacity" values=".5;1;.5" dur="1.4s" repeatCount="indefinite"/></circle>`;
  s += `<ellipse cx="0" cy="0" rx="1.6" ry="3.4" fill="url(#gc-pore)"/>`;
  // the two halves of the pod, breathing apart
  for (const sd of [-1, 1]) s += `<g>${shell(`M0,-4.6 Q${sd * 5.2},-3 ${sd * 4.4},1.6 Q${sd * 3},4.8 0,4.8 Q${sd * 1.6},0 0,-4.6 Z`)}<animateTransform attributeName="transform" type="translate" values="0 0;${sd * 0.5} 0;0 0" dur="1.4s" repeatCount="indefinite"/></g>`;
  s += `<path d="M-1,-5 L-6,-16 L6,-16 L1,-5 Z" fill="#9dff3a" opacity=".1"><animate attributeName="opacity" values=".04;.16;.04" dur="1.6s" repeatCount="indefinite"/></path>`;
  return `<g>${s}</g>`;
}

/* ---------- 3. Mandíbula: works surface veins with serrated jaws ---------- */
export function mandibula() {
  let s = shadow(ell(0, 2, 10, 16), 2.4, 3.4, 0.6);
  for (const [y, b] of [[-6, 0], [2, 0.23], [10, 0.46]]) { s += leg(-6.4, y, -15, y + 3, -1, b); s += leg(6.4, y, 15, y + 3, 1, b + 0.35); }
  // serrated mandibles, opening and closing
  for (const sd of [-1, 1]) {
    // a stag-beetle pincer: wide at the base, curving out and hooking in, teeth on the inner edge
    const d = `M${sd * 2},-12 Q${sd * 10.4},-15.6 ${sd * 7.4},-24 Q${sd * 5.4},-28.4 ${sd * 0.8},-27.4 L${sd * 3.4},-24.6 L${sd * 2.4},-23 L${sd * 4},-21.6 L${sd * 2.8},-19.8 L${sd * 4.2},-18 L${sd * 1.2},-13.2 Z`;
    s += `<g>${shell(d)}<animateTransform attributeName="transform" type="rotate" values="0 ${sd * 2} -12;${sd * 14} ${sd * 2} -12;0 ${sd * 2} -12" dur=".6s" repeatCount="indefinite"/></g>`;
  }
  s += `<g>${breathe(0.02, 1.8)}`;
  s += shell(ell(0, 3, 9.4, 14.4), "url(#gc-chitin2)");
  // wing cases split down the middle, spined edges
  s += shell("M-0.4,-4 Q-9.6,-2 -8.4,10 Q-6,17 -0.4,17.6 Z") + shell("M0.4,-4 Q9.6,-2 8.4,10 Q6,17 0.4,17.6 Z");
  s += spines(onEll(0, 3, 9.4, 14.4, -0.3, 1.2, 4), 0, 3, 2.6) + spines(onEll(0, 3, 9.4, 14.4, 1.94, 3.44, 4), 0, 3, 2.6);
  s += pore(-3.6, 6, 0.7, 0) + pore(3.6, 9, 0.7, 0.6);
  s += shell("M-6.4,-9 Q-5,-15.6 0,-16 Q5,-15.6 6.4,-9 Q0,-6 -6.4,-9 Z");
  s += eye(-2.6, -12.2, 0.9) + eye(2.6, -12.2, 0.9) + eye(-4.2, -10.6, 0.55) + eye(4.2, -10.6, 0.55);
  s += `</g>`;
  for (const [dx, dy] of [[-3, -30], [2, -31], [0, -33]]) s += `<circle cx="${dx}" cy="${dy}" r=".6" fill="#cfc6b8"><animate attributeName="opacity" values="0;1;0" dur=".6s" begin="${dx * 0.05 + 0.2}s" repeatCount="indefinite"/></circle>`;
  return `<g>${s}</g>`;
}

/* ---------- 4. Gusano excavador: a worm that bores into the deep veins ---------- */
export function gusano() {
  let s = `<circle cx="0" cy="-13" r="14" fill="#0a0408" opacity=".55" filter="url(#gc-blur)"/>`;
  s += `<path d="M-6,-24 l-5,-4 l-2,-5 M7,-23 l4,-6 l5,-1 M-10,-12 l-7,1 l-3,4 M10,-10 l6,3" stroke="#9dff3a" stroke-opacity=".35" stroke-width=".5" fill="none" filter="url(#gc-glowf)"/>`;
  s += shadow("M-9,-2 h18 v32 h-18z", 2.4, 3.4, 0.55);
  // segments, with light leaking from the seams between them
  for (let i = 7; i >= 0; i--) {
    const y = -5 + i * 4.4, r = 8.4 - i * 0.55;
    s += `<g><ellipse cx="0" cy="${f(y - 1.8)}" rx="${f(r * 0.85)}" ry="1" fill="#b4ff3c" opacity=".55" filter="url(#gc-glowf)"/>${shell(ell(0, y, f(r), 3.2), "url(#gc-chitin2)")}${spines([[-r * 0.98, y], [r * 0.98, y]], 0, y, 1.6, 0.8)}
      <animateTransform attributeName="transform" type="translate" values="0 0;${i % 2 ? 0.5 : -0.5} 0;0 0" dur="1s" begin="${f(i * 0.12)}s" repeatCount="indefinite"/></g>`;
  }
  // the head: an armoured ring, a maw of teeth turning
  s += shell(ell(0, -12, 9, 9));
  s += `<circle cx="0" cy="-12" r="6.2" fill="#050205"/>`;
  s += `<g>${Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return `<path d="M${f(Math.cos(a) * 6.2)},${f(-12 + Math.sin(a) * 6.2)} L${f(Math.cos(a + 0.12) * 2.6)},${f(-12 + Math.sin(a + 0.12) * 2.6)} L${f(Math.cos(a + 0.3) * 6.2)},${f(-12 + Math.sin(a + 0.3) * 6.2)} Z" fill="#d8ccb8"/><path d="M${f(Math.cos(a) * 6.2)},${f(-12 + Math.sin(a) * 6.2)} L${f(Math.cos(a + 0.12) * 2.6)},${f(-12 + Math.sin(a + 0.12) * 2.6)}" stroke="#fff" stroke-opacity=".5" stroke-width=".2"/>`; }).join("")}<animateTransform attributeName="transform" type="rotate" from="0 0 -12" to="360 0 -12" dur="2.4s" repeatCount="indefinite"/></g>`;
  s += pore(0, -12, 1.6, 0, 1);
  return `<g>${s}</g>`;
}

/* ---------- 5. Rumiante: grazes fertile ground for food ---------- */
export function rumiante() {
  let s = shadow(ell(0, 4, 14, 15), 2.4, 3.4, 0.6);
  for (const [y, b] of [[-2, 0], [6, 0.3], [14, 0.6]]) { s += leg(-11, y, -17.6, y + 2, -1, b, 1); s += leg(11, y, 17.6, y + 2, 1, b + 0.5, 1); }
  // a fringe of thin feeding tentacles with glowing tips, sweeping
  for (let i = -6; i <= 6; i++) s += `<g><path d="M${f(i * 1.5)},-9 Q${f(i * 1.9)},-14 ${f(i * 2.1)},-18.5" fill="none" stroke="#12060e" stroke-width=".55" stroke-linecap="round"/><circle cx="${f(i * 2.1)}" cy="-18.5" r=".45" fill="#c6ff5a" filter="url(#gc-glowf)"/><animateTransform attributeName="transform" type="rotate" values="${-10 + i} ${f(i * 1.5)} -9;${10 + i} ${f(i * 1.5)} -9;${-10 + i} ${f(i * 1.5)} -9" dur="${f(0.9 + Math.abs(i) * 0.05)}s" begin="${f(i * 0.05)}s" repeatCount="indefinite"/></g>`;
  s += `<g>${breathe(0.025, 2.2)}`;
  s += shell(ell(0, 4, 13, 14.6), "url(#gc-chitin2)");
  s += spines(onEll(0, 4, 13, 14.6, -0.7, 1.4, 5), 0, 4, 2.2) + spines(onEll(0, 4, 13, 14.6, 1.74, 3.84, 5), 0, 4, 2.2);
  // stomach sacs glowing between the back plates
  for (const [x, y, i] of [[0, -1, 0], [0, 5, 1], [0, 11, 2]]) s += `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="3" fill="url(#gc-bloom)"><animate attributeName="opacity" values=".4;.9;.4" dur="1.8s" begin="${i * 0.3}s" repeatCount="indefinite"/></ellipse><ellipse cx="${x}" cy="${y}" rx="2.4" ry="2" fill="url(#gc-egg)"/>`;
  s += `<g opacity=".78">${plates(0, -7, 17, 11, 12, 6)}</g>`;
  s += shell("M-8,-6 Q0,-12.6 8,-6 Q0,-3 -8,-6 Z") + eye(-2.6, -7.4, 0.8) + eye(2.6, -7.4, 0.8);
  s += `</g>`;
  return `<g>${s}</g>`;
}

/* ---------- 6. Larva: the worker, an armoured grub ---------- */
export function larva() {
  let s = shadow(ell(0, 1, 4, 7), 1.4, 2, 0.55);
  for (let i = 4; i >= 0; i--) {
    const y = f(-3.6 + i * 2.3), r = f(3.4 - Math.abs(i - 1.5) * 0.4);
    s += `<g><ellipse cx="0" cy="${f(y - 0.9)}" rx="${f(r * 0.8)}" ry=".5" fill="#b4ff3c" opacity=".5" filter="url(#gc-glowf)"/>${shell(ell(0, y, r, 1.6), "url(#gc-chitin2)")}
      <animateTransform attributeName="transform" type="scale" values="1 1;1.1 .92;1 1" dur=".9s" begin="${f(i * 0.12)}s" repeatCount="indefinite"/></g>`;
  }
  for (const y of [-2.6, -0.4]) for (const sd of [-1, 1]) s += `<path d="M${sd * 3},${y} l${sd * 1.4},.6" stroke="#0a0408" stroke-width=".4" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" values="0 ${sd * 3} ${y};${sd * 20} ${sd * 3} ${y};0 ${sd * 3} ${y}" dur=".4s" repeatCount="indefinite"/></path>`;
  s += shell(ell(0, -5.8, 2.3, 2));
  for (const sd of [-1, 1]) s += `<path d="M${sd * 0.8},-7.6 q${sd * 1.6},-1 ${sd * 0.6},-2.4" fill="none" stroke="#d8ccb8" stroke-width=".45" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" values="0 ${sd * 0.8} -7.6;${sd * 22} ${sd * 0.8} -7.6;0 ${sd * 0.8} -7.6" dur=".35s" repeatCount="indefinite"/></path>`;
  s += eye(-0.9, -6.4, 0.5) + eye(0.9, -6.4, 0.5);
  return `<g>${s}</g>`;
}

/* ---------- 7. Buche: the carrier, a beetle with a swollen belly full of ore ---------- */
export function buche(load = ["#d9d4cc", "#c9864f"]) {
  let s = shadow(ell(0, 6, 14, 24), 3, 4.4, 0.6);
  for (const [y, b] of [[-10, 0], [0, 0.3], [10, 0.6]]) { s += leg(-8.4, y, -18, y + 4, -1, b, 0.9, 1.2); s += leg(8.4, y, 18, y + 4, 1, b + 0.45, 0.9, 1.2); }
  s += `<g>${breathe(0.04, 1.6)}`;
  // the belly: a dark membrane stretched over the load; ore shows as silhouettes lit from inside
  s += `<path d="${ell(0, 10, 13, 17)}" fill="#12050e"/>`;
  const lumps = [[-5, 4, 2.6], [1, 2, 3], [5.6, 6, 2.2], [-3, 11, 3], [3.4, 12, 2.8], [-6, 17, 2], [0.6, 19, 2.6], [5.4, 18, 2]];
  lumps.forEach(([x, y, r], i) => { s += `<path d="M${f(x - r)},${y} L${f(x - r * 0.4)},${f(y - r * 0.9)} L${f(x + r * 0.7)},${f(y - r * 0.6)} L${f(x + r)},${f(y + r * 0.3)} L${f(x + r * 0.2)},${f(y + r * 0.9)} L${f(x - r * 0.8)},${f(y + r * 0.6)} Z" fill="${load[i % load.length]}" opacity=".7"/>`; });
  s += `<ellipse cx="0" cy="11" rx="9" ry="12" fill="url(#gc-bloom)" opacity=".35"><animate attributeName="opacity" values=".2;.45;.2" dur="1.6s" repeatCount="indefinite"/></ellipse>`;
  s += `<path d="${ell(0, 10, 13, 17)}" fill="url(#gc-belly)"/><path d="${ell(0, 10, 13, 17)}" fill="url(#gc-sheen)"/>`;
  s += `<path d="M-9,0 Q-12.4,10 -8,23 M9,0 Q12.4,10 8,23 M-4,-4 Q-6,10 -3,26 M4,-4 Q6,10 3,26" stroke="#9a3a6a" stroke-opacity=".7" stroke-width=".45" fill="none"/></g>`;
  // the armoured front and head
  s += shell("M-9.4,-5 Q-11.4,-16 -6,-20.4 Q0,-24 6,-20.4 Q11.4,-16 9.4,-5 Q0,-2 -9.4,-5 Z", "url(#gc-chitin2)") + plates(0, -18, -7, 6, 8.4, 3);
  s += spines([[-9.6, -12], [9.6, -12], [-8, -18], [8, -18]], 0, -12, 2.4);
  s += shell("M-4.4,-20.6 Q0,-27.6 4.4,-20.6 Q0,-19 -4.4,-20.6 Z") + eye(-1.6, -22.4, 0.85) + eye(1.6, -22.4, 0.85);
  s += pore(0, -12, 0.8, 0.3);
  return `<g transform="scale(1.4)">${s}</g>`;
}

/* ---------- 8. Criadero: the hatchery, where new creatures are born ---------- */
export function criadero() {
  let s = `<circle cx="0" cy="0" r="46" fill="url(#gc-creep)"><animate attributeName="r" values="44;48;44" dur="4s" repeatCount="indefinite"/></circle>`;
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + 0.3; s += `<path d="M${f(Math.cos(a) * 20)},${f(Math.sin(a) * 18)} Q${f(Math.cos(a + 0.25) * 32)},${f(Math.sin(a + 0.25) * 30)} ${f(Math.cos(a + 0.1) * 44)},${f(Math.sin(a + 0.1) * 42)}" stroke="#9dff3a" stroke-width=".45" fill="none" filter="url(#gc-glowf)"><animate attributeName="stroke-opacity" values=".08;.45;.08" dur="2.6s" begin="${f(i * 0.24)}s" repeatCount="indefinite"/></path>`; }
  s += shadow(ell(0, 0, 29, 27), 3.4, 4.6, 0.65);
  s += `<g>${breathe(0.012, 3.2)}`;
  // the mound: ridged lobes of grown chitin, spined, around a pit
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, x = f(Math.cos(a) * 19), y = f(Math.sin(a) * 17); s += `<g transform="rotate(${f(a * 180 / Math.PI)} ${x} ${y})">${shell(ell(x, y, 12.4, 9.6), "url(#gc-chitin2)")}<path d="M${f(x - 8)},${y} Q${x},${f(y - 6)} ${f(x + 8)},${y}" stroke="#e8a0c8" stroke-opacity=".25" stroke-width=".3" fill="none"/></g>`; }
  s += spines(onEll(0, 0, 30, 27, 0, Math.PI * 2 * 0.95, 16), 0, 0, 4, 1.3);
  // the pit: a glowing pool and eggs around it, pulsing in turn
  s += `<ellipse cx="0" cy="0" rx="13.6" ry="11.6" fill="#050205"/><ellipse cx="0" cy="1" rx="16" ry="13" fill="url(#gc-bloom)"><animate attributeName="opacity" values=".4;.85;.4" dur="2.4s" repeatCount="indefinite"/></ellipse><ellipse cx="0" cy="1" rx="7.4" ry="5.6" fill="url(#gc-pool)"/>`;
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.5, x = f(Math.cos(a) * 10.4), y = f(Math.sin(a) * 8.6); s += `<g transform="rotate(${f(a * 180 / Math.PI + 90)} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="2.3" ry="3.1" fill="url(#gc-egg)"><animate attributeName="opacity" values=".65;1;.65" dur="1.6s" begin="${f(i * 0.23)}s" repeatCount="indefinite"/></ellipse><ellipse cx="${f(x - 0.7)}" cy="${f(y - 1.1)}" rx=".6" ry=".9" fill="#fff" opacity=".35"/></g>`; }
  s += `</g>`;
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 - 1.2, x = f(Math.cos(a) * 29), y = f(Math.sin(a) * 26); s += `<g><path d="M${x},${y} q${f(Math.cos(a) * 6)},${f(Math.sin(a) * 6 - 3)} ${f(Math.cos(a) * 11)},${f(Math.sin(a) * 11)}" stroke="#12060e" stroke-width="1" stroke-linecap="round" fill="none"/><circle cx="${f(x + Math.cos(a) * 11)}" cy="${f(y + Math.sin(a) * 11)}" r=".7" fill="#c6ff5a" filter="url(#gc-glowf)"/><animateTransform attributeName="transform" type="rotate" values="-12 ${x} ${y};12 ${x} ${y};-12 ${x} ${y}" dur="${f(2 + i * 0.2)}s" repeatCount="indefinite"/></g>`; }
  return `<g>${s}</g>`;
}

export const COLMENA = [
  { id: "madre", name: "Madre", role: "Nave nodriza", job: "Una criatura gigante que cruza el espacio; al posarse se vuelve la colmena.", draw: madre },
  { id: "espora", name: "Espora", role: "Explorador", job: "Una vaina entreabierta que flota con sus aletas y siente lo que hay bajo la niebla.", draw: espora },
  { id: "mandibula", name: "Mandíbula", role: "Extractor de superficie", job: "Un escarabajo que muerde la roca de las vetas con sus tenazas dentadas.", draw: mandibula },
  { id: "gusano", name: "Gusano excavador", role: "Extractor profundo", job: "Se hunde girando su boca de dientes hasta las vetas profundas.", draw: gusano },
  { id: "rumiante", name: "Rumiante", role: "Cosechador", job: "Pasta los suelos fértiles con sus tentáculos y guarda el alimento en sus sacos.", draw: rumiante },
  { id: "larva", name: "Larva", role: "Obrero", job: "Pequeña, blindada y sin descanso: mastica, carga y cuida la colmena.", draw: larva },
  { id: "buche", name: "Buche", role: "Transporte de carga", job: "Lleva el mineral dentro de su vientre, que brilla desde adentro.", draw: buche },
  { id: "criadero", name: "Criadero", role: "Fábrica", job: "De sus huevos nacen las criaturas; su tierra viva se extiende alrededor.", draw: criadero },
];

// Frutillitas: the slot machine maths. Two machines on fixed reel strips, so the odds are real and the house wins
// in the long run, like in a real casino (about 95 of every 100 chips come back). Chips here are never real money.
// Clásica: 3 reels, 3 rows, up to 9 lines; three of a kind on a line, and cherries from the left.
// Gran Frutilla: 5 reels, up to 20 lines, the strawberry is wild (stands for any fruit), three or more stars anywhere
// pay and give free spins that pay double.
export const SYM = {
  "7": { name: "Siete" }, BAR: { name: "BAR" }, bell: { name: "Campana", e: "🔔" }, melon: { name: "Sandía", e: "🍉" },
  straw: { name: "Frutilla", e: "🍓" }, orange: { name: "Naranja", e: "🍊" }, lemon: { name: "Limón", e: "🍋" }, cherry: { name: "Cereza", e: "🍒" },
  star: { name: "Estrella", e: "⭐" },
};
// spread each symbol evenly along the strip, so the same symbol rarely sits next to itself
function strip(counts, seed) {
  const L = Object.values(counts).reduce((a, b) => a + b, 0), out = [];
  const slots = [];
  for (const [s, c] of Object.entries(counts)) for (let i = 0; i < c; i++) slots.push({ s, pos: (i + ((seed * 7 + s.length * 3) % 10) / 10) / c });
  slots.sort((a, b) => a.pos - b.pos || (a.s < b.s ? -1 : 1));
  for (const x of slots) out.push(x.s);
  return out.slice(0, L);
}
export const MACHINES = {
  clasica: {
    name: "Clásica", reels: 3, rows: 3,
    lines: [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0], [0, 1, 0], [2, 1, 2], [1, 0, 1], [1, 2, 1]],
    strips: [
      strip({ "7": 1, BAR: 2, bell: 3, melon: 3, straw: 4, orange: 4, lemon: 5, cherry: 6 }, 1),
      strip({ "7": 1, BAR: 2, bell: 3, melon: 3, straw: 4, orange: 5, lemon: 5, cherry: 3 }, 2),
      strip({ "7": 1, BAR: 2, bell: 3, melon: 4, straw: 4, orange: 4, lemon: 5, cherry: 3 }, 3),
    ],
    three: { "7": 200, BAR: 80, bell: 40, melon: 30, straw: 24, orange: 20, lemon: 16, cherry: 12 },
    cherries: [2, 5],               // one cherry on the first reel, two on the first two
  },
  gran: {
    name: "Gran Frutilla", reels: 5, rows: 3, wild: "straw", scatter: "star",
    lines: [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 0, 1, 2, 1],
      [1, 2, 1, 0, 1], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2], [0, 1, 1, 1, 0], [2, 1, 1, 1, 2], [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 2, 0, 2, 0], [2, 0, 2, 0, 2], [0, 2, 2, 2, 0]],
    strips: [0, 3, 3, 3, 2].map((w, i) => strip(Object.assign({ "7": 2, BAR: 3, bell: 3, melon: 4, orange: 5, lemon: 5, cherry: 6, star: 1 }, w ? { straw: w } : {}), i + 4)),
    pays: { "7": [35, 140, 700], BAR: [20, 70, 280], bell: [14, 40, 160], melon: [10, 35, 110], orange: [7, 20, 70], lemon: [5, 16, 55], cherry: [4, 14, 40], straw: [40, 180, 1000] },
    stars: { 3: [2, 8], 4: [10, 12], 5: [50, 20] },   // stars: [times the total bet, free spins]
    fsMult: 2,
  },
};
// one spin: bet per line × lines. free: this is a free spin (no cost, wins ×2, stars pay but give no more spins)
export function spin(id, perLine, nLines, rand = Math.random, free = false) {
  const M = MACHINES[id], stops = M.strips.map((s) => Math.floor(rand() * s.length));
  const grid = stops.map((st, r) => Array.from({ length: M.rows }, (_, k) => M.strips[r][(st + k) % M.strips[r].length]));
  const lines = M.lines.slice(0, Math.max(1, Math.min(M.lines.length, nLines))), wins = [];
  const mult = free ? M.fsMult || 1 : 1;
  lines.forEach((ln, li) => {
    const syms = ln.map((row, r) => grid[r][row]);
    let pay = 0, n = 0, sym = null;
    if (M.reels === 3) {
      if (syms[0] === syms[1] && syms[1] === syms[2]) { sym = syms[0]; n = 3; pay = M.three[sym]; }
      else if (syms[0] === "cherry") { sym = "cherry"; n = syms[1] === "cherry" ? 2 : 1; pay = M.cherries[n - 1]; }
    } else {
      const first = syms.find((s) => s !== M.wild);
      if (first !== M.scatter) {
        const target = first || M.wild;
        let k = 0; while (k < 5 && (syms[k] === target || syms[k] === M.wild)) k++;
        let w = 0; while (w < 5 && syms[w] === M.wild) w++;
        const a = k >= 3 && M.pays[target] ? M.pays[target][k - 3] : 0, b = w >= 3 ? M.pays[M.wild][w - 3] : 0;
        if (a >= b && a) { pay = a; n = k; sym = target; } else if (b) { pay = b; n = w; sym = M.wild; }
      }
    }
    if (pay) wins.push({ line: li, sym, n, pay: pay * perLine * mult, cells: ln.slice(0, n).map((row, r) => [r, row]) });
  });
  let starWin = 0, freeSpins = 0, starCells = [];
  if (M.scatter) {
    grid.forEach((col, r) => col.forEach((s, row) => { if (s === M.scatter) starCells.push([r, row]); }));
    const st = M.stars[Math.min(5, starCells.length)];
    if (st) { starWin = st[0] * perLine * lines.length * mult; if (!free) freeSpins = st[1]; }
  }
  const total = wins.reduce((a, w) => a + w.pay, 0) + starWin;
  return { stops, grid, wins, starWin, starCells: starWin ? starCells : [], freeSpins, total, cost: free ? 0 : perLine * lines.length };
}

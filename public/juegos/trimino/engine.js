// Triminó: 56 triangular tiles with a number 0 to 5 in each corner. Shared by the server and the browser.
// 2 to 4 players (9 tiles each with 2 players, 7 with 3 or 4). The highest triple opens (or, with no triple, the
// tile with the highest sum). A tile goes next to the ones on the table sharing at least one full side, and every
// corner it touches must show the same number. Placing a tile scores the sum of its three numbers; opening with a
// triple adds 10 (30 for the triple zero); closing a hexagon (six tiles around one point) adds 50.
// With no tile that fits you draw (-5 each, up to 3); if you still can't play you pass (-10).
// Emptying your hand adds 25 plus what the rivals have left. If the pool is empty and everyone passes in a row,
// the lowest hand takes what the others have left. The game is to 300.
//
// The board is a triangular grid. Cell (r,c) points up when r+c is even, down otherwise.
// Corners are lattice points (y,x) with x+y odd; a cell's corners are listed clockwise.
// A tile is "a-b-c" with a <= b <= c, read clockwise; turning it (rot 0..2) changes which corner gets which number.

export const MAX_PLAYERS = 4, TARGET = 300, MAX_DRAWS = 3;
export const nums = (t) => String(t).split("-").map(Number);
export const sum = (t) => nums(t).reduce((a, b) => a + b, 0);
export const isTriple = (t) => { const [a, b, c] = nums(t); return a === b && b === c; };
export const up = (r, c) => ((r + c) % 2 + 2) % 2 === 0;

export function buildSet() {
  const d = [];
  for (let a = 0; a <= 5; a++) for (let b = a; b <= 5; b++) for (let c = b; c <= 5; c++) d.push(`${a}-${b}-${c}`);
  return d;
}
export function shuffle(a, rand = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const fail = (msg) => { const e = new Error(msg); e.user = true; throw e; };
const say = (s, text) => { s.log = [text].concat(s.log || []).slice(0, 10); };
const mk = (p) => ({ id: p.id, name: String(p.name || "Jugador").slice(0, 24), keyHash: p.keyHash, hand: [], score: 0 });
export const ck = (r, c) => `${r},${c}`;
export const parse = (k) => k.split(",").map(Number);

// the three corners of a cell, clockwise
export function corners(r, c) {
  return up(r, c) ? [[r, c + 1], [r + 1, c + 2], [r + 1, c]] : [[r, c], [r, c + 2], [r + 1, c + 1]];
}
export function neighbors(r, c) {
  return up(r, c) ? [[r, c - 1], [r, c + 1], [r + 1, c]] : [[r, c - 1], [r, c + 1], [r - 1, c]];
}
// the six cells around a corner point
export function around(y, x) { return [[y, x - 1], [y - 1, x], [y - 1, x - 2], [y, x], [y, x - 2], [y - 1, x - 1]]; }
// the numbers a tile shows on each corner of the cell, for a turn
export function placed(t, rot) { const n = nums(t); return [0, 1, 2].map((i) => n[(i + rot) % 3]); }

// the value at each corner point of the board
export function cornerMap(board) {
  const m = new Map();
  for (const k in board) { const [r, c] = parse(k), v = placed(board[k].t, board[k].rot); corners(r, c).forEach(([y, x], i) => m.set(`${y},${x}`, v[i])); }
  return m;
}
// can tile t go on cell (r,c) with this turn
export function fits(board, cm, t, r, c, rot) {
  if (board[ck(r, c)]) return false;
  const empty = !Object.keys(board).length;
  if (empty) return r === 0 && c === 0;
  if (!neighbors(r, c).some(([a, b]) => board[ck(a, b)])) return false;
  const v = placed(t, rot);
  return corners(r, c).every(([y, x], i) => !cm.has(`${y},${x}`) || cm.get(`${y},${x}`) === v[i]);
}
// empty cells next to the tiles on the table
export function spots(board) {
  if (!Object.keys(board).length) return [[0, 0]];
  const out = new Map();
  for (const k in board) { const [r, c] = parse(k); for (const [a, b] of neighbors(r, c)) if (!board[ck(a, b)]) out.set(ck(a, b), [a, b]); }
  return [...out.values()];
}
// every legal move with these tiles: [{ t, r, c, rot }]
export function moves(board, tiles, only) {
  const cm = cornerMap(board), sp = spots(board), out = [];
  const list = only ? [only] : [...new Set(tiles)];
  for (const t of list) for (const [r, c] of sp) for (let rot = 0; rot < 3; rot++) if (fits(board, cm, t, r, c, rot)) out.push({ t, r, c, rot });
  return out;
}
// hexagons the tile would close at (r,c)
export function hexagons(board, r, c) {
  let n = 0;
  for (const [y, x] of corners(r, c)) {
    const cells = around(y, x);
    if (cells.every(([a, b]) => (a === r && b === c) || board[ck(a, b)])) n++;
  }
  return n;
}
export function points(board, t, r, c, first) {
  let p = sum(t);
  if (first && isTriple(t)) p += t === "0-0-0" ? 30 : 10;
  p += 50 * hexagons(board, r, c);
  return p;
}

export function newGame(code, host) {
  return { code, game: "trimino", phase: "lobby", stage: null, hostId: host.id, players: [mk(host)], pool: [], board: {},
    turn: 0, draws: 0, passes: 0, round: 0, must: null, starter: null, result: null, winner: null, last: null, log: [], version: 0 };
}
export function join(s, p) {
  const i = s.players.findIndex((x) => x.id === p.id);
  if (i >= 0) { s.players[i].name = String(p.name || s.players[i].name).slice(0, 24); return i; }
  if (s.phase !== "lobby") fail("La partida ya empezó");
  if (s.players.length >= MAX_PLAYERS) fail("La mesa está llena (máximo 4)");
  s.players.push(mk(p));
  say(s, `${p.name} se unió`);
  return s.players.length - 1;
}
function deal(s, rand) {
  const set = shuffle(buildSet(), rand), n = s.players.length === 2 ? 9 : 7;
  for (const p of s.players) p.hand = set.splice(0, n);
  s.pool = set; s.board = {}; s.draws = 0; s.passes = 0; s.result = null; s.last = null; s.stage = "hand";
  // the highest triple opens; with no triple, the tile with the highest sum
  let best = null, who = 0;
  s.players.forEach((p, i) => p.hand.forEach((t) => {
    const k = (isTriple(t) ? 100 : 0) + sum(t);
    if (!best || k > best.k) { best = { k, t }; who = i; }
  }));
  s.turn = who; s.must = best.t;
  say(s, `Mano ${s.round + 1}`);
}
export function start(s, pi, rand = Math.random) {
  if (s.players[pi].id !== s.hostId) fail("Solo quien creó la mesa puede empezar");
  if (s.players.length < 2) fail("Se necesitan al menos 2 jugadores");
  if (s.phase === "playing") fail("Ya empezó");
  for (const p of s.players) p.score = 0;
  s.round = 0; s.winner = null; s.phase = "playing";
  deal(s, rand);
}
const nextTurn = (s, pi) => { s.turn = (pi + 1) % s.players.length; s.draws = 0; };

export function act(s, pi, b, rand = Math.random) {
  const a = String(b.action || "");
  if (a === "next") {
    if (s.phase === "finished") return start(s, s.players.findIndex((p) => p.id === s.hostId), rand);
    if (s.stage !== "result") fail("La mano no ha terminado");
    s.round += 1; return deal(s, rand);
  }
  if (s.phase !== "playing" || s.stage !== "hand") fail("No hay una mano en juego");
  if (s.turn !== pi) fail("No es tu turno");
  const p = s.players[pi];
  const can = moves(s.board, p.hand, s.must);
  if (a === "play") {
    const t = String(b.tile || ""), r = Math.round(+b.r), c = Math.round(+b.c), rot = ((Math.round(+b.rot) % 3) + 3) % 3;
    if (!p.hand.includes(t)) fail("Esa ficha no está en tu mano");
    if (s.must && t !== s.must) fail(`La primera ficha tiene que ser la ${s.must.replace(/-/g, " ")}`);
    if (!fits(s.board, cornerMap(s.board), t, r, c, rot)) fail("Esa ficha no calza ahí: cada esquina que toca debe tener el mismo número");
    const first = !Object.keys(s.board).length, gain = points(s.board, t, r, c, first), hex = hexagons(s.board, r, c);
    s.board[ck(r, c)] = { t, rot, by: pi };
    p.hand.splice(p.hand.indexOf(t), 1);
    p.score += gain; s.must = null; s.passes = 0;
    s.last = { by: pi, tile: t, cell: ck(r, c), gain, hex };
    if (hex) say(s, `${p.name} cerró un hexágono: +${gain}`);
    if (!p.hand.length) return endHand(s, pi);
    return nextTurn(s, pi);
  }
  if (a === "draw") {
    if (can.length) fail("Tienes una ficha que calza: juégala");
    if (!s.pool.length) fail("No quedan fichas para robar: pasa");
    if (s.draws >= MAX_DRAWS) fail(`Ya robaste ${MAX_DRAWS}: pasa`);
    p.hand.push(s.pool.shift()); p.score -= 5; s.draws += 1; s.passes = 0;
    s.last = { by: pi, drew: s.draws };
    return;
  }
  if (a === "pass") {
    if (can.length) fail("Tienes una ficha que calza: juégala");
    if (s.pool.length && s.draws < MAX_DRAWS) fail("Primero roba del pozo");
    p.score -= 10; s.passes += 1;
    s.last = { by: pi, passed: true };
    say(s, `${p.name} pasó (-10)`);
    if (!s.pool.length && s.passes >= s.players.length) return endHand(s, null);
    return nextTurn(s, pi);
  }
  fail("Acción desconocida");
}

function endHand(s, winner) {
  const vals = s.players.map((p) => p.hand.reduce((a, t) => a + sum(t), 0));
  let blocked = false;
  if (winner === null) {
    blocked = true;
    const low = Math.min(...vals), who = vals.map((v, i) => (v === low ? i : -1)).filter((i) => i >= 0);
    winner = who.length === 1 ? who[0] : null;
  }
  let gain = 0;
  if (winner !== null) {
    gain = (blocked ? 0 : 25) + vals.reduce((a, v, i) => a + (i === winner ? 0 : v), 0);
    s.players[winner].score += gain;
  }
  s.result = { winner, gain, blocked, vals, hands: s.players.map((p) => p.hand.slice()) };
  s.stage = "result"; s.turn = -1;
  say(s, winner === null ? "Cierre empatado: nadie suma" : `${blocked ? "Cierre: " : "¡Triminó! "}${s.players[winner].name} suma ${gain}`);
  const top = Math.max(...s.players.map((p) => p.score));
  if (top >= TARGET) { s.phase = "finished"; s.winner = s.players.findIndex((p) => p.score === top); say(s, `¡${s.players[s.winner].name} gana la partida!`); }
}

export function view(s, pi) {
  const me = s.players[pi];
  return {
    code: s.code, game: "trimino", phase: s.phase, stage: s.stage, hostId: s.hostId, me: pi, turn: s.turn, round: s.round,
    board: s.board, pool: s.pool.length, draws: s.draws, must: s.must, result: s.result, winner: s.winner, last: s.last, log: s.log, version: s.version,
    canPlay: me && s.stage === "hand" && s.turn === pi ? [...new Set(moves(s.board, me.hand, s.must).map((m) => m.t))] : [],
    players: s.players.map((p, i) => ({ name: p.name, count: p.hand.length, score: p.score, host: p.id === s.hostId, hand: i === pi ? p.hand : null })),
  };
}

/* ---------- the machine ---------- */
// easy usually lays its smallest tile; medium the one that scores most (with some slack);
// hard also weighs the best answer the next player could give
export function botMove(s, pi, lv, rand = Math.random) {
  const p = s.players[pi], ms = moves(s.board, p.hand, s.must);
  if (!ms.length) return s.pool.length && s.draws < MAX_DRAWS ? { action: "draw" } : { action: "pass" };
  const first = !Object.keys(s.board).length;
  if (lv <= 1) {
    // easy: usually lays its smallest tile, so it keeps the big ones in hand
    const pool = rand() < 0.7 ? ms.filter((m) => sum(m.t) === Math.min(...ms.map((x) => sum(x.t)))) : ms;
    const m = pool[Math.floor(rand() * pool.length)]; return { action: "play", tile: m.t, r: m.r, c: m.c, rot: m.rot };
  }
  let best = null, bestV = -1e9;
  for (const m of ms) {
    let v = points(s.board, m.t, m.r, m.c, first);
    if (lv >= 3) {
      // hard: what is the best the next player could answer with, among the tiles it can't see
      const b2 = { ...s.board, [ck(m.r, m.c)]: { t: m.t, rot: m.rot } };
      const seen = new Set(p.hand.concat(Object.values(b2).map((x) => x.t)));
      const unseen = buildSet().filter((t) => !seen.has(t));
      let reply = 0;
      for (const r of moves(b2, unseen)) reply = Math.max(reply, points(b2, r.t, r.r, r.c, false));
      v -= 0.35 * reply;
    } else v += rand() * 9;
    if (v > bestV) { bestV = v; best = m; }
  }
  return { action: "play", tile: best.t, r: best.r, c: best.c, rot: best.rot };
}

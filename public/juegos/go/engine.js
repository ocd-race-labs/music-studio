// Go rules, shared by the page (against the machine) and the server (tables between phones).
// Area scoring (stones on the board plus surrounded empty points) with 6.5 points of komi for white.
// No suicide; a move may not repeat an earlier position (positional superko).
export const MAX_PLAYERS = 2, KOMI = 6.5, SIZES = [9, 13, 19];
const fail = (msg) => { const e = new Error(msg); e.user = true; throw e; };
const say = (s, text) => { s.log = [text].concat(s.log || []).slice(0, 10); };
const mk = (p) => ({ id: p.id, name: String(p.name || "Jugador").slice(0, 24), keyHash: p.keyHash, wins: 0 });
const CH = ".bw";

/* ---------- board helpers: a board is a string of ".", "b", "w"; inside, an Int8Array of 0, 1, 2 ---------- */
const ADJ = {};
export function adj(n) {
  if (ADJ[n]) return ADJ[n];
  const a = [];
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = (i / n) | 0, l = [];
    if (x > 0) l.push(i - 1); if (x < n - 1) l.push(i + 1); if (y > 0) l.push(i - n); if (y < n - 1) l.push(i + n);
    a.push(l);
  }
  return (ADJ[n] = a);
}
export const toArr = (str) => Int8Array.from(str, (ch) => CH.indexOf(ch));
export const toStr = (b) => Array.from(b, (v) => CH[v]).join("");
export function group(b, n, p) {
  const c = b[p], A = adj(n), st = [p], seen = new Set([p]), libs = new Set();
  for (let k = 0; k < st.length; k++) for (const q of A[st[k]]) {
    if (b[q] === 0) libs.add(q); else if (b[q] === c && !seen.has(q)) { seen.add(q); st.push(q); }
  }
  return { stones: st, libs };
}
// plays colour c at p on b (changes b). Returns the number of stones taken, or -1 if the point is taken or it is suicide.
// place.ko is the point that becomes a ko (a single stone taken by a single stone), or -1.
export function place(b, n, p, c) {
  place.ko = -1;
  if (b[p]) return -1;
  b[p] = c;
  const o = 3 - c, A = adj(n);
  let cap = 0, one = -1;
  for (const q of A[p]) if (b[q] === o) {
    const g = group(b, n, q);
    if (!g.libs.size) { for (const s of g.stones) b[s] = 0; cap += g.stones.length; one = g.stones.length === 1 ? g.stones[0] : -2; }
  }
  const mine = group(b, n, p);
  if (!cap && !mine.libs.size) { b[p] = 0; return -1; }
  if (cap === 1 && one >= 0 && mine.stones.length === 1 && mine.libs.size === 1) place.ko = one;
  return cap;
}
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
export const xy = (p, n) => [p % n, (p / n) | 0];
const LETTERS = "ABCDEFGHJKLMNOPQRST";
export const label = (p, n) => LETTERS[p % n] + (n - ((p / n) | 0));

// a point where colour c already has a real eye: every side is c (or the edge) and the corners don't break it
export function isEye(b, n, p, c) {
  if (b[p]) return false;
  for (const q of adj(n)[p]) if (b[q] !== c) return false;
  const [x, y] = xy(p, n); let bad = 0, edge = false;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const X = x + dx, Y = y + dy;
    if (X < 0 || Y < 0 || X >= n || Y >= n) { edge = true; continue; }
    if (b[Y * n + X] === 3 - c) bad++;
  }
  return edge ? bad === 0 : bad < 2;
}

/* ---------- scoring ---------- */
// owner of each point once the dead stones are taken off: 1 black, 2 white, 0 nobody (dame)
export function area(b0, n, dead) {
  const b = Int8Array.from(b0); for (const p of dead || []) b[p] = 0;
  const own = new Int8Array(n * n), A = adj(n), done = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) {
    if (b[i]) { own[i] = b[i]; continue; }
    if (done[i]) continue;
    const reg = [i], touch = new Set(); done[i] = 1;
    for (let k = 0; k < reg.length; k++) for (const q of A[reg[k]]) {
      if (b[q]) touch.add(b[q]); else if (!done[q]) { done[q] = 1; reg.push(q); }
    }
    const who = touch.size === 1 ? [...touch][0] : 0;
    for (const p of reg) own[p] = who;
  }
  let black = 0, white = 0;
  for (let i = 0; i < n * n; i++) if (own[i] === 1) black++; else if (own[i] === 2) white++;
  return { own, black, white: white + KOMI };
}

/* ---------- random games to the end, used to guess dead stones and by the strongest machine ---------- */
export function playout(b0, n, c, rand, ko0 = -1) {
  const b = Int8Array.from(b0), N = n * n, list = new Int16Array(N);
  let passes = 0, ko = ko0, moves = 0;
  while (passes < 2 && moves < N * 3) {
    let m = 0; for (let i = 0; i < N; i++) if (!b[i]) list[m++] = i;
    let played = false;
    for (let t = m; t > 0; t--) {
      const j = Math.floor(rand() * t), p = list[j]; list[j] = list[t - 1];
      if (p === ko || isEye(b, n, p, c)) continue;
      if (place(b, n, p, c) < 0) continue;
      ko = place.ko; played = true; break;
    }
    passes = played ? 0 : passes + 1; if (!played) ko = -1;
    c = 3 - c; moves++;
  }
  return b;
}
// how sure each point is to end up black (+1) or white (-1), from k random games
export function ownership(b, n, c, rand, k, ko = -1) {
  const sum = new Float32Array(n * n);
  for (let t = 0; t < k; t++) {
    const e = area(playout(b, n, c, rand, ko), n, []).own;
    for (let i = 0; i < n * n; i++) sum[i] += e[i] === 1 ? 1 : e[i] === 2 ? -1 : 0;
  }
  for (let i = 0; i < n * n; i++) sum[i] /= k;
  return sum;
}
// stones whose group most random endings take off the board
export function guessDead(b, n, c, rand) {
  const own = ownership(b, n, c, rand, n === 9 ? 120 : n === 13 ? 70 : 40), seen = new Uint8Array(n * n), dead = [];
  for (let i = 0; i < n * n; i++) {
    if (!b[i] || seen[i]) continue;
    const g = group(b, n, i); let s = 0;
    for (const p of g.stones) { seen[p] = 1; s += own[p]; }
    s /= g.stones.length;
    if ((b[i] === 1 && s < -0.4) || (b[i] === 2 && s > 0.4)) dead.push(...g.stones);
  }
  return dead.sort((a, b2) => a - b2);
}

/* ---------- the table ---------- */
export function newGame(code, host, opts = {}) {
  const size = SIZES.includes(+opts.size) ? +opts.size : 9;
  return { code, game: "go", phase: "lobby", stage: null, hostId: host.id, players: [mk(host)], size, black: 0,
    board: ".".repeat(size * size), turn: 0, caps: [0, 0], passes: 0, moves: 0, last: null, ko: -1, seen: [],
    dead: [], ok: [false, false], result: null, round: 0, winner: null, log: [], version: 0 };
}
export function join(s, p) {
  const i = s.players.findIndex((x) => x.id === p.id);
  if (i >= 0) { s.players[i].name = String(p.name || s.players[i].name).slice(0, 24); return i; }
  if (s.phase !== "lobby") fail("La partida ya empezó");
  if (s.players.length >= MAX_PLAYERS) fail("La mesa está llena: el Go es de 2");
  s.players.push(mk(p));
  say(s, `${p.name} se unió`);
  return s.players.length - 1;
}
function begin(s) {
  const n = s.size;
  s.board = ".".repeat(n * n); s.turn = s.black; s.caps = [0, 0]; s.passes = 0; s.moves = 0; s.last = null; s.ko = -1;
  s.seen = [hash(s.board)]; s.dead = []; s.ok = [false, false]; s.result = null; s.stage = "play"; s.phase = "playing";
  say(s, `Partida ${s.round + 1}: ${s.players[s.black].name} juega con negras`);
}
export function start(s, pi) {
  if (s.players[pi].id !== s.hostId) fail("Solo quien creó la mesa puede empezar");
  if (s.players.length < 2) fail("Se necesitan 2 jugadores");
  if (s.phase === "playing") fail("Ya empezó");
  s.round = 0; s.black = 0; s.winner = null;
  begin(s);
}
export const colorOf = (s, pi) => (pi === s.black ? 1 : 2);

export function legal(s, p) {
  const n = s.size, b = toArr(s.board), c = colorOf(s, s.turn);
  if (p < 0 || p >= n * n || b[p]) return false;
  if (place(b, n, p, c) < 0) return false;
  return !s.seen.includes(hash(toStr(b)));
}

export function act(s, pi, a, rand = Math.random) {
  const what = String(a.action || "");
  if (what === "size") {
    if (s.phase !== "lobby" && s.stage !== "done") fail("El tamaño se elige antes de jugar");
    if (s.players[pi].id !== s.hostId) fail("Solo quien creó la mesa elige el tablero");
    const n = +a.size; if (!SIZES.includes(n)) fail("Tamaño inválido");
    s.size = n; s.board = ".".repeat(n * n); return;
  }
  if (what === "next") {
    if (s.stage !== "done") fail("La partida no ha terminado");
    s.round += 1; s.black = 1 - s.black; return begin(s);
  }
  if (s.phase !== "playing") fail("No hay una partida en juego");
  const n = s.size, c = colorOf(s, pi);
  if (what === "resign") {
    if (s.stage === "done") fail("La partida ya terminó");
    return finish(s, 1 - pi, { resign: pi });
  }
  if (s.stage === "count") {
    if (what === "dead") {
      const p = Math.round(+a.p), b = toArr(s.board);
      if (!(p >= 0 && p < n * n) || !b[p]) fail("Toca una piedra");
      const g = group(b, n, p).stones, set = new Set(s.dead), on = set.has(p);
      for (const q of g) on ? set.delete(q) : set.add(q);
      s.dead = [...set].sort((x, y) => x - y); s.ok = [false, false]; return;
    }
    if (what === "accept") {
      s.ok[pi] = true;
      if (s.ok[0] && s.ok[1]) {
        const r = area(toArr(s.board), n, s.dead), bw = r.black > r.white ? s.black : 1 - s.black;
        return finish(s, bw, { black: r.black, white: r.white });
      }
      return;
    }
    if (what === "resume") {
      s.stage = "play"; s.passes = 0; s.dead = []; s.ok = [false, false];
      s.turn = 1 - pi;    // whoever asks to keep playing lets the other move first
      say(s, `${s.players[pi].name} pidió seguir jugando`); return;
    }
    fail("Ahora se cuentan los puntos");
  }
  if (s.stage !== "play") fail("No hay una partida en juego");
  if (s.turn !== pi) fail("No es tu turno");
  if (what === "pass") {
    s.passes += 1; s.moves += 1; s.ko = -1; s.last = { by: pi, pass: true };
    say(s, `${s.players[pi].name} pasó`);
    s.turn = 1 - pi;
    if (s.passes >= 2) {
      s.stage = "count"; s.turn = -1;
      s.dead = guessDead(toArr(s.board), n, colorOf(s, s.black), rand);
      s.ok = [false, false];
      say(s, "Los dos pasaron: a contar");
    }
    return;
  }
  if (what === "play") {
    const p = Math.round(+a.p), b = toArr(s.board);
    if (!(p >= 0 && p < n * n)) fail("Fuera del tablero");
    if (b[p]) fail("Ese punto ya está ocupado");
    const cap = place(b, n, p, c);
    if (cap < 0) fail("Ahí tu piedra quedaría sin libertades");
    const str = toStr(b), h = hash(str);
    if (s.seen.includes(h)) fail("Ko: no puedes repetir la jugada de recién; juega en otro lado primero");
    s.board = str; s.seen.push(h); s.caps[pi] += cap; s.passes = 0; s.moves += 1;
    s.last = { by: pi, p, cap }; s.turn = 1 - pi;
    return;
  }
  fail("Acción desconocida");
}
function finish(s, w, r) {
  s.stage = "done"; s.phase = "finished"; s.turn = -1; s.winner = w; s.players[w].wins += 1;
  s.result = Object.assign({ winner: w }, r);
  if (r.resign !== undefined) say(s, `${s.players[r.resign].name} se rindió: gana ${s.players[w].name}`);
  else say(s, `Negras ${r.black} · Blancas ${r.white}: gana ${s.players[w].name} por ${Math.abs(r.black - r.white)}`);
}

export function view(s, pi) {
  let score = null;
  if (s.stage === "count" || (s.stage === "done" && s.result && s.result.resign === undefined)) {
    const r = area(toArr(s.board), s.size, s.dead);
    score = { black: r.black, white: r.white, own: toStr(r.own) };
  }
  return {
    code: s.code, game: "go", phase: s.phase, stage: s.stage, hostId: s.hostId, me: pi, turn: s.turn, size: s.size,
    black: s.black, board: s.board, caps: s.caps, passes: s.passes, moves: s.moves, last: s.last, dead: s.dead, ok: s.ok,
    result: s.result, round: s.round, winner: s.winner, score, komi: KOMI, log: s.log, version: s.version,
    players: s.players.map((p) => ({ name: p.name, wins: p.wins, host: p.id === s.hostId })),
  };
}

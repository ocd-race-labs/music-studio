// Rumi: numbered tiles, 1 to 13 in four colors, two of each, plus two jokers (106 tiles).
// Shared by the server (Supabase Edge Function) and the browser.
// 2 to 4 players, 14 tiles each. On your turn you may rearrange everything on the table and add tiles
// from your hand; when you finish, every set on the table must be valid:
//   a group: the same number in 3 or 4 different colors;  a run: 3 or more consecutive numbers of one color.
// Your first play (the opening) must add up to 30 or more with your own tiles only, without touching the table.
// If you don't play, you draw a tile. Emptying your hand wins the hand and the points left in the rivals'
// hands (a joker is worth 30). If the pool runs out and everyone passes in a row, the lowest hand wins them.
// The game is to 100. A tile is "C-N-k" (C color R/A/N/M, N 1..13, k a or b) or "J1"/"J2".

export const MAX_PLAYERS = 4, TARGET = 100, OPENING = 30, HAND = 14;
export const COLORS = ["R", "A", "N", "M"];   // rojo, azul, negro, naranja
export const isJoker = (t) => t[0] === "J";
export const color = (t) => (isJoker(t) ? null : t.split("-")[0]);
export const num = (t) => (isJoker(t) ? 0 : +t.split("-")[1]);
export const handValue = (h) => h.reduce((a, t) => a + (isJoker(t) ? 30 : num(t)), 0);

export function buildSet() {
  const d = [];
  for (const c of COLORS) for (let n = 1; n <= 13; n++) for (const k of ["a", "b"]) d.push(`${c}-${n}-${k}`);
  d.push("J1", "J2");
  return d;
}
export function shuffle(a, rand = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const fail = (msg) => { const e = new Error(msg); e.user = true; throw e; };
const say = (s, text) => { s.log = [text].concat(s.log || []).slice(0, 10); };
const mk = (p) => ({ id: p.id, name: String(p.name || "Jugador").slice(0, 24), keyHash: p.keyHash, hand: [], score: 0, opened: false });

// a set put in its natural order, with what it is worth, or null when it is not a valid set.
// Runs: jokers fill the gaps first, then extend upward (downward when there is no room above).
export function arrange(set) {
  if (!Array.isArray(set) || set.length < 3) return null;
  const jk = set.filter(isJoker), nj = set.filter((t) => !isJoker(t));
  if (!nj.length) return null;
  // group
  const n0 = num(nj[0]);
  if (set.length <= 4 && nj.every((t) => num(t) === n0)) {
    const cs = nj.map(color);
    if (new Set(cs).size === cs.length) {
      const ord = nj.slice().sort((a, b) => COLORS.indexOf(color(a)) - COLORS.indexOf(color(b))).concat(jk);
      return { kind: "group", tiles: ord, value: n0 * set.length, nums: ord.map(() => n0) };
    }
  }
  // run
  const c0 = color(nj[0]);
  if (!nj.every((t) => color(t) === c0) || set.length > 13) return null;
  const sorted = nj.slice().sort((a, b) => num(a) - num(b));
  for (let i = 1; i < sorted.length; i++) if (num(sorted[i]) === num(sorted[i - 1])) return null;
  const lo = num(sorted[0]), hi = num(sorted[sorted.length - 1]);
  const gaps = hi - lo + 1 - sorted.length;
  if (gaps > jk.length) return null;
  let extra = jk.length - gaps, start = lo;
  const up = Math.min(extra, 13 - hi); extra -= up; start = lo - extra;
  if (start < 1) return null;
  const out = [], nums = [], js = jk.slice();
  let k = 0;
  for (let v = start; v < start + set.length; v++) {
    if (k < sorted.length && num(sorted[k]) === v) out.push(sorted[k++]); else out.push(js.shift());
    nums.push(v);
  }
  return { kind: "run", tiles: out, value: nums.reduce((a, b) => a + b, 0), nums };
}
export const valid = (set) => !!arrange(set);

export function newGame(code, host) {
  return { code, game: "rumi", phase: "lobby", stage: null, hostId: host.id, players: [mk(host)], pool: [], table: [],
    turn: 0, passes: 0, round: 0, starter: 0, result: null, winner: null, last: null, log: [], version: 0 };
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
  const set = shuffle(buildSet(), rand);
  for (const p of s.players) { p.hand = set.splice(0, HAND); p.opened = false; }
  s.pool = set; s.table = []; s.passes = 0; s.result = null; s.last = null; s.stage = "hand";
  s.turn = s.starter % s.players.length;
  say(s, `Mano ${s.round + 1}`);
}
export function start(s, pi, rand = Math.random) {
  if (s.players[pi].id !== s.hostId) fail("Solo quien creó la mesa puede empezar");
  if (s.players.length < 2) fail("Se necesitan al menos 2 jugadores");
  if (s.phase === "playing") fail("Ya empezó");
  for (const p of s.players) p.score = 0;
  s.round = 0; s.starter = Math.floor(rand() * s.players.length); s.winner = null; s.phase = "playing";
  deal(s, rand);
}

const count = (arr) => { const m = new Map(); for (const t of arr) m.set(t, (m.get(t) || 0) + 1); return m; };
const key = (set) => set.slice().sort().join(",");

// checks a whole new table for player pi; returns { table, used, opening } or throws a message for the player
export function check(s, pi, sets) {
  const p = s.players[pi];
  if (!Array.isArray(sets) || sets.some((x) => !Array.isArray(x))) fail("Mesa inválida");
  const flat = sets.flat().map(String);
  const before = count(s.table.flat()), after = count(flat), hand = count(p.hand);
  if (flat.length !== after.size) fail("Una ficha aparece dos veces");
  for (const [t] of before) if (!after.has(t)) fail("No puedes llevarte fichas de la mesa a tu mano");
  const used = [];
  for (const [t] of after) if (!before.has(t)) { if (!hand.has(t)) fail("Esa ficha no es tuya"); used.push(t); }
  if (!used.length) fail("Pon al menos una ficha de tu mano, o roba");
  const out = [];
  for (const x of sets) {
    if (!x.length) continue;
    const a = arrange(x.map(String));
    if (!a) fail(x.length < 3 ? "Cada grupo o escalera necesita 3 fichas o más" : "Hay un grupo que no vale: revisa los marcados");
    out.push(a.tiles);
  }
  let opening = 0;
  if (!p.opened) {
    // the opening: the old table stays exactly as it was, and the new sets use only your tiles
    const old = s.table.map(key), now = out.map(key), left = now.slice();
    for (const k of old) { const i = left.indexOf(k); if (i < 0) fail("En tu primera bajada no puedes mover lo que está en la mesa"); left.splice(i, 1); }
    const fresh = out.filter((x) => { const i = left.indexOf(key(x)); if (i < 0) return false; left.splice(i, 1); return true; });
    if (fresh.some((x) => x.some((t) => before.has(t)))) fail("En tu primera bajada usa solo tus fichas");
    opening = fresh.reduce((a, x) => a + arrange(x).value, 0);
    if (opening < OPENING) fail(`Tu primera bajada debe sumar ${OPENING} o más (llevas ${opening})`);
  }
  return { table: out, used, opening };
}

export function act(s, pi, b, rand = Math.random) {
  const a = String(b.action || "");
  if (a === "next") {
    if (s.phase === "finished") return start(s, s.players.findIndex((p) => p.id === s.hostId), rand);
    if (s.stage !== "result") fail("La mano no ha terminado");
    s.round += 1; s.starter += 1; return deal(s, rand);
  }
  if (s.phase !== "playing" || s.stage !== "hand") fail("No hay una mano en juego");
  if (s.turn !== pi) fail("No es tu turno");
  const p = s.players[pi];
  if (a === "play") {
    const r = check(s, pi, b.sets);
    s.table = r.table;
    for (const t of r.used) p.hand.splice(p.hand.indexOf(t), 1);
    s.last = { by: pi, played: r.used.length, opening: !p.opened, tiles: r.used };
    if (!p.opened) { p.opened = true; say(s, `${p.name} abrió con ${r.opening}`); }
    else say(s, `${p.name} puso ${r.used.length} ${r.used.length === 1 ? "ficha" : "fichas"}`);
    s.passes = 0;
    if (!p.hand.length) return endHand(s, pi);
    s.turn = (pi + 1) % s.players.length;
    return;
  }
  if (a === "draw") {
    if (s.pool.length) { p.hand.push(s.pool.shift()); s.last = { by: pi, drew: true }; s.passes = 0; }
    else {
      s.passes += 1; s.last = { by: pi, passed: true }; say(s, `${p.name} pasó`);
      if (s.passes >= s.players.length) return endHand(s, null);
    }
    s.turn = (pi + 1) % s.players.length;
    return;
  }
  fail("Acción desconocida");
}

function endHand(s, winner) {
  const vals = s.players.map((p) => handValue(p.hand));
  if (winner === null) {
    const low = Math.min(...vals), who = vals.map((v, i) => (v === low ? i : -1)).filter((i) => i >= 0);
    winner = who.length === 1 ? who[0] : null;
  }
  let gain = 0;
  if (winner !== null) {
    gain = vals.reduce((a, v, i) => a + (i === winner ? 0 : v), 0);
    s.players[winner].score += gain;
  }
  s.result = { winner, gain, blocked: s.passes >= s.players.length, vals, hands: s.players.map((p) => p.hand.slice()) };
  s.stage = "result"; s.turn = -1;
  say(s, winner === null ? "Empate: nadie suma" : `¡Rumi! ${s.players[winner].name} suma ${gain}`);
  const top = Math.max(...s.players.map((p) => p.score));
  if (top >= TARGET) { s.phase = "finished"; s.winner = s.players.findIndex((p) => p.score === top); say(s, `¡${s.players[s.winner].name} gana la partida!`); }
}

export function view(s, pi) {
  return {
    code: s.code, game: "rumi", phase: s.phase, stage: s.stage, hostId: s.hostId, me: pi, turn: s.turn, round: s.round,
    table: s.table, pool: s.pool.length, result: s.result, winner: s.winner, last: s.last, log: s.log, version: s.version,
    players: s.players.map((p, i) => ({ name: p.name, count: p.hand.length, score: p.score, opened: p.opened, host: p.id === s.hostId, hand: i === pi ? p.hand : null })),
  };
}

/* ---------- the machine ---------- */
// every set it could lay down from these tiles (groups, runs, and with jokers filling one spot)
export function candidates(tiles, useJokers) {
  const nj = tiles.filter((t) => !isJoker(t)), jk = tiles.filter(isJoker), out = [];
  const one = new Map();                       // one tile per color+number
  for (const t of nj) { const k = color(t) + num(t); if (!one.has(k)) one.set(k, t); }
  for (let n = 1; n <= 13; n++) {
    const g = COLORS.map((c) => one.get(c + n)).filter(Boolean);
    if (g.length >= 3) { out.push(g.slice()); if (g.length === 4) for (let i = 0; i < 4; i++) out.push(g.filter((_, j) => j !== i)); }
    if (useJokers && jk.length && g.length === 2) out.push(g.concat(jk[0]));
  }
  for (const c of COLORS) {
    for (let a = 1; a <= 11; a++) {
      const run = [];
      let jUsed = 0;
      for (let v = a; v <= 13; v++) {
        const t = one.get(c + v);
        if (t) run.push(t);
        else if (useJokers && jUsed < jk.length && run.length) { run.push(jk[jUsed++]); }
        else break;
        if (run.length >= 3 && !isJoker(run[run.length - 1])) out.push(run.slice());
      }
    }
  }
  return out.filter((x) => valid(x));
}
const without = (tiles, used) => { const t = tiles.slice(); for (const u of used) { const i = t.indexOf(u); if (i >= 0) t.splice(i, 1); } return t; };
// the best combination of sets from the hand: greedy (bigger sets first) or a short search for the most tiles
export function bestMelds(tiles, deep, useJokers) {
  if (!deep) {
    let left = tiles.slice(); const sets = [];
    for (;;) {
      const c = candidates(left, useJokers).sort((x, y) => y.length - x.length || arrange(y).value - arrange(x).value)[0];
      if (!c) break; sets.push(c); left = without(left, c);
    }
    return sets;
  }
  let best = [], bestN = 0, bestV = 0, steps = 0;
  const go = (left, sets, n, v) => {
    if (++steps > 4000) return;
    if (n > bestN || (n === bestN && v > bestV)) { best = sets.slice(); bestN = n; bestV = v; }
    const cs = candidates(left, useJokers);
    for (const c of cs) { sets.push(c); go(without(left, c), sets, n + c.length, v + arrange(c).value); sets.pop(); }
  };
  go(tiles.slice(), [], 0, 0);
  return best;
}
// lay single tiles from the hand onto the ends of runs and into groups
export function layOff(table, hand) {
  table = table.map((x) => x.slice()); hand = hand.slice();
  const used = [];
  let moved = true;
  while (moved) {
    moved = false;
    for (const t of hand.slice()) {
      if (isJoker(t)) continue;
      for (let i = 0; i < table.length; i++) {
        const a = arrange(table[i].concat(t));
        if (a) { table[i] = a.tiles; hand.splice(hand.indexOf(t), 1); used.push(t); moved = true; break; }
      }
    }
  }
  return { table, used };
}
// the machine's whole turn: a new table to play, or null to draw
export function botPlay(s, pi, lv) {
  const p = s.players[pi];
  const deep = lv >= 3, jokers = lv >= 3;
  let sets = bestMelds(p.hand, deep, jokers);
  if (lv <= 1) sets = sets.slice(0, 1);
  if (!p.opened) {
    // open only with enough points; the easy one opens with whatever gets to 30
    const value = sets.reduce((a, x) => a + arrange(x).value, 0);
    if (value < OPENING) {
      const all = bestMelds(p.hand, deep, true);
      const v2 = all.reduce((a, x) => a + arrange(x).value, 0);
      if (v2 < OPENING) return null;
      sets = all;
    }
    return s.table.concat(sets);
  }
  let table = s.table.concat(sets);
  if (lv >= 2) table = layOff(table, without(p.hand, sets.flat())).table;
  if (table.flat().length === s.table.flat().length) return null;
  return table;
}

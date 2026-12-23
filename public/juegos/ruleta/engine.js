// European roulette (one zero), shared by the page and the server. Everybody bets on the same spin.
// Bet keys: "n17" a single number; "s:a,b" two neighbours; "t:a" a row of three (a = 1, 4 … 34);
// "c:a" four numbers whose top-left is a; "l:a" two rows (six numbers); "d1".."d3" dozens; "k1".."k3" columns;
// "rojo", "negro", "par", "impar", "falta" (1-18), "pasa" (19-36). A winning bet pays 36 / (numbers covered) − 1 to 1.
export const MAX_PLAYERS = 8, START_CHIPS = 1000;
export const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = (n) => (n === 0 ? "verde" : RED.has(n) ? "rojo" : "negro");
const fail = (msg) => { const e = new Error(msg); e.user = true; throw e; };
const say = (s, text) => { s.log = [text].concat(s.log || []).slice(0, 10); };
const range = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };

// the numbers a bet covers, or null if the key is not a real bet
export function covers(k) {
  k = String(k);
  let m;
  if ((m = k.match(/^n(\d{1,2})$/))) { const n = +m[1]; return n <= 36 ? [n] : null; }
  if ((m = k.match(/^s:(\d{1,2}),(\d{1,2})$/))) {
    const a = +m[1], b = +m[2];
    if (a < 1 || b > 36 || a >= b) return null;
    if (b - a === 3 || (b - a === 1 && a % 3 !== 0)) return [a, b];
    return null;
  }
  if ((m = k.match(/^t:(\d{1,2})$/))) { const a = +m[1]; return a >= 1 && a <= 34 && a % 3 === 1 ? [a, a + 1, a + 2] : null; }
  if ((m = k.match(/^c:(\d{1,2})$/))) { const a = +m[1]; return a >= 1 && a <= 32 && a % 3 !== 0 ? [a, a + 1, a + 3, a + 4] : null; }
  if ((m = k.match(/^l:(\d{1,2})$/))) { const a = +m[1]; return a >= 1 && a <= 31 && a % 3 === 1 ? range(a, a + 5) : null; }
  if ((m = k.match(/^d([123])$/))) { const d = +m[1]; return range(12 * d - 11, 12 * d); }
  if ((m = k.match(/^k([123])$/))) { const c = +m[1]; return range(1, 36).filter((n) => (n - c) % 3 === 0); }
  switch (k) {
    case "rojo": return range(1, 36).filter((n) => RED.has(n));
    case "negro": return range(1, 36).filter((n) => !RED.has(n));
    case "par": return range(1, 36).filter((n) => n % 2 === 0);
    case "impar": return range(1, 36).filter((n) => n % 2 === 1);
    case "falta": return range(1, 18);
    case "pasa": return range(19, 36);
  }
  return null;
}
export const payout = (k) => 36 / covers(k).length - 1;
// what a set of bets gives back (stake included) when n comes up
export function winnings(bets, n) {
  let w = 0;
  for (const k in bets) if (covers(k).includes(n)) w += bets[k] * (payout(k) + 1);
  return w;
}
export const total = (bets) => Object.values(bets || {}).reduce((a, b) => a + b, 0);
export function cleanBets(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const k of Object.keys(raw).slice(0, 80)) {
    const v = Math.floor(Number(raw[k]) || 0);
    if (v <= 0) continue;
    if (!covers(k)) fail("Esa apuesta no existe");
    out[k] = v;
  }
  return out;
}

const mk = (p) => ({ id: p.id, name: String(p.name || "Jugador").slice(0, 24), keyHash: p.keyHash, chips: START_CHIPS, bets: {}, ready: false, won: 0, net: 0, played: false });
export function newGame(code, host) {
  return { code, game: "ruleta", phase: "lobby", stage: null, hostId: host.id, players: [mk(host)], history: [], last: null, round: 0, log: [], version: 0 };
}
export function join(s, p) {
  const i = s.players.findIndex((x) => x.id === p.id);
  if (i >= 0) { s.players[i].name = String(p.name || s.players[i].name).slice(0, 24); return i; }
  if (s.players.length >= MAX_PLAYERS) fail("La mesa está llena (máximo 8)");
  s.players.push(mk(p));
  say(s, `${p.name} se sentó a la mesa`);
  return s.players.length - 1;
}
export function start(s, pi) {
  if (s.players[pi].id !== s.hostId) fail("Solo quien creó la mesa puede empezar");
  if (s.phase !== "lobby") fail("Ya empezó");
  s.phase = "playing"; toBetting(s);
}
function toBetting(s) {
  s.stage = "betting"; s.round += 1;
  for (const p of s.players) {
    if (p.chips < 1 && !s.noRefill) { p.chips += START_CHIPS; say(s, `${p.name} recibió ${START_CHIPS} fichas más`); }
    p.bets = {}; p.ready = false; p.won = 0; p.net = 0; p.played = false;
  }
}
function spin(s, rand) {
  const n = Math.floor(rand() * 37);
  for (const p of s.players) {
    const t = total(p.bets);
    p.played = t > 0;
    p.won = winnings(p.bets, n); p.net = p.won - t; p.chips += p.won;
  }
  s.history = [n].concat(s.history).slice(0, 18);
  s.last = { n, round: s.round };
  s.stage = "result";
  say(s, `Salió el ${n} ${colorOf(n)}`);
}
export function act(s, pi, b, rand = Math.random) {
  const a = String(b.action || ""), p = s.players[pi];
  if (s.phase !== "playing") fail("La mesa no ha empezado");
  if (a === "next") { if (s.stage !== "result") fail("Primero hay que girar"); return toBetting(s); }
  if (s.stage !== "betting") fail("No va más: espera la próxima ronda");
  if (a === "bets") {
    const nb = cleanBets(b.bets), t = total(nb), have = p.chips + total(p.bets);
    if (t > have) fail("No tienes tantas fichas");
    p.chips = have - t; p.bets = nb; p.ready = false;
    return;
  }
  if (a === "ready") {
    if (b.bets) act(s, pi, { action: "bets", bets: b.bets });
    p.ready = true;
    if (s.players.every((q) => q.ready)) spin(s, rand);
    return;
  }
  if (a === "spin") {
    if (b.bets) act(s, pi, { action: "bets", bets: b.bets });
    if (s.players[pi].id !== s.hostId && !s.players.every((q) => q.ready || q === p)) fail("Gira quien creó la mesa, o cuando todos estén listos");
    if (!s.players.some((q) => total(q.bets) > 0)) fail("Nadie ha apostado todavía");
    return spin(s, rand);
  }
  fail("Acción desconocida");
}
export function view(s, pi) {
  return {
    code: s.code, game: "ruleta", phase: s.phase, stage: s.stage, hostId: s.hostId, me: pi, round: s.round, history: s.history, last: s.last, log: s.log, version: s.version,
    players: s.players.map((p) => ({ name: p.name, chips: p.chips, bets: p.bets, bet: total(p.bets), ready: p.ready, won: p.won, net: p.net, played: p.played, host: p.id === s.hostId })),
  };
}

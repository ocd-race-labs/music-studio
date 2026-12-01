// Mahjong clásico (Hong Kong style, simplified scoring). Shared by the server (Supabase Edge Function) and the browser.
// 136 tiles: three suits 1 to 9 (círculos, cañas, caracteres), four winds and three dragons, four of each.
// Always 4 seats: people fill some and the machine the rest. Everyone gets 13 tiles; the dealer (East) draws first.
// On your turn you draw and discard. Anyone may take a discard to complete a trío (pung) or a cuarteto (kong);
// the next player may also take it for an escalera (chow); and anyone may take it to win. Winning beats a trío,
// a trío beats an escalera. A winning hand is 4 sets (escaleras, tríos or cuartetos) and a pair, or seven pairs.
// Points come from the faan of the hand (see faanOf), worth 8 x 2^faan (capped at 6 faan). The player who
// discarded the winning tile pays it all; when you win with your own draw each rival pays half.
// One game is one round of winds: four hands, each player deals once. If the wall runs out, nobody scores.
// A tile is "T-k": T the type 0..33, k the copy 0..3.
//   0-8 círculos 1-9 · 9-17 cañas 1-9 · 18-26 caracteres 1-9 · 27-30 vientos E S O N · 31-33 dragones rojo verde blanco

export const SEATS = 4, HANDS = 4, MAX_PLAYERS = 4;
export const type = (t) => +String(t).split("-")[0];
export const isSuit = (k) => k < 27;
export const suitOf = (k) => Math.floor(k / 9);
export const rank = (k) => (k % 9) + 1;
export const isHonor = (k) => k >= 27;
export const WIND = ["Este", "Sur", "Oeste", "Norte"];
export const SUIT = ["círculos", "cañas", "caracteres"];
export const DRAGON = ["rojo", "verde", "blanco"];
export function tileName(k) {
  if (k < 27) return `${rank(k)} de ${SUIT[suitOf(k)]}`;
  if (k < 31) return `viento ${WIND[k - 27]}`;
  return `dragón ${DRAGON[k - 31]}`;
}
export function buildSet() { const d = []; for (let k = 0; k < 34; k++) for (let c = 0; c < 4; c++) d.push(`${k}-${c}`); return d; }
export function shuffle(a, rand = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const fail = (msg) => { const e = new Error(msg); e.user = true; throw e; };
const say = (s, text) => { s.log = [text].concat(s.log || []).slice(0, 12); };
const mk = (p) => ({ id: p.id, name: String(p.name || "Jugador").slice(0, 24), keyHash: p.keyHash, bot: p.bot || 0, hand: [], melds: [], score: 0 });
export const sortTiles = (h) => h.slice().sort((a, b) => type(a) - type(b) || a.localeCompare(b));
export function counts(tiles) { const c = new Array(34).fill(0); for (const t of tiles) c[typeof t === "number" ? t : type(t)]++; return c; }

/* ---------- hands ---------- */
// every way the concealed counts split into `need` sets and one pair: [[{kind,k}], ...]
export function decompose(c, need) {
  const out = [];
  const go = (sets, pair) => {
    let i = 0; while (i < 34 && !c[i]) i++;
    if (i === 34) { if (sets.length === need && pair !== null) out.push({ sets: sets.slice(), pair }); return; }
    if (pair === null && c[i] >= 2) { c[i] -= 2; go(sets, i); c[i] += 2; }
    if (sets.length < need && c[i] >= 3) { c[i] -= 3; sets.push({ kind: "pung", k: i }); go(sets, pair); sets.pop(); c[i] += 3; }
    if (sets.length < need && isSuit(i) && rank(i) <= 7 && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ kind: "chow", k: i }); go(sets, pair); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
    }
  };
  go([], null);
  return out;
}
export const sevenPairs = (c, melds) => !melds.length && c.filter((x) => x === 2).length === 7;
export function isWin(tiles, melds) {
  const c = counts(tiles);
  if (tiles.length + 3 * melds.length !== 14) return false;
  return sevenPairs(c, melds) || decompose(c.slice(), 4 - melds.length).length > 0;
}

// the faan of a winning hand, with the reasons: [{ name, faan }]
export function faanOf(s, pi, tiles, how) {
  const p = s.players[pi], c = counts(tiles), seatWind = 27 + ((pi - s.dealer + 4) % 4);
  const ways = sevenPairs(c, p.melds) ? [{ seven: true }] : decompose(c.slice(), 4 - p.melds.length);
  let best = null;
  for (const w of ways) {
    const items = [];
    const add = (name, f) => items.push({ name, faan: f });
    if (how.self) add("Ficha propia, robada del muro", 1);
    if (!p.melds.some((m) => m.open) && !how.self) add("Mano cerrada", 1);
    if (how.lastTile) add("Última ficha del muro", 1);
    if (how.replacement) add("Ficha de reemplazo de un cuarteto", 1);
    const all = tiles.concat(...p.melds.map((m) => m.tiles)).map(type);
    const suits = new Set(all.filter(isSuit).map(suitOf)), honors = all.some(isHonor);
    if (suits.size === 1 && !honors) add("Un solo palo", 7);
    else if (suits.size === 1 && honors) add("Un palo con honores", 3);
    else if (suits.size === 0) add("Solo honores", 7);
    if (w.seven) add("Siete parejas", 4);
    else {
      const sets = w.sets.map((x) => ({ kind: x.kind, k: x.k })).concat(p.melds.map((m) => ({ kind: m.kind === "chow" ? "chow" : "pung", k: type(m.tiles[0]) })));
      if (sets.every((x) => x.kind === "pung")) add("Todo tríos", 3);
      if (sets.every((x) => x.kind === "chow") && !isHonor(w.pair)) add("Todo escaleras", 1);
      for (const x of sets) if (x.kind === "pung" && x.k >= 31) add(`Trío de dragón ${DRAGON[x.k - 31]}`, 1);
      for (const x of sets) if (x.kind === "pung" && x.k === seatWind) add("Trío del viento propio", 1);
      for (const x of sets) if (x.kind === "pung" && x.k === 27) add("Trío del viento de la ronda", 1);
    }
    const f = items.reduce((a, b) => a + b.faan, 0);
    if (!best || f > best.faan) best = { faan: f, items };
  }
  return best;
}
export const valueOf = (faan) => 8 * 2 ** Math.min(faan, 6);

/* ---------- the game ---------- */
export function newGame(code, host) {
  return { code, game: "mahjong", phase: "lobby", stage: null, hostId: host.id, players: [mk(host)], wall: [], river: [[], [], [], []],
    turn: 0, dealer: 0, hand: 0, drawn: null, discard: null, waiting: [], claims: {}, replacement: false, result: null, winner: null, last: null, log: [], version: 0 };
}
const NAMES = ["Robotina", "Chispa", "Tuerca", "Bit"];
export function join(s, p) {
  const i = s.players.findIndex((x) => x.id === p.id);
  if (i >= 0) { s.players[i].name = String(p.name || s.players[i].name).slice(0, 24); return i; }
  if (s.phase !== "lobby") fail("La partida ya empezó");
  if (s.players.length >= SEATS) fail("La mesa está llena (son 4 puestos)");
  s.players.push(mk(p));
  say(s, `${p.name} se unió`);
  return s.players.length - 1;
}
function draw(s, pi, fromEnd) {
  if (!s.wall.length) return endHand(s, null, null);
  const t = fromEnd ? s.wall.pop() : s.wall.shift();
  s.players[pi].hand.push(t); s.drawn = t; s.turn = pi; s.stage = "turn"; s.replacement = !!fromEnd;
  return t;
}
function deal(s, rand) {
  s.wall = shuffle(buildSet(), rand);
  for (const p of s.players) { p.hand = s.wall.splice(0, 13); p.melds = []; }
  s.river = [[], [], [], []]; s.discard = null; s.waiting = []; s.claims = {}; s.result = null; s.last = null;
  say(s, `Mano ${s.hand + 1}: reparte ${s.players[s.dealer].name}`);
  draw(s, s.dealer, false);
}
// people fill the seats they joined; online, the machine takes the empty ones (level 2)
export function start(s, pi, rand = Math.random, fill = true) {
  if (s.players[pi].id !== s.hostId) fail("Solo quien creó la mesa puede empezar");
  if (s.phase === "playing") fail("Ya empezó");
  if (fill) { let n = 0; while (s.players.length < SEATS) s.players.push(mk({ id: "bot-" + n, name: NAMES[n++] + " 🤖", keyHash: "-", bot: 2 })); }
  if (s.players.length < SEATS) fail("Se necesitan 4 puestos");
  for (const p of s.players) p.score = 0;
  s.hand = 0; s.dealer = 0; s.winner = null; s.phase = "playing";
  deal(s, rand);
}

// what each player may do right now
export function optionsFor(s, pi) {
  const p = s.players[pi], o = {};
  if (s.stage === "turn" && s.turn === pi) {
    o.discard = true;
    o.win = isWin(p.hand, p.melds);
    const c = counts(p.hand);
    o.kongs = [];
    for (let k = 0; k < 34; k++) if (c[k] === 4) o.kongs.push(k);
    for (const m of p.melds) if (m.kind === "pung" && c[type(m.tiles[0])]) o.kongs.push(type(m.tiles[0]));
  }
  if (s.stage === "claim" && s.discard && s.discard.by !== pi && s.waiting.includes(pi)) {
    const k = type(s.discard.tile), c = counts(p.hand);
    o.claim = true;
    o.win = isWin(p.hand.concat(s.discard.tile), p.melds);
    o.pung = c[k] >= 2; o.kong = c[k] >= 3;
    o.chows = [];
    if (pi === (s.discard.by + 1) % SEATS && isSuit(k)) {
      for (const a of [-2, -1, 0]) {
        const lo = k + a, ks = [lo, lo + 1, lo + 2];
        if (rank(lo) < 1 || lo < suitOf(k) * 9 || lo + 2 >= suitOf(k) * 9 + 9) continue;
        if (ks.every((x) => x === k || c[x] > 0)) o.chows.push(lo);
      }
    }
    o.answered = s.claims[pi] != null;
  }
  return o;
}
const hasClaim = (o) => o.win || o.pung || o.kong || (o.chows && o.chows.length);
const take = (hand, k, n) => { const out = []; for (let i = hand.length - 1; i >= 0 && out.length < n; i--) if (type(hand[i]) === k) out.push(hand.splice(i, 1)[0]); return out; };

export function act(s, pi, b, rand = Math.random) {
  const a = String(b.action || "");
  if (a === "next") {
    if (s.phase === "finished") return start(s, s.players.findIndex((p) => p.id === s.hostId), rand, false);
    if (s.stage !== "result") fail("La mano no ha terminado");
    s.hand += 1; s.dealer = (s.dealer + 1) % SEATS; return deal(s, rand);
  }
  if (s.phase !== "playing") fail("No hay una mano en juego");
  const p = s.players[pi];
  if (s.stage === "turn") {
    if (s.turn !== pi) fail("No es tu turno");
    const o = optionsFor(s, pi);
    if (a === "win") {
      if (!o.win) fail("Todavía no tienes Mahjong");
      return endHand(s, pi, null);
    }
    if (a === "kong") {
      const k = Math.round(+b.k);
      if (!o.kongs.includes(k)) fail("No puedes hacer ese cuarteto");
      const pung = p.melds.find((m) => m.kind === "pung" && type(m.tiles[0]) === k);
      if (pung) { pung.kind = "kong"; pung.tiles.push(...take(p.hand, k, 1)); }
      else p.melds.push({ kind: "kong", tiles: take(p.hand, k, 4), open: false });
      s.last = { by: pi, kong: k }; say(s, `${p.name} hizo un cuarteto`);
      draw(s, pi, true);
      return;
    }
    if (a === "discard") {
      const t = String(b.tile || "");
      if (!p.hand.includes(t)) fail("Esa ficha no está en tu mano");
      p.hand.splice(p.hand.indexOf(t), 1);
      s.river[pi].push(t); s.drawn = null; s.replacement = false;
      s.discard = { by: pi, tile: t }; s.claims = {}; s.last = { by: pi, discard: t };
      s.waiting = [0, 1, 2, 3].filter((i) => i !== pi && hasClaim(optionsFor({ ...s, stage: "claim", waiting: [i] }, i)));
      if (s.waiting.length) { s.stage = "claim"; return; }
      return passOn(s);
    }
    fail("Primero descarta una ficha");
  }
  if (s.stage === "claim") {
    if (!s.waiting.includes(pi)) fail("Ahora no puedes tomar esa ficha");
    if (s.claims[pi] != null) fail("Ya respondiste");
    const o = optionsFor(s, pi);
    if (a === "pass") s.claims[pi] = { type: "pass" };
    else if (a === "win") { if (!o.win) fail("Esa ficha no te da Mahjong"); s.claims[pi] = { type: "win" }; }
    else if (a === "kong") { if (!o.kong) fail("No tienes tres iguales"); s.claims[pi] = { type: "kong" }; }
    else if (a === "pung") { if (!o.pung) fail("No tienes dos iguales"); s.claims[pi] = { type: "pung" }; }
    else if (a === "chow") { const lo = Math.round(+b.k); if (!o.chows.includes(lo)) fail("Esa escalera no se puede"); s.claims[pi] = { type: "chow", lo }; }
    else fail("Acción desconocida");
    if (s.waiting.every((i) => s.claims[i] != null)) return resolve(s);
    return;
  }
  fail("No es momento de jugar");
}
// next player draws
function passOn(s) {
  s.stage = "turn"; s.waiting = []; s.claims = {};
  const nx = (s.discard.by + 1) % SEATS;
  s.discard = null;
  draw(s, nx, false);
}
// everyone answered: winning beats a trío or cuarteto, which beats an escalera; ties go to the next in turn
function resolve(s) {
  const by = s.discard.by, order = [1, 2, 3].map((d) => (by + d) % SEATS);
  const pick = (types) => order.find((i) => s.claims[i] && types.includes(s.claims[i].type));
  const t = s.discard.tile, k = type(t);
  const w = pick(["win"]);
  if (w !== undefined) { s.players[w].hand.push(t); s.river[by].pop(); return endHand(s, w, by); }
  const pk = pick(["kong", "pung"]);
  const ch = pk === undefined ? pick(["chow"]) : undefined;
  const who = pk !== undefined ? pk : ch;
  if (who === undefined) return passOn(s);
  const p = s.players[who], cl = s.claims[who];
  s.river[by].pop();
  if (cl.type === "chow") {
    const tiles = [cl.lo, cl.lo + 1, cl.lo + 2].map((x) => (x === k ? t : take(p.hand, x, 1)[0]));
    p.melds.push({ kind: "chow", tiles, open: true, from: by });
    say(s, `${p.name} tomó la ficha para una escalera`);
  } else {
    const n = cl.type === "kong" ? 3 : 2;
    p.melds.push({ kind: cl.type, tiles: take(p.hand, k, n).concat(t), open: true, from: by });
    say(s, `${p.name} tomó la ficha para un ${cl.type === "kong" ? "cuarteto" : "trío"}`);
  }
  s.last = { by: who, claimed: cl.type, from: by };
  s.discard = null; s.waiting = []; s.claims = {}; s.turn = who; s.stage = "turn"; s.drawn = null;
  if (cl.type === "kong") draw(s, who, true);
}

function endHand(s, winner, from) {
  const res = { winner, from, hands: s.players.map((p) => sortTiles(p.hand)), melds: s.players.map((p) => p.melds), pay: [0, 0, 0, 0] };
  if (winner === null) { res.draw = true; say(s, "Se acabó el muro: nadie gana esta mano"); }
  else {
    const self = from === null;
    const f = faanOf(s, winner, s.players[winner].hand, { self, lastTile: self && !s.wall.length, replacement: self && s.replacement });
    const v = valueOf(f.faan);
    res.faan = f.faan; res.items = f.items; res.value = v; res.self = self;
    if (self) { for (let i = 0; i < SEATS; i++) if (i !== winner) { res.pay[i] = -Math.ceil(v / 2); res.pay[winner] += Math.ceil(v / 2); } }
    else { res.pay[from] = -v; res.pay[winner] = v; }
    s.players.forEach((p, i) => (p.score += res.pay[i]));
    say(s, `¡Mahjong de ${s.players[winner].name}! ${f.faan} faan, ${v} puntos`);
  }
  s.result = res; s.stage = "result"; s.turn = -1; s.discard = null; s.waiting = []; s.claims = {};
  if (s.hand + 1 >= HANDS) {
    s.phase = "finished";
    const top = Math.max(...s.players.map((p) => p.score));
    s.winner = s.players.findIndex((p) => p.score === top);
    say(s, `¡${s.players[s.winner].name} gana la partida!`);
  }
}

export function view(s, pi) {
  const me = s.players[pi];
  return {
    code: s.code, game: "mahjong", phase: s.phase, stage: s.stage, hostId: s.hostId, me: pi, turn: s.turn, dealer: s.dealer, hand: s.hand,
    wall: s.wall.length, river: s.river, discard: s.discard, waiting: s.waiting, drawn: pi === s.turn ? s.drawn : null,
    result: s.result, winner: s.winner, last: s.last, log: s.log, version: s.version,
    options: me && s.phase === "playing" ? optionsFor(s, pi) : {},
    players: s.players.map((p, i) => ({ name: p.name, bot: !!p.bot, count: p.hand.length, score: p.score, host: p.id === s.hostId, melds: p.melds,
      wind: WIND[(i - s.dealer + 4) % 4], hand: i === pi ? sortTiles(p.hand) : null })),
  };
}

/* ---------- the machine ---------- */
// shanten: how many tiles away from ready (−1 is a winning hand)
export function shanten(c, melds) {
  let best = 8;
  const need = 4 - melds;
  const go = (i, sets, part, pair) => {
    while (i < 34 && !c[i]) i++;
    if (i === 34) {
      const v = 8 - 2 * (sets + melds) - Math.min(part, need - sets) - pair;
      if (v < best) best = v;
      return;
    }
    if (c[i] >= 3) { c[i] -= 3; go(i, sets + 1, part, pair); c[i] += 3; }
    if (isSuit(i) && rank(i) <= 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; go(i, sets + 1, part, pair); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (c[i] >= 2) {
      if (!pair) { c[i] -= 2; go(i, sets, part, 1); c[i] += 2; }
      c[i] -= 2; go(i, sets, part + 1, pair); c[i] += 2;
    }
    if (isSuit(i) && rank(i) <= 8 && c[i + 1]) { c[i]--; c[i + 1]--; go(i, sets, part + 1, pair); c[i]++; c[i + 1]++; }
    if (isSuit(i) && rank(i) <= 7 && c[i + 2]) { c[i]--; c[i + 2]--; go(i, sets, part + 1, pair); c[i]++; c[i + 2]++; }
    c[i]--; go(i, sets, part, pair); c[i]++;
  };
  go(0, 0, 0, 0);
  if (!melds) { const pairs = c.filter((x) => x >= 2).length, kinds = c.filter((x) => x > 0).length; best = Math.min(best, 6 - pairs + Math.max(0, 7 - kinds)); }
  return best;
}
// the tile to throw away: easy throws loose honors and ends; medium the one that keeps it closest to ready;
// hard also counts how many useful tiles are still out there
function bestDiscard(s, pi, lv, rand) {
  const p = s.players[pi], c = counts(p.hand), m = p.melds.length;
  const kinds = [...new Set(p.hand.map(type))];
  if (lv <= 1) {
    const loose = (k) => c[k] === 1 && (isHonor(k) || !((rank(k) > 1 && c[k - 1]) || (rank(k) < 9 && c[k + 1]) || (rank(k) > 2 && c[k - 2]) || (rank(k) < 8 && c[k + 2])));
    const cand = kinds.filter(loose);
    const k = cand.length ? cand[Math.floor(rand() * cand.length)] : kinds[Math.floor(rand() * kinds.length)];
    return p.hand.find((t) => type(t) === k);
  }
  const seen = counts(s.river.flat().concat(p.hand, ...s.players.map((x) => x.melds.flatMap((mm) => mm.tiles))));
  let best = null;
  for (const k of kinds) {
    c[k]--;
    const sh = shanten(c, m);
    let ukeire = 0;
    if (lv >= 3) for (let x = 0; x < 34; x++) { if (seen[x] >= 4) continue; c[x]++; if (shanten(c, m) < sh) ukeire += 4 - seen[x]; c[x]--; }
    c[k]++;
    const score = -sh * 100 + ukeire + (lv < 3 ? rand() : 0) + (isHonor(k) ? 0.5 : 0);
    if (!best || score > best.score) best = { k, score };
  }
  return p.hand.find((t) => type(t) === best.k);
}
export function botAction(s, pi, lv, rand = Math.random) {
  if (s.phase !== "playing") return null;
  const p = s.players[pi], o = optionsFor(s, pi);
  if (s.stage === "turn" && s.turn === pi) {
    if (o.win) return { action: "win" };
    if (lv >= 2 && o.kongs.length) return { action: "kong", k: o.kongs[0] };
    return { action: "discard", tile: bestDiscard(s, pi, lv, rand) };
  }
  if (s.stage === "claim" && o.claim && !o.answered) {
    if (o.win) return { action: "win" };
    const k = type(s.discard.tile), c = counts(p.hand), m = p.melds.length, now = shanten(c, m);
    // take it only if the hand gets closer to ready (easy takes tríos of honors now and then)
    if (lv <= 1) return o.pung && isHonor(k) && rand() < 0.6 ? { action: "pung" } : { action: "pass" };
    const after = (rm) => { const c2 = c.slice(); for (const x of rm) c2[x]--; let b = 9; for (let x = 0; x < 34; x++) if (c2[x]) { c2[x]--; b = Math.min(b, shanten(c2, m + 1)); c2[x]++; } return b; };
    if (o.kong && shanten((() => { const c2 = c.slice(); c2[k] -= 3; return c2; })(), m + 1) <= now) return { action: "kong" };
    if (o.pung && after([k, k]) < now) return { action: "pung" };
    for (const lo of o.chows) { const rm = [lo, lo + 1, lo + 2].filter((x) => x !== k); if (after(rm) < now) return { action: "chow", k: lo }; }
    return { action: "pass" };
  }
  return null;
}
// online, the machine seats play right away after each move
export function autoplay(s, rand = Math.random) {
  for (let guard = 0; guard < 400; guard++) {
    let moved = false;
    for (let i = 0; i < s.players.length; i++) {
      const p = s.players[i]; if (!p.bot) continue;
      const mv = botAction(s, i, p.bot, rand);
      if (mv) { act(s, i, mv, rand); moved = true; break; }
    }
    if (!moved) return;
  }
}

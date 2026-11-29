// Dial Espejo · Simulador de temporada (NBA y NFL).
// Juega miles de temporadas virtuales con las reglas reales de clasificación y playoffs de cada liga.
// Entrega: probabilidades por equipo (playoffs, primer puesto, final, título) y, para cada partido próximo,
// cuánto cambia la probabilidad de playoffs de cada equipo si gana o pierde ("lo que se juega").
// La fuerza de cada equipo viene de los modelos de pronóstico (dial-forecast y dial-forecast-nfl); aquí no se ajusta nada.
import { createClient } from "jsr:@supabase/supabase-js@2";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const r3 = (x: number) => Math.round(x * 1000) / 1000;

// ---------- reglas de cada liga ----------
const NBA_EAST = new Set("ATL BOS BKN CHA CHI CLE DET IND MIA MIL NY ORL PHI TOR WSH".split(" "));
const NFL_DIV: Record<string, string> = {};
for (const [d, ts] of Object.entries({ "AFC Este": "BUF MIA NE NYJ", "AFC Norte": "BAL CIN CLE PIT", "AFC Sur": "HOU IND JAX TEN", "AFC Oeste": "DEN KC LV LAC",
  "NFC Este": "DAL NYG PHI WSH", "NFC Norte": "CHI DET GB MIN", "NFC Sur": "ATL CAR NO TB", "NFC Oeste": "ARI LAR SF SEA" })) for (const t of ts.split(" ")) NFL_DIV[t] = d;
type Cfg = { sport: string; hca: number; sd: number; u: number; kappa: number; ppe: number; elo: any };
const CFG: Record<string, Cfg> = {
  // u: incertidumbre del rating al inicio de cada temporada virtual (pts); kappa: cuánto se mueve el rating con cada resultado virtual
  nba: { sport: "nba", hca: 2, sd: 12.5, u: 1.5, kappa: 0.03, ppe: 28, elo: { k: 20, hca: 70, revert: 0.75, mean: 1505 } },
  nfl: { sport: "nfl", hca: 1.5, sd: 13.5, u: 2.5, kappa: 0.05, ppe: 25, elo: { k: 20, hca: 48, revert: 2 / 3, mean: 1505 } },
};
const confOf = (sport: string, t: string) => (sport === "nba" ? (NBA_EAST.has(t) ? "Este" : "Oeste") : (NFL_DIV[t] || "").slice(0, 3));

// ---------- azar reproducible ----------
let seed = 12345;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) + 0.5) / 4294967296; };
let spare: number | null = null;
const gauss = () => { if (spare != null) { const s = spare; spare = null; return s; } const u = rnd(), v = rnd(), r = Math.sqrt(-2 * Math.log(u)); spare = r * Math.sin(2 * Math.PI * v); return r * Math.cos(2 * Math.PI * v); };

type G = { id: string; home: string; away: string; neutral?: boolean };
// Una temporada virtual: juega lo que queda, arma la clasificación y los playoffs. Devuelve lo que pasó con cada equipo.
function simulate(sport: string, teams: string[], base: Record<string, { w: number; l: number }>, rest: G[], str: Record<string, number>, C: Cfg, nsim: number, track: G[]) {
  const T = teams.length, idx = Object.fromEntries(teams.map((t, i) => [t, i]));
  const acc = { wins: new Float64Array(T), po: new Float64Array(T), top: new Float64Array(T), seed1: new Float64Array(T), r2: new Float64Array(T),
    conf: new Float64Array(T), fin: new Float64Array(T), champ: new Float64Array(T), div: new Float64Array(T), playin: new Float64Array(T) };
  // para cada partido seguido: playoffs de cada equipo según gane el local o la visita
  const trk = track.map((g) => ({ g, i: rest.findIndex((x) => x.id === g.id), hw: [0, 0], hn: 0, aw: [0, 0], an: 0 }));
  const S0 = teams.map((t) => str[t] ?? 0);
  const confs = [...new Set(teams.map((t) => confOf(sport, t)))];
  const outc = new Int8Array(rest.length);
  for (let s = 0; s < nsim; s++) {
    const d = S0.map(() => C.u * gauss()), W = teams.map((t) => base[t]?.w ?? 0);
    for (let k = 0; k < rest.length; k++) {
      const g = rest[k], h = idx[g.home], a = idx[g.away];
      const mu = (g.neutral ? 0 : C.hca) + S0[h] + d[h] - S0[a] - d[a], m = mu + C.sd * gauss();
      if (m > 0) { W[h]++; outc[k] = 1; } else { W[a]++; outc[k] = 0; }
      d[h] += C.kappa * (m - mu); d[a] -= C.kappa * (m - mu);
    }
    const sv = (i: number) => S0[i] + d[i];
    const game = (hi: number, ai: number, neutral = false) => (C.hca * (neutral ? 0 : 1) + sv(hi) - sv(ai) + C.sd * gauss() > 0 ? hi : ai);
    const order = (list: number[]) => list.map((i) => [W[i] + rnd() * 0.01, i]).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
    const made = new Uint8Array(T), finals: number[] = [];
    for (const cf of confs) {
      const ids = teams.map((t, i) => [t, i] as [string, number]).filter(([t]) => confOf(sport, t) === cf).map(([, i]) => i);
      let seeds: number[];
      if (sport === "nba") {
        const o = order(ids);
        for (const i of o.slice(6, 10)) acc.playin[i]++;
        for (const i of o.slice(0, 6)) acc.top[i]++;
        // play-in: 7 contra 8 (gana el 7.º puesto); el perdedor contra el ganador de 9 contra 10 (gana el 8.º)
        const w78 = game(o[6], o[7]), l78 = w78 === o[6] ? o[7] : o[6], w910 = game(o[8], o[9]);
        const s8 = game(l78, w910);
        seeds = [...o.slice(0, 6), w78, s8];
      } else {
        const divs = [...new Set(ids.map((i) => NFL_DIV[teams[i]]))];
        const winners = divs.map((dv) => order(ids.filter((i) => NFL_DIV[teams[i]] === dv))[0]);
        for (const i of winners) acc.div[i]++;
        const wcs = order(ids.filter((i) => !winners.includes(i))).slice(0, 3);
        seeds = [...order(winners), ...wcs];
        acc.top[seeds[0]]++;
      }
      acc.seed1[seeds[0]]++;
      for (const i of seeds) { made[i] = 1; acc.po[i]++; }
      let champ: number;
      if (sport === "nba") { // series al mejor de 7: el mejor sembrado es local en los partidos 1, 2, 5 y 7
        const series = (hi: number, lo: number) => { let a = 0, b = 0; for (let gm = 0; a < 4 && b < 4; gm++) { const home = [0, 1, 4, 6].includes(gm) ? hi : lo, away = home === hi ? lo : hi; (game(home, away) === hi ? a++ : b++); } return a === 4 ? hi : lo; };
        const r1 = [series(seeds[0], seeds[7]), series(seeds[3], seeds[4]), series(seeds[2], seeds[5]), series(seeds[1], seeds[6])];
        for (const i of r1) acc.r2[i]++;
        const sf = [series(...pairByRank(r1[0], r1[1], seeds)), series(...pairByRank(r1[2], r1[3], seeds))];
        for (const i of sf) acc.conf[i]++;
        champ = series(...pairByRank(sf[0], sf[1], seeds));
      } else { // NFL: partido único, el mejor sembrado es local; el 1.º descansa en la primera ronda
        const one = (x: number, y: number) => { const [hi, lo] = pairByRank(x, y, seeds); return game(hi, lo); };
        const wc = [one(seeds[1], seeds[6]), one(seeds[2], seeds[5]), one(seeds[3], seeds[4])];
        const alive = [seeds[0], ...wc].sort((x, y) => seeds.indexOf(x) - seeds.indexOf(y));
        for (const i of alive) acc.r2[i]++;
        const dv = [one(alive[0], alive[3]), one(alive[1], alive[2])];
        for (const i of dv) acc.conf[i]++;
        champ = one(dv[0], dv[1]);
      }
      acc.fin[champ]++; finals.push(champ);
    }
    // final: en la NBA es local el de mejor récord; el Super Bowl es en cancha neutral
    const f = finals[0], g2 = finals[1];
    const w = sport === "nba" ? (W[f] >= W[g2] ? game(f, g2) : game(g2, f)) : game(f, g2, true);
    acc.champ[w]++;
    for (let i = 0; i < T; i++) acc.wins[i] += W[i];
    for (const t of trk) {
      if (t.i < 0) continue;
      const h = idx[t.g.home], a = idx[t.g.away];
      if (outc[t.i]) { t.hw[0] += made[h]; t.aw[0] += made[a]; t.hn++; } else { t.hw[1] += made[h]; t.aw[1] += made[a]; t.an++; }
    }
  }
  return { acc, trk };
}
// en cada cruce, el mejor sembrado va primero (local)
function pairByRank(x: number, y: number, seeds: number[]): [number, number] { return seeds.indexOf(x) <= seeds.indexOf(y) ? [x, y] : [y, x]; }

async function loadGames(sport: string, season?: number) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from("dial_fc_games").select("id,season,season_type,start_time,home,away,home_score,away_score,status,neutral").eq("sport", sport);
    if (season) q = q.eq("season", season);
    const { data, error } = await q.order("start_time").order("id").range(from, from + 999);
    if (error) throw error;
    out.push(...data!);
    if (data!.length < 1000) break;
  }
  return out;
}
const record = (games: any[]) => {
  const r: Record<string, { w: number; l: number }> = {};
  for (const g of games) {
    if (g.season_type !== 2 || g.status !== "post" || g.home_score == null) continue;
    (r[g.home] ??= { w: 0, l: 0 }); (r[g.away] ??= { w: 0, l: 0 });
    if (g.home_score > g.away_score) { r[g.home].w++; r[g.away].l++; } else if (g.home_score < g.away_score) { r[g.away].w++; r[g.home].l++; } else { r[g.home].w += 0.5; r[g.home].l += 0.5; r[g.away].w += 0.5; r[g.away].l += 0.5; }
  }
  return r;
};

// fuerza actual de cada equipo en puntos (sobre el promedio), según el modelo activo
async function strengths(sport: string, teams: string[]) {
  const { data: m } = await db.from("dial_fc_model").select("params").eq("sport", sport).eq("active", true).limit(1);
  const P = m?.[0]?.params || {}, c = P.margin || {};
  const { data: rt } = await db.from("dial_fc_ratings").select("team,elo,extra").eq("sport", sport);
  const elo = Object.fromEntries((rt || []).map((r: any) => [r.team, r]));
  const str: Record<string, number> = {};
  if (sport === "nba") {
    const { data: roster } = await db.from("dial_fc_pstate").select("team,r,mpg,n").gte("last_game", new Date(Date.now() - 21 * 86400000).toISOString());
    const S: Record<string, number> = {};
    for (const t of teams) { // plantel sano: minutos habituales reescalados a 240
      const lst = (roster || []).filter((p: any) => p.team === t), sum = lst.reduce((a: number, p: any) => a + Math.max(p.n >= 3 ? p.mpg : 20, 1), 0) || 1;
      S[t] = lst.reduce((a: number, p: any) => a + Math.max(p.n >= 3 ? p.mpg : 20, 1) * 240 / sum / 48 * p.r, 0);
    }
    const mS = teams.reduce((a, t) => a + S[t], 0) / teams.length, mE = teams.reduce((a, t) => a + (elo[t]?.elo ?? 1505), 0) / teams.length;
    for (const t of teams) str[t] = (c.d ?? 1) * ((elo[t]?.elo ?? 1505) - mE) / 28 + (c.plm ?? 0) * (S[t] - mS);
  } else {
    const q = teams.map((t) => elo[t]?.extra || {}), mE = teams.reduce((a, t) => a + (elo[t]?.elo ?? 1505), 0) / teams.length;
    const mq = q.reduce((a, x) => a + (x.qbr ?? 0), 0) / teams.length;
    teams.forEach((t, i) => { const x = q[i]; str[t] = (c.d ?? 1) * ((elo[t]?.elo ?? 1505) - mE) / 25 + (x.qbr != null ? (c.qba ?? 0) * (x.qbr - mq) + (c.qbd ?? 0) * (x.qbr - (x.qbase ?? x.qbr)) : 0); });
  }
  return { str, hca: c.hca ?? CFG[sport].hca, sd: P.sigma_p ? Math.sqrt(P.sigma_p ** 2 + (P.var_a || 0) * (sport === "nba" ? 220 : 0)) : CFG[sport].sd };
}

// temporada en curso: probabilidades por equipo y lo que se juega cada uno en los partidos de los próximos días
async function live(sport: string, nsim: number) {
  const all = await loadGames(sport), season = Math.max(...all.map((g) => g.season));
  const games = all.filter((g) => g.season === season);
  const teams = [...new Set(games.filter((g) => g.season_type === 2).flatMap((g) => [g.home, g.away]))].sort();
  const base = record(games), rest = games.filter((g) => g.season_type === 2 && g.status !== "post" && g.status !== "ppd");
  const { str, hca, sd } = await strengths(sport, teams);
  const C = { ...CFG[sport], hca, sd };
  const horizon = Date.now() + (sport === "nba" ? 2 : 8) * 86400000;
  const track = rest.filter((g) => Date.parse(g.start_time) < horizon);
  seed = 20261128;
  const { acc, trk } = simulate(sport, teams, base, rest, str, C, nsim, track);
  const rows = teams.map((t, i) => ({ sport, team: t, season, conf: confOf(sport, t), div: sport === "nfl" ? NFL_DIV[t] : null, w: base[t]?.w ?? 0, l: base[t]?.l ?? 0,
    proj_w: Math.round(acc.wins[i] / nsim * 10) / 10, str: r3(str[t]), sims: nsim, updated_at: new Date().toISOString(),
    probs: Object.fromEntries(Object.entries(acc).filter(([k]) => k !== "wins").map(([k, v]) => [k, r3((v as Float64Array)[i] / nsim)])) }));
  const { error } = await db.from("dial_fc_season").upsert(rows, { onConflict: "sport,team" });
  if (error) throw error;
  const stakes = trk.filter((t) => t.hn && t.an).map((t) => ({ game_id: t.g.id, sport, season, src: "live", updated_at: new Date().toISOString(),
    p_po_h: r3(rows[teams.indexOf(t.g.home)].probs.po), p_po_a: r3(rows[teams.indexOf(t.g.away)].probs.po),
    lev_h: r3(t.hw[0] / t.hn - t.hw[1] / t.an), lev_a: r3(t.aw[1] / t.an - t.aw[0] / t.hn) }));
  if (stakes.length) { const { error: e2 } = await db.from("dial_fc_stake").upsert(stakes, { onConflict: "game_id" }); if (e2) throw e2; }
  return { season, equipos: rows.length, restantes: rest.length, partidos_con_apuesta: stakes.length };
}

// Historia: para cada semana del tramo final de una temporada pasada, simula lo que quedaba con la fuerza Elo de ese momento
// y guarda lo que se jugaba cada equipo en los partidos de esa semana. Sirve para probar la variable fuera de muestra.
async function hist(sport: string, season: number, nsim: number) {
  const C = CFG[sport], all = await loadGames(sport), E = C.elo;
  const elo: Record<string, number> = {}; let cur = 0;
  const games = all.filter((g) => g.season === season);
  const teams = [...new Set(games.filter((g) => g.season_type === 2).flatMap((g) => [g.home, g.away]))].sort();
  const reg = games.filter((g) => g.season_type === 2 && g.status === "post");
  // Elo hasta el inicio de cada semana (mismas reglas que los modelos, sin variables adicionales)
  const prior = all.filter((g) => g.season < season || (g.season === season));
  const days = [...new Set(reg.map((g) => g.start_time.slice(0, 10)))].sort();
  const startIdx = Math.floor(days.length * (sport === "nba" ? 0.45 : 0.4));
  const snaps: string[] = []; for (let i = startIdx; i < days.length; i += 7) snaps.push(days[i]);
  if (sport === "nfl") { // semanas NFL: de martes a martes (hora UTC), la instantánea es el día del primer partido de la semana
    snaps.length = 0; const wk = new Set<number>();
    for (const g of reg) { const k = Math.floor((Date.parse(g.start_time) / 86400000 - 5.5) / 7); if (!wk.has(k)) { wk.add(k); snaps.push(g.start_time.slice(0, 10)); } }
    snaps.splice(0, Math.floor(snaps.length * 0.4));
  }
  let gi = 0, sea: number | null = null;
  const step = (g: any) => {
    if (g.status !== "post" || g.home_score == null) return;
    const h = elo[g.home] ?? 1505, a = elo[g.away] ?? 1505, mov = g.home_score - g.away_score;
    const dr = h + (g.neutral ? 0 : E.hca) - a, pH = 1 / (1 + 10 ** (-dr / 400)), wd = mov > 0 ? dr : -dr;
    const mult = sport === "nba" ? ((Math.abs(mov) + 3) ** 0.8) / (7.5 + 0.006 * wd) : Math.log(Math.abs(mov) + 1) * 2.2 / (wd * 0.001 + 2.2);
    const dl = E.k * mult * ((mov > 0 ? 1 : mov < 0 ? 0 : 0.5) - pH); elo[g.home] = h + dl; elo[g.away] = a - dl;
  };
  const out: any[] = [];
  for (const day of snaps) {
    while (gi < prior.length && prior[gi].start_time.slice(0, 10) < day) {
      const g = prior[gi++];
      if (g.season !== sea) { for (const t of Object.keys(elo)) elo[t] = E.revert * elo[t] + (1 - E.revert) * E.mean; sea = g.season; }
      step(g);
    }
    if (sea !== season) { for (const t of Object.keys(elo)) elo[t] = E.revert * elo[t] + (1 - E.revert) * E.mean; sea = season; }
    const done = reg.filter((g) => g.start_time.slice(0, 10) < day), rest = games.filter((g) => g.season_type === 2 && g.start_time.slice(0, 10) >= day && g.status !== "ppd");
    const mE = teams.reduce((a, t) => a + (elo[t] ?? 1505), 0) / teams.length;
    const str = Object.fromEntries(teams.map((t) => [t, ((elo[t] ?? 1505) - mE) / C.ppe]));
    const end = new Date(Date.parse(day) + 7 * 86400000).toISOString().slice(0, 10);
    const track = rest.filter((g) => g.start_time.slice(0, 10) < end);
    seed = Date.parse(day) % 2147483647 || 7;
    const { acc, trk } = simulate(sport, teams, record(done), rest, str, C, nsim, track);
    for (const t of trk) if (t.hn && t.an) out.push({ game_id: t.g.id, sport, season, src: "hist", updated_at: new Date().toISOString(),
      p_po_h: r3(acc.po[teams.indexOf(t.g.home)] / nsim), p_po_a: r3(acc.po[teams.indexOf(t.g.away)] / nsim),
      lev_h: r3(t.hw[0] / t.hn - t.hw[1] / t.an), lev_a: r3(t.aw[1] / t.an - t.aw[0] / t.hn) });
  }
  // si un partido cae en dos ventanas, queda la instant\u00e1nea m\u00e1s cercana al partido
  const uniq = [...new Map(out.map((o) => [o.game_id, o])).values()];
  for (let i = 0; i < uniq.length; i += 500) { const { error } = await db.from("dial_fc_stake").upsert(uniq.slice(i, i + 500), { onConflict: "game_id" }); if (error) throw error; }
  return { season, semanas: snaps.length, partidos: uniq.length };
}

Deno.serve(async (req) => {
  const u = new URL(req.url);
  const { data: sec } = await db.from("dial_fc_secrets").select("value").eq("name", "admin_key").maybeSingle();
  if (!sec?.value || req.headers.get("x-admin-key") !== sec.value) return json({ error: "no autorizado" }, 403);
  const sport = u.searchParams.get("sport") || "nba", action = u.searchParams.get("action") || "live";
  if (!CFG[sport]) return json({ error: "deporte no soportado" }, 400);
  const { data: run } = await db.from("dial_fc_runs").insert({ sport, action: `sim-${action}` }).select("id").single();
  try {
    const out = action === "hist" ? await hist(sport, Number(u.searchParams.get("season")), Number(u.searchParams.get("n") || 1000))
      : await live(sport, Number(u.searchParams.get("n") || 5000));
    if (run) await db.from("dial_fc_runs").update({ ok: true, summary: out, finished_at: new Date().toISOString() }).eq("id", run.id);
    return json(out);
  } catch (e) {
    const msg = String((e as any)?.message || e);
    if (run) await db.from("dial_fc_runs").update({ ok: false, summary: { error: msg }, finished_at: new Date().toISOString() }).eq("id", run.id);
    return json({ error: msg }, 500);
  }
});

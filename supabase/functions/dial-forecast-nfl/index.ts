// Dial Espejo · Pronósticos NFL. Modelo propio de la NFL, no adaptado del de la NBA.
// Comparte con la NBA solo las tablas (dial_fc_games, dial_fc_predictions, dial_fc_model, dial_fc_ratings, dial_fc_runs).
// Piezas: Elo NFL (FiveThirtyEight), localía, descanso, quarterback titular, suerte de pérdidas, total de puntos.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-admin-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SPORT = "nfl";
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const DAY = 86400000;
const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
function erf(x: number) {
  const s = Math.sign(x); x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
}
const Phi = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));
const r1 = (x: number) => Math.round(x * 10) / 10;
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");

async function espn(path: string) {
  const r = await fetch(`${ESPN}/${path}`, { headers: { "User-Agent": "Mozilla/5.0 (DialEspejo)", Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`ESPN ${r.status} ${path}`);
  return await r.json();
}
async function upsertChunks(table: string, rows: any[], onConflict: string, size = 500) {
  for (let i = 0; i < rows.length; i += size) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + size), { onConflict });
    if (error) throw error;
  }
}
async function loadAll(table: string, select: string, filt?: (q: any) => any, order = "game_id") {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select(select);
    if (filt) q = filt(q);
    const { data, error } = await q.order(order).range(from, from + 999);
    if (error) throw error;
    out.push(...data!);
    if (data!.length < 1000) break;
  }
  return out;
}

// ---------- ingesta ----------
const TEAMS = new Set("ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LAC LAR LV MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WSH".split(" "));
const ALIAS: Record<string, string> = { OAK: "LV", SD: "LAC", STL: "LAR", LA: "LAR", WAS: "WSH" };
const ab = (x: string) => ALIAS[x] || x;
type Game = { id: string; sport: string; season: number; season_type: number; start_time: string; home: string; away: string;
  home_name: string | null; away_name: string | null; home_score: number | null; away_score: number | null; status: string; neutral?: boolean; updated_at?: string };
function parseEvents(j: any): Game[] {
  const out: Game[] = [];
  for (const e of j?.events || []) {
    const c = e.competitions?.[0], stype = Number(e.season?.type);
    if (!c || ![2, 3].includes(stype)) continue;
    const h = c.competitors?.find((x: any) => x.homeAway === "home"), a = c.competitors?.find((x: any) => x.homeAway === "away");
    if (!h || !a) continue;
    const H = ab(h.team?.abbreviation), A = ab(a.team?.abbreviation);
    if (!TEAMS.has(H) || !TEAMS.has(A)) continue; // fuera Pro Bowl
    const t = e.status?.type || c.status?.type || {};
    const status = t.completed ? "post" : t.state === "in" ? "in" : t.state === "post" ? "ppd" : "pre";
    out.push({ id: String(e.id), sport: SPORT, season: Number(e.season?.year), season_type: stype, start_time: e.date, home: H, away: A,
      home_name: h.team.displayName ?? null, away_name: a.team.displayName ?? null,
      home_score: status === "pre" ? null : Number(h.score ?? 0), away_score: status === "pre" ? null : Number(a.score ?? 0),
      status, neutral: !!c.neutralSite, updated_at: new Date().toISOString() });
  }
  return out;
}
// Líneas de apuestas que publica ESPN (DraftKings). Solo de referencia: "el mercado da X%, el modelo Y%".
// Se guardan aparte (dial_fc_odds) y solo antes del partido, para no pisar la línea de cierre con datos vacíos.
const amer = (x: any) => { const o = Number(String(x ?? "").replace(/[^0-9.+-]/g, "")); return !isFinite(o) || o === 0 ? null : o < 0 ? -o / (-o + 100) : 100 / (o + 100); };
function parseOdds(j: any) {
  const out: any[] = [];
  for (const e of j?.events || []) {
    const c = e.competitions?.[0], o = c?.odds?.[0];
    const st = e.status?.type || c?.status?.type || {};
    if (!o || st.state !== "pre") continue;
    const mh = o.moneyline?.home?.close?.odds ?? o.homeTeamOdds?.moneyLine, ma = o.moneyline?.away?.close?.odds ?? o.awayTeamOdds?.moneyLine;
    const qh = amer(mh), qa = amer(ma);
    const sp = Number(String(o.pointSpread?.home?.close?.line ?? "").replace(/[^0-9.+-]/g, ""));
    out.push({ game_id: String(e.id), sport: SPORT, ml_home: qh == null ? null : Number(String(mh).replace(/[^0-9.+-]/g, "")),
      ml_away: qa == null ? null : Number(String(ma).replace(/[^0-9.+-]/g, "")),
      p_home: qh != null && qa != null ? Math.round(qh / (qh + qa) * 1000) / 1000 : null, // sin el margen de la casa
      spread_home: isFinite(sp) && String(o.pointSpread?.home?.close?.line ?? "") !== "" ? sp : null,
      total: isFinite(Number(o.overUnder)) ? Number(o.overUnder) : null, details: o.details ?? null,
      provider: o.provider?.name ?? null, updated_at: new Date().toISOString() });
  }
  return out.filter((r) => r.p_home != null || r.spread_home != null);
}
async function ingest(paths: string[]) {
  let n = 0;
  for (const p of paths) {
    const js = await espn(p), rows = parseEvents(js);
    if (/dates=\d{8}$/.test(p)) try { const od = parseOdds(js); if (od.length) await db.from("dial_fc_odds").upsert(od, { onConflict: "game_id" }); } catch (_) { /* sin líneas */ }
    if (rows.length) { await upsertChunks("dial_fc_games", rows, "id"); n += rows.length; }
  }
  return n;
}
const seasonPaths = (y: number) => [...Array.from({ length: 18 }, (_, i) => `scoreboard?dates=${y}&seasontype=2&week=${i + 1}`),
  ...Array.from({ length: 5 }, (_, i) => `scoreboard?dates=${y}&seasontype=3&week=${i + 1}`)];

// planilla: estadísticas del equipo, quarterbacks, línea del mercado y estadio
const num = (x: any) => { const n = parseFloat(String(x ?? "").replace(/[^0-9.\-]/g, "")); return Number.isFinite(n) ? n : null; };
const pair = (x: any) => String(x ?? "").split(/[-\/]/).map((v) => num(v));
const clock = (x: any) => { const [m, s] = String(x ?? "").split(":").map(Number); return Number.isFinite(m) ? m * 60 + (s || 0) : null; };
function parseSummary(id: string, j: any, home: string) {
  const teams: any[] = [], qbs: any[] = [];
  for (const t of j?.boxscore?.teams || []) {
    const team = ab(t.team?.abbreviation), st: Record<string, any> = {};
    for (const s of t.statistics || []) st[s.name] = s.displayValue;
    const [tc, ta] = pair(st.thirdDownEff);
    teams.push({ game_id: id, team, home: team === home, turnovers: num(st.turnovers), fumbles_lost: num(st.fumblesLost), ints: num(st.interceptions),
      yards: num(st.totalYards), plays: num(st.totalOffensivePlays), pass_yds: num(st.netPassingYards), rush_yds: num(st.rushingYards),
      first_downs: num(st.firstDowns), pen_yds: pair(st.totalPenaltiesYards)[1] ?? null, third_conv: tc, third_att: ta, poss_sec: clock(st.possessionTime) });
  }
  for (const tp of j?.boxscore?.players || []) {
    const team = ab(tp.team?.abbreviation);
    const cat = (n: string) => (tp.statistics || []).find((c: any) => c.name === n);
    const pass = cat("passing"), rush = cat("rushing");
    if (!pass) continue;
    const rk: string[] = rush?.keys || [];
    for (const a of pass.athletes || []) {
      const s = a.stats || [], k: string[] = pass.keys || [], g = (key: string) => s[k.indexOf(key)];
      const [cmp, att] = pair(g("completions/passingAttempts")), [sk, sky] = pair(g("sacks-sackYardsLost"));
      const ra = (rush?.athletes || []).find((x: any) => x.athlete?.id === a.athlete?.id);
      const rg = (key: string) => (ra ? num(ra.stats?.[rk.indexOf(key)]) : 0);
      if (!a.athlete?.id || !att) continue;
      qbs.push({ game_id: id, team, athlete_id: String(a.athlete.id), name: a.athlete.displayName ?? null, cmp, att, yds: num(g("passingYards")),
        td: num(g("passingTouchdowns")), ints: num(g("interceptions")), sacks: sk, sack_yds: sky,
        rush_att: rg("rushingAttempts") ?? 0, rush_yds: rg("rushingYards") ?? 0, rush_td: rg("rushingTouchdowns") ?? 0 });
    }
  }
  const pc = (j?.pickcenter || [])[0];
  const v = j?.gameInfo?.venue;
  const info = { game_id: id, spread: pc?.spread ?? null, ou: pc?.overUnder ?? null, hml: pc?.homeTeamOdds?.moneyLine ?? null, aml: pc?.awayTeamOdds?.moneyLine ?? null,
    provider: pc?.provider?.name ?? null, indoor: j?.header?.competitions?.[0]?.venue?.indoor ?? v?.indoor ?? null,
    temp: num(j?.gameInfo?.weather?.temperature), wind: null, venue: v?.fullName ?? null, fetched_at: new Date().toISOString() };
  return { teams, qbs, info };
}
async function boxes(n: number) {
  const { data: gs, error } = await db.from("dial_fc_games").select("id,home").eq("sport", SPORT).eq("status", "post").eq("box", false).order("start_time").limit(n);
  if (error) throw error;
  let ok = 0;
  for (let i = 0; i < gs!.length; i += 8) {
    const res = await Promise.all(gs!.slice(i, i + 8).map(async (g) => { try { return { g, x: parseSummary(g.id, await espn(`summary?event=${g.id}`), g.home) }; } catch (_) { return null; } }));
    for (const r of res) {
      if (!r || r.x.teams.length < 2) continue;
      await upsertChunks("dial_fc_nfl_team", r.x.teams, "game_id,team");
      if (r.x.qbs.length) await upsertChunks("dial_fc_nfl_qb", r.x.qbs, "game_id,athlete_id");
      await upsertChunks("dial_fc_nfl_info", [r.x.info], "game_id");
      await db.from("dial_fc_games").update({ box: true }).eq("id", r.g.id);
      ok++;
    }
  }
  const { count } = await db.from("dial_fc_games").select("id", { count: "exact", head: true }).eq("sport", SPORT).eq("status", "post").eq("box", false);
  return { ok, pendientes: count };
}

// ---------- variables previas al partido ----------
// VALUE de un quarterback en un partido (fórmula de FiveThirtyEight)
const qbValue = (q: any) => -2.2 * q.att + 3.7 * q.cmp + (q.yds || 0) / 5 + 11.3 * (q.td || 0) - 14.1 * (q.ints || 0) - 8 * (q.sacks || 0)
  - 1.1 * (q.rush_att || 0) + 0.6 * (q.rush_yds || 0) + 15.9 * (q.rush_td || 0);
// husos horarios (horas respecto del Este) y estadios techados
const TZ: Record<string, number> = { ARI: -2, LAC: -3, LAR: -3, LV: -3, SEA: -3, SF: -3, DEN: -2, CHI: -1, DAL: -1, GB: -1, HOU: -1, KC: -1, MIN: -1, NO: -1, TEN: -1 };
const DOME = new Set(["ARI", "ATL", "DAL", "DET", "HOU", "IND", "LV", "LAR", "LAC", "MIN", "NO"]);
const DEF: any = { k: 20, hca: 48, revert: 2 / 3, mean: 1505, ppe: 25, luck: 0, qa: 0.1, qnew: -25 };
type Team = { elo: number; season: number; last: number; pf: number; pa: number; qbase: number; qr?: number; starter: string | null; gp: number; w: number; l: number; name: string | null };
function features(games: Game[], P: any, starters: Map<string, Record<string, string>>, qbv: Map<string, number>, tos: Map<string, any>, info: Map<string, any>, stake?: Map<string, any>) {
  const S = new Map<string, Team>(), Q = new Map<string, { r: number; n: number }>(), feats = new Map<string, any>();
  let league = 44, lqb = 60; // total medio de la liga; VALUE medio de un titular
  const team = (t: string, season: number, name: string | null) => {
    let x = S.get(t);
    if (!x) { x = { elo: 1505, season, last: -99, pf: 22, pa: 22, qbase: 60, starter: null, gp: 0, w: 0, l: 0, name }; S.set(t, x); }
    if (x.season !== season) { x.elo = P.revert * x.elo + (1 - P.revert) * P.mean; x.pf = 0.6 * x.pf + 0.4 * league / 2; x.pa = 0.6 * x.pa + 0.4 * league / 2; x.gp = 0; x.w = 0; x.l = 0; x.season = season; }
    if (name) x.name = name;
    return x;
  };
  const qr = (id: string | null | undefined) => (id && Q.has(id) ? Q.get(id)!.r : lqb + P.qnew);
  for (const g of games) {
    if (g.status === "ppd") continue;
    const t0 = Date.parse(g.start_time) / DAY;
    const h = team(g.home, g.season, g.home_name), a = team(g.away, g.season, g.away_name);
    const hca = g.neutral ? 0 : 1;
    const rh = t0 - h.last, ra = t0 - a.last;
    const st = starters.get(g.id) || {};
    const sh = st[g.home] ?? h.starter, sa = st[g.away] ?? a.starter;   // titular del partido (en vivo: el esperado)
    const f: any = { h: g.home, a: g.away, hca, elo_h: r1(h.elo), elo_a: r1(a.elo), d: (h.elo - a.elo) / P.ppe,
      hbye: rh >= 12 && rh < 60 ? 1 : 0, abye: ra >= 12 && ra < 60 ? 1 : 0, sdiff: (rh <= 5 ? 1 : 0) - (ra <= 5 ? 1 : 0),
      tza: hca ? Math.abs((TZ[g.home] || 0) - (TZ[g.away] || 0)) : 0, west: hca && (TZ[g.away] || 0) <= -2 && (TZ[g.home] || 0) === 0 && new Date(g.start_time).getUTCHours() < 19 ? 1 : 0,
      qbd: (qr(sh) - h.qbase) - (qr(sa) - a.qbase), qba: qr(sh) - qr(sa), qb_h: sh, qb_a: sa, qbn_h: sh && !Q.has(sh) ? 1 : 0, qbn_a: sa && !Q.has(sa) ? 1 : 0,
      exp_total: (h.pf + a.pa) / 2 + (a.pf + h.pa) / 2, league, po: g.season_type === 3 ? 1 : 0, indoor: DOME.has(g.home) && !g.neutral ? 1 : 0,
      gp_h: h.gp, gp_a: a.gp, week1: h.gp === 0 && a.gp === 0 ? 1 : 0,
      // motivación (simulador de temporada): cambio en la probabilidad de playoffs según el resultado; equipos sin nada en juego
      stk: stake?.has(g.id) ? Number(stake.get(g.id).lev_h) - Number(stake.get(g.id).lev_a) : 0,
      dead: stake?.has(g.id) ? ((Number(stake.get(g.id).p_po_h) < 0.02 || Number(stake.get(g.id).p_po_h) > 0.98) ? 1 : 0) - ((Number(stake.get(g.id).p_po_a) < 0.02 || Number(stake.get(g.id).p_po_a) > 0.98) ? 1 : 0) : 0 };
    feats.set(g.id, f);
    h.last = t0; a.last = t0;
    if (g.status === "post" && g.home_score != null && g.away_score != null) {
      const mov0 = g.home_score - g.away_score, tot = g.home_score + g.away_score;
      const to = tos.get(g.id);
      const luck = to ? 4 * ((to.fl_a - to.fl_h) + 0.5 * (to.in_a - to.in_h)) : 0; // puntos que el local ganó por pérdidas del rival
      const mov = mov0 - (P.luck || 0) * luck;
      const dr = h.elo + (hca ? P.hca : 0) - a.elo;
      const pH = 1 / (1 + 10 ** (-dr / 400));
      const res = mov > 0 ? 1 : mov < 0 ? 0 : 0.5;
      const wd = mov > 0 ? dr : -dr;
      const mult = Math.log(Math.abs(mov) + 1) * 2.2 / (wd * 0.001 + 2.2);
      const delta = P.k * mult * (res - pH);
      h.elo += delta; a.elo -= delta;
      h.pf += 0.15 * (g.home_score - h.pf); h.pa += 0.15 * (g.away_score - h.pa);
      a.pf += 0.15 * (g.away_score - a.pf); a.pa += 0.15 * (g.home_score - a.pa);
      league += 0.01 * (tot - league);
      h.gp++; a.gp++;
      if (mov0 > 0) { h.w++; a.l++; } else if (mov0 < 0) { a.w++; h.l++; }
      // quarterbacks: rating propio (media móvil) y nivel habitual del equipo
      for (const [T, id] of [[h, st[g.home]], [a, st[g.away]]] as [Team, string | undefined][]) {
        if (!id) continue;
        const v = qbv.get(`${g.id}|${id}`);
        if (v == null) continue;
        const q = Q.get(id) || { r: lqb + P.qnew, n: 0 };
        q.r += Math.max(P.qa, 1 / (q.n + 2)) * (v - q.r); q.n++; Q.set(id, q);
        T.qbase += 0.1 * (q.r - T.qbase); T.starter = id; T.qr = q.r;
        lqb += 0.01 * (v - lqb);
      }
    }
  }
  return { feats, teams: S, Q, lqb };
}

// ---------- modelo ----------
// (descanso corto desigual: solo 12 partidos desde 2016, coeficiente inestable; fuera del modelo)
const BASE = ["hca", "d", "hbye", "abye"];
const VARIANTS: Record<string, string[]> = {
  "base": BASE,
  "qb": [...BASE, "qbd"],
  "qb+nivel": [...BASE, "qbd", "qba"],
  "qb+nivel+viaje": [...BASE, "qbd", "qba", "tza", "west"],
  "qb+nivel+motivacion": [...BASE, "qbd", "qba", "stk", "dead"],
};
const TVARS = ["const", "exp_total", "league", "po", "indoor", "week1"];
const val = (f: any, v: string) => (v === "const" ? 1 : Number(f[v] ?? 0));
function ols(X: number[][], y: number[], w: number[], ridge = 1e-6) {
  const p = X[0].length, A = Array.from({ length: p }, () => new Array(p + 1).fill(0));
  for (let i = 0; i < X.length; i++) { const x = X[i]; for (let r = 0; r < p; r++) { A[r][p] += w[i] * x[r] * y[i]; for (let c = 0; c < p; c++) A[r][c] += w[i] * x[r] * x[c]; } }
  for (let r = 0; r < p; r++) A[r][r] += ridge * X.length;
  for (let c = 0; c < p; c++) {
    let pv = c; for (let r = c + 1; r < p; r++) if (Math.abs(A[r][c]) > Math.abs(A[pv][c])) pv = r;
    [A[c], A[pv]] = [A[pv], A[c]];
    for (let r = 0; r < p; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let j = c; j <= p; j++) A[r][j] -= k * A[c][j]; }
  }
  return A.map((row, i) => row[p] / row[i]);
}
type Row = { g: Game; f: any; margin: number; total: number };
const HALF = 2; // media vida de 2 temporadas: la NFL tiene pocos partidos por temporada
function fit(rows: Row[], vars: string[], varTerms: boolean) {
  const last = Math.max(...rows.map((r) => r.g.season)), w = rows.map((r) => 0.5 ** ((last - r.g.season) / HALF));
  const mc = ols(rows.map((r) => vars.map((v) => val(r.f, v))), rows.map((r) => r.margin), w);
  const tc = ols(rows.map((r) => TVARS.map((v) => val(r.f, v))), rows.map((r) => r.total), w);
  const P: any = { margin: Object.fromEntries(vars.map((v, i) => [v, r3(mc[i])])), total: Object.fromEntries(TVARS.map((v, i) => [v, r3(tc[i])])) };
  const res = rows.map((r) => r.margin - vars.reduce((s, v) => s + P.margin[v] * val(r.f, v), 0));
  P.sigma = r3(Math.sqrt(avg(res.map((x) => x * x))));
  // dispersión de la probabilidad: la de menor pérdida logarítmica en las dos últimas temporadas del ajuste
  const rr = rows.map((r, i) => ({ m: r.margin - res[i], y: r.margin > 0 ? 1 : r.margin < 0 ? 0 : 0.5, s: r.g.season, n: (r.f.qbn_h || 0) + (r.f.qbn_a || 0) })).filter((x) => x.s >= last - 1);
  let best = [Infinity, 13, 0];
  for (let sg = 8; sg <= 18.01; sg += 0.25) for (const b of varTerms ? [0, 10, 25, 50, 80] : [0]) {
    const ll = avg(rr.map((x) => { const p = Math.min(Math.max(Phi(x.m / Math.sqrt(sg * sg + b * x.n)), 1e-4), 1 - 1e-4); return -(x.y * Math.log(p) + (1 - x.y) * Math.log(1 - p)); }));
    if (ll < best[0]) best = [ll, sg, b];
  }
  P.sigma_p = best[1]; P.var_qbn = best[2];
  P.n_train = rows.length;
  return P;
}
function predict(f: any, P: any) {
  const contrib: Record<string, number> = {};
  let m = 0;
  for (const v of Object.keys(P.margin)) { const c = P.margin[v] * val(f, v); contrib[v] = r1(c); m += c; }
  let t = 0; for (const v of Object.keys(P.total)) t += P.total[v] * val(f, v);
  const sd = Math.sqrt(P.sigma_p ** 2 + (P.var_qbn || 0) * ((f.qbn_h || 0) + (f.qbn_a || 0)) + (f.extra_var || 0));
  return { p: Phi(m / sd), margin: m, total: t, contrib, sd };
}
function predRow(g: Game, f: any, P: any, version: string, kind: string) {
  const x0 = predict(f, P), x = f.mix ? { ...x0, ...f.mix } : x0;
  return { game_id: g.id, sport: SPORT, kind, model_version: version, start_time: g.start_time, season: g.season, season_type: g.season_type,
    home: g.home, away: g.away, p_home: r3(x.p), pred_margin: r1(x.margin), pred_total: r1(x.total),
    factors: { contrib: x.contrib, elo_h: f.elo_h, elo_a: f.elo_a, exp_total: r1(f.exp_total), league: r1(f.league),
      ...(f.qb_names ? { qb: f.qb_names } : {}), ...(f.escenarios ? { escenarios: f.escenarios, dudas: f.dudas } : {}) },
    home_out: null, away_out: null, updated_at: new Date().toISOString() };
}
function evaluate(pr: any, g: Game) {
  const am = g.home_score! - g.away_score!, at = g.home_score! + g.away_score!;
  const correct = am === 0 ? null : (pr.p_home >= 0.5) === (am > 0);
  const em = am - pr.pred_margin, et = at - pr.pred_total, pf = Math.max(pr.p_home, 1 - pr.p_home), causes: string[] = [];
  if (correct === false && pf >= 0.7) causes.push("sorpresa con favorito claro");
  if (Math.abs(em) >= 21) causes.push("margen muy distinto al esperado");
  if (Math.abs(et) >= 20) causes.push(et > 0 ? "muchos más puntos de lo esperado" : "muchos menos puntos de lo esperado");
  if (correct === false && !causes.length) causes.push(pf < 0.6 ? "partido parejo" : "desvío sin causa identificada");
  return { actual_margin: am, actual_total: at, correct, err_margin: r1(em), err_total: r1(et), causes, evaluated_at: new Date().toISOString() };
}
const completed = (g: Game) => g.status === "post" && g.home_score != null && g.away_score != null;
const toRow = (g: Game, f: any): Row => ({ g, f, margin: g.home_score! - g.away_score!, total: g.home_score! + g.away_score! });

async function loadAllData() {
  const games = (await loadAll("dial_fc_games", "id,sport,season,season_type,start_time,home,away,home_name,away_name,home_score,away_score,status,neutral,box",
    (q) => q.eq("sport", SPORT), "start_time")) as Game[];
  const qbRows = await loadAll("dial_fc_nfl_qb", "game_id,team,athlete_id,name,cmp,att,yds,td,ints,sacks,rush_att,rush_yds,rush_td");
  const tRows = await loadAll("dial_fc_nfl_team", "game_id,team,home,fumbles_lost,ints");
  const iRows = await loadAll("dial_fc_nfl_info", "game_id,indoor,spread,ou,hml,aml");
  const sRows = await loadAll("dial_fc_stake", "game_id,p_po_h,p_po_a,lev_h,lev_a", (q) => q.eq("sport", SPORT));
  const stake = new Map(sRows.map((r: any) => [r.game_id, r]));
  const starters = new Map<string, Record<string, string>>(), qbv = new Map<string, number>(), names = new Map<string, string>();
  const best = new Map<string, any>();
  for (const q of qbRows) {
    qbv.set(`${q.game_id}|${q.athlete_id}`, qbValue(q)); names.set(q.athlete_id, q.name);
    const k = `${q.game_id}|${q.team}`; if (!best.has(k) || q.att > best.get(k).att) best.set(k, q);
  }
  for (const q of best.values()) { const o = starters.get(q.game_id) || {}; o[q.team] = q.athlete_id; starters.set(q.game_id, o); }
  const tos = new Map<string, any>();
  for (const t of tRows) { const o = tos.get(t.game_id) || {}; if (t.home) { o.fl_h = t.fumbles_lost || 0; o.in_h = t.ints || 0; } else { o.fl_a = t.fumbles_lost || 0; o.in_a = t.ints || 0; } tos.set(t.game_id, o); }
  for (const [k, o] of tos) if (o.fl_h == null || o.fl_a == null) tos.delete(k);
  const info = new Map(iRows.map((r: any) => [r.game_id, r]));
  return { games, starters, qbv, names, tos, info, qbRows, stake };
}

// Prueba: ajuste 2017 a 2022 (2016 solo calienta el Elo), prueba desde 2023.
async function rebuild(force: string | null, dry: boolean, luckL: number | null) {
  const D = await loadAllData();
  const P0 = { ...DEF, luck: luckL ?? DEF.luck };
  const { feats, teams } = features(D.games, P0, D.starters, D.qbv, D.tos, D.info, D.stake);
  const done = D.games.filter(completed).filter((g) => g.season >= 2017 && D.starters.has(g.id));
  const train = done.filter((g) => g.season <= 2022).map((g) => toRow(g, feats.get(g.id)));
  const test = done.filter((g) => g.season >= 2023);
  const variantes: any = {};
  let best: any = null;
  for (const name of Object.keys(VARIANTS)) for (const vt of [false]) { // la incertidumbre por quarterback nuevo no mejoró (2026-11-28)
    const vn = vt ? `${name}+incertidumbre` : name;
    const PB = fit(train, VARIANTS[name], vt); PB.variant = name; PB.var_terms = vt; PB.elo = P0;
    const bt: any[] = [];
    for (const g of test) { const pr: any = predRow(g, feats.get(g.id), PB, "nfl-baseline-2017-2022", "backtest"); Object.assign(pr, evaluate(pr, g)); bt.push(pr); }
    const ys = bt.map((r) => (r.actual_margin > 0 ? 1 : r.actual_margin < 0 ? 0 : 0.5));
    const brier = avg(bt.map((r, i) => (r.p_home - ys[i]) ** 2));
    const dec = bt.filter((r) => r.correct != null);
    const bys: any = {};
    bt.forEach((r, i) => { (bys[r.season] ??= []).push((r.p_home - ys[i]) ** 2); });
    variantes[vn] = { brier: Math.round(brier * 1e5) / 1e5, acierto: r3(avg(dec.map((r) => (r.correct ? 1 : 0)))), n: bt.length,
      mae_margen: Math.round(avg(bt.map((r) => Math.abs(r.err_margin))) * 100) / 100, mae_total: Math.round(avg(bt.map((r) => Math.abs(r.err_total))) * 100) / 100,
      sigma_p: PB.sigma_p, var_qbn: PB.var_qbn, coef: PB.margin, por_temporada: Object.fromEntries(Object.entries(bys).map(([k, v]: any) => [k, Math.round(avg(v) * 1e5) / 1e5])) };
    // una variante más compleja debe bajar el Brier en más de 0,0005 (la prueba NFL tiene pocos partidos)
    const cand = { vn, name, vt, PB, bt, brier };
    if (force ? vn === force : (!best || brier < best.brier - 0.0005)) best = cand;
  }
  // mercado en los mismos partidos
  const mk = test.map((g) => { const i = D.info.get(g.id); if (!i?.hml || !i?.aml) return null;
    const im = (ml: number) => (ml < 0 ? -ml / (-ml + 100) : 100 / (ml + 100)); const qh = im(i.hml), qa = im(i.aml);
    const y = g.home_score! > g.away_score! ? 1 : g.home_score! < g.away_score! ? 0 : 0.5; return { id: g.id, p: qh / (qh + qa), y }; }).filter(Boolean) as any[];
  const btById = new Map(best.bt.map((r: any) => [r.game_id, r]));
  const both = mk.filter((m) => btById.has(m.id));
  const mercado = { n: both.length, brier_mercado: r3(avg(both.map((m) => (m.p - m.y) ** 2))), brier_modelo: r3(avg(both.map((m) => ((btById.get(m.id) as any).p_home - m.y) ** 2))),
    acierto_mercado: r3(avg(both.filter((m) => m.y !== 0.5).map((m) => ((m.p >= 0.5) === (m.y === 1) ? 1 : 0)))),
    acierto_modelo: r3(avg(both.filter((m) => m.y !== 0.5).map((m) => (((btById.get(m.id) as any).p_home >= 0.5) === (m.y === 1) ? 1 : 0)))) };
  if (dry) return { elegido: best.vn, luck: P0.luck, train: train.length, test: test.length, variantes, mercado };
  const P = fit(done.map((g) => toRow(g, feats.get(g.id))), VARIANTS[best.name], best.vt); P.variant = best.name; P.var_terms = best.vt; P.elo = P0;
  const version = `nfl-${best.vn}-${new Date().toISOString().slice(0, 10)}`;
  await db.from("dial_fc_model").update({ active: false }).eq("sport", SPORT);
  const { error } = await db.from("dial_fc_model").upsert([
    { version: "nfl-baseline-2017-2022", sport: SPORT, active: false, params: best.PB, metrics: { variantes, mercado }, notes: `Ajuste 2017 a 2022, probado desde 2023. Variante: ${best.vn}.` },
    { version, sport: SPORT, active: true, params: P, metrics: { variantes, mercado }, notes: "Modelo NFL activo: variante ganadora con toda la historia desde 2017." }], { onConflict: "version" });
  if (error) throw error;
  await upsertChunks("dial_fc_predictions", best.bt, "game_id,kind");
  await upsertChunks("dial_fc_ratings", ratingsRows(teams), "sport,team");
  return { elegido: best.vn, version, variantes, mercado };
}
const ratingsRows = (teams: Map<string, Team>) => [...teams.entries()].map(([t, x]) => ({ sport: SPORT, team: t, team_name: x.name, elo: r1(x.elo), season: x.season,
  games: x.gp, wins: x.w, losses: x.l, extra: { pts_favor: r1(x.pf), pts_contra: r1(x.pa), qbr: x.qr != null ? r1(x.qr) : null, qbase: r1(x.qbase) }, updated_at: new Date().toISOString() }));

// reporte de lesiones: estado de cada jugador por equipo
async function injuries() {
  const out = new Map<string, Map<string, string>>();
  try {
    const j = await espn("injuries");
    for (const tb of j?.injuries || []) {
      const abbr = ab(tb.team?.abbreviation || tb.injuries?.[0]?.athlete?.team?.abbreviation || "");
      const m = new Map<string, string>();
      for (const x of tb.injuries || []) if (x.athlete?.displayName) m.set(x.athlete.displayName, String(x.status || ""));
      if (abbr) out.set(abbr, m);
    }
  } catch (_) { /* sin reporte: el pronóstico sigue */ }
  return out;
}
// probabilidad de jugar en la NFL según el estado del reporte final
const playProb = (st: string) => /out|ir|reserve|suspen/i.test(st) ? 0 : /doubt/i.test(st) ? 0.15 : /question/i.test(st) ? 0.75 : 1;

async function activeModel() {
  const { data, error } = await db.from("dial_fc_model").select("*").eq("sport", SPORT).eq("active", true).order("created_at", { ascending: false }).limit(1);
  if (error) throw error;
  return data?.[0];
}
async function auto() {
  const now = Date.now();
  const ingested = await ingest(Array.from({ length: 12 }, (_, i) => `scoreboard?dates=${ymd(now + (i - 4) * DAY)}`));
  const bx = await boxes(40);
  const model = await activeModel();
  if (!model) return { ingested, boxes: bx, nota: "sin modelo activo" };
  const D = await loadAllData();
  const { feats, teams, Q, lqb } = features(D.games, model.params.elo || DEF, D.starters, D.qbv, D.tos, D.info, D.stake);
  const byId = new Map(D.games.map((g) => [g.id, g]));
  // 1) evaluar lo vencido
  const { data: pend } = await db.from("dial_fc_predictions").select("*").eq("sport", SPORT).eq("kind", "live").is("evaluated_at", null).lt("start_time", new Date(now).toISOString());
  const evals = (pend || []).map((pr: any) => { const g = byId.get(pr.game_id); return g && completed(g) ? { ...pr, ...evaluate(pr, g) } : null; }).filter(Boolean);
  if (evals.length) await upsertChunks("dial_fc_predictions", evals, "game_id,kind");
  // 2) pronosticar los próximos 8 días; el titular esperado es el último que jugó, salvo que el reporte lo dé como baja
  const up = D.games.filter((g) => g.status === "pre" && Date.parse(g.start_time) > now && Date.parse(g.start_time) < now + 8 * DAY);
  let preds: any[] = [];
  if (up.length) {
    const inj = await injuries(), P = model.params;
    const recentQbs = (team: string) => { // quarterbacks del equipo esta temporada, del más usado al menos usado
      const season = Math.max(...D.games.map((g) => g.season)), ids = new Set(D.games.filter((g) => g.season === season).map((g) => g.id));
      const c = new Map<string, number>();
      for (const q of D.qbRows) if (q.team === team && ids.has(q.game_id)) c.set(q.athlete_id, (c.get(q.athlete_id) || 0) + q.att);
      return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    };
    const rating = (id: string | null) => (id && Q.has(id) ? Q.get(id)!.r : lqb + (P.elo?.qnew ?? DEF.qnew));
    preds = up.map((g) => {
      const f: any = { ...feats.get(g.id) };
      const opts = (team: string, cur: string | null) => {
        const st = cur ? inj.get(team)?.get(D.names.get(cur) || "") : undefined, q = st ? playProb(st) : 1;
        const backup = recentQbs(team).find((id) => id !== cur && playProb(inj.get(team)?.get(D.names.get(id) || "") || "") > 0) || null;
        return { cur, q, st, backup };
      };
      const H = opts(g.home, teams.get(g.home)?.starter || null), A = opts(g.away, teams.get(g.away)?.starter || null);
      const qbf = (hq: string | null, aq: string | null) => ({ ...f, qbd: (rating(hq) - teams.get(g.home)!.qbase) - (rating(aq) - teams.get(g.away)!.qbase), qba: rating(hq) - rating(aq),
        qbn_h: hq && !Q.has(hq) ? 1 : 0, qbn_a: aq && !Q.has(aq) ? 1 : 0 });
      // escenarios del quarterback: juega el titular o entra el suplente
      const sc: any[] = [];
      for (const [hq, hp] of [[H.cur, H.q], [H.backup, 1 - H.q]] as [string | null, number][]) for (const [aq, ap] of [[A.cur, A.q], [A.backup, 1 - A.q]] as [string | null, number][]) {
        if (hp * ap <= 0) continue;
        const x = predict(qbf(hq, aq), P);
        sc.push({ pr: hp * ap, p: x.p, m: x.margin, t: x.total, sd: x.sd, out: [...(hq !== H.cur ? [D.names.get(H.cur || "") || "QB local"] : []), ...(aq !== A.cur ? [D.names.get(A.cur || "") || "QB visita"] : [])] });
      }
      const m = sc.reduce((s, x) => s + x.pr * x.m, 0), t = sc.reduce((s, x) => s + x.pr * x.t, 0), p = sc.reduce((s, x) => s + x.pr * x.p, 0);
      Object.assign(f, qbf(H.q > 0 ? H.cur : H.backup, A.q > 0 ? A.cur : A.backup));
      f.qb_names = { local: D.names.get((H.q > 0 ? H.cur : H.backup) || "") || null, visita: D.names.get((A.q > 0 ? A.cur : A.backup) || "") || null };
      if (sc.length > 1) {
        f.mix = { p, margin: m, total: t };
        f.escenarios = sc.sort((a, b) => b.pr - a.pr).map((s) => ({ pr: r3(s.pr), p: r3(s.p), m: r1(s.m), out: s.out }));
        f.dudas = [...(H.q > 0 && H.q < 1 ? [{ n: D.names.get(H.cur || ""), q: r3(H.q) }] : []), ...(A.q > 0 && A.q < 1 ? [{ n: D.names.get(A.cur || ""), q: r3(A.q) }] : [])];
      }
      return predRow(g, f, P, model.version, "live");
    });
    // referencia del mercado (no entra al modelo)
    try {
      const { data: od } = await db.from("dial_fc_odds").select("game_id,p_home,spread_home,total,details,provider").in("game_id", preds.map((r) => r.game_id));
      const om = new Map((od || []).map((o: any) => [o.game_id, o]));
      for (const r of preds) { const o: any = om.get(r.game_id); if (o) r.factors.mercado = { p: o.p_home, sp: o.spread_home, tot: o.total, det: o.details, src: o.provider }; }
    } catch (_) { /* sin líneas */ }
    await upsertChunks("dial_fc_predictions", preds, "game_id,kind");
  }
  await upsertChunks("dial_fc_ratings", ratingsRows(teams), "sport,team");
  return { ingested, boxes: bx, evaluated: evals.length, predicted: preds.length, model: model.version };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const u = new URL(req.url);
  const action = u.searchParams.get("action") || "auto";
  const { data: sec } = await db.from("dial_fc_secrets").select("value").eq("name", "admin_key").maybeSingle();
  const admin = !!sec?.value && req.headers.get("x-admin-key") === sec.value;
  if (action !== "auto" && !admin) return json({ error: "no autorizado" }, 403);
  if (action === "auto" && !admin) { // la app lo llama al abrir NFL: como mucho una vez por hora
    const { data: last } = await db.from("dial_fc_runs").select("started_at").eq("sport", SPORT).eq("action", "auto").eq("ok", true).order("started_at", { ascending: false }).limit(1);
    if (last?.[0] && Date.now() - Date.parse(last[0].started_at) < 55 * 60000) return json({ skipped: true, last: last[0].started_at });
  }
  if (action === "probe") {
    try {
      const j = await espn(u.searchParams.get("p") || "scoreboard");
      let x: any = j; for (const k of (u.searchParams.get("k") || "").split(".").filter(Boolean)) x = x?.[isNaN(Number(k)) ? k : Number(k)];
      const off = Number(u.searchParams.get("o") || 0);
      return json({ keys: x && typeof x === "object" ? Object.keys(x).slice(0, 60) : null, sample: JSON.stringify(x).slice(off, off + 5000) });
    } catch (e) { return json({ error: String(e) }, 500); }
  }
  const { data: run } = await db.from("dial_fc_runs").insert({ sport: SPORT, action }).select("id").single();
  const finish = async (ok: boolean, summary: any) => { if (run) await db.from("dial_fc_runs").update({ ok, summary, finished_at: new Date().toISOString() }).eq("id", run.id); };
  try {
    let out: any;
    if (action === "backfill") { const y = Number(u.searchParams.get("season")); out = { season: y, ingested: await ingest(seasonPaths(y)) }; }
    else if (action === "boxes") out = await boxes(Number(u.searchParams.get("n") || 120));
    else if (action === "rebuild") out = await rebuild(u.searchParams.get("variant"), u.searchParams.get("dry") === "1", u.searchParams.get("luck") != null ? Number(u.searchParams.get("luck")) : null);
    else if (action === "auto") out = await auto();
    else return json({ error: "acción desconocida" }, 400);
    await finish(true, out);
    return json(out);
  } catch (e) {
    const msg = String((e as any)?.message || e);
    await finish(false, { error: msg });
    return json({ error: msg }, 500);
  }
});

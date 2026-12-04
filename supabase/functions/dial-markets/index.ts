// Dial Espejo · Mercados: lectura ejecutiva de los mercados del mundo y proyección trimestral a 2 años.
// Fuentes públicas y gratuitas: Yahoo Finance (índices, tasas, monedas, materias primas), FRED de la Fed de St. Louis
// (spreads de crédito, condiciones financieras, curva y tasa real; los trae la base con dial_mkt_fred_refresh) y
// multpl.com (CAPE de Shiller). Todo se calcula aquí y se guarda 20 minutos; la app solo lee.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { lines, localize, type RD } from "./i18n.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (b: unknown, status = 200, age = 300) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": `public, max-age=${age}` } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const UA = { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36" };
const TTL = 20 * 60000;

type Pt = { t: number; v: number }; // t = día (días desde 1970, UTC)
type Ser = Pt[];
const DAYMS = 86400000;
const today = () => Math.floor(Date.now() / DAYMS);
const iso = (t: number) => new Date(t * DAYMS).toISOString().slice(0, 10);

// ---------- números ----------
function erf(x: number) {
  const s = Math.sign(x); x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
}
const Phi = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const quant = (a: number[], p: number, sorted = false) => { const s = sorted ? a : [...a].sort((x, y) => x - y); const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
function mulberry(seed: number) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

// valor vigente en el día t (última observación <= t)
function at(s: Ser, t: number): number | null {
  let lo = 0, hi = s.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; }
  return r < 0 ? null : s[r].v;
}
const last = (s: Ser) => s[s.length - 1];

// ---------- fuentes ----------
async function yahoo(sym: string, range = "10y"): Promise<Ser> {
  for (const host of ["query1", "query2"]) {
    try {
      const r = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=1d`, { headers: UA, signal: AbortSignal.timeout(12000) });
      if (!r.ok) continue;
      const j = await r.json(); const x = j?.chart?.result?.[0]; if (!x) continue;
      const ts: number[] = x.timestamp || [], c: (number | null)[] = x.indicators?.quote?.[0]?.close || [];
      const off = x.meta?.gmtoffset || 0; const out: Ser = [];
      ts.forEach((t, i) => { const v = c[i]; if (v != null && isFinite(v) && v > 0) { const d = Math.floor((t + off) / 86400); if (out.length && last(out).t === d) last(out).v = v; else out.push({ t: d, v }); } });
      if (out.length) return out;
    } catch (_) { /* siguiente host */ }
  }
  return [];
}
// IPSA e IGPA oficiales (administrados por MSCI desde el 1 sep 2026). Yahoo solo entrega el valor del día y el cierre
// anterior, así que la historia se va guardando en dial_mkt_cl desde el 30 nov 2026.
async function chileIdx() {
  const L: [string, string][] = [["MXIPSAGC.SN", "IPSA"], ["MXIGPAGC.SN", "IGPA"]];
  const out = await Promise.all(L.map(async ([sym, n]) => {
    try {
      const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`, { headers: UA, signal: AbortSignal.timeout(8000) });
      const m = (await r.json())?.chart?.result?.[0]?.meta; if (!m?.regularMarketPrice) return null;
      const t = Math.floor((m.regularMarketTime + (m.gmtoffset ?? -10800)) / 86400);
      await db.from("dial_mkt_cl").upsert({ sym, d: iso(t), v: m.regularMarketPrice });
      const { data } = await db.from("dial_mkt_cl").select("d,v").eq("sym", sym).order("d");
      const ser = (data || []).map((x: { d: string; v: number }) => [Math.floor(Date.parse(x.d) / DAYMS), x.v] as [number, number]);
      const prev = m.chartPreviousClose || null;
      return { s: sym, n, v: m.regularMarketPrice, prev, d1: prev ? Math.round((m.regularMarketPrice / prev - 1) * 10000) / 100 : null, asof: iso(t), ser };
    } catch (_) { return null; }
  }));
  return out.filter(Boolean);
}
async function cape(): Promise<Ser> {
  try {
    const r = await fetch("https://www.multpl.com/shiller-pe/table/by-month", { headers: UA, signal: AbortSignal.timeout(10000) });
    const h = await r.text(); const out: Ser = [];
    for (const m of h.matchAll(/<td>([A-Z][a-z]{2} \d{1,2}, \d{4})<\/td>\s*<td>\s*(?:&#x2002;|&ensp;)?\s*([0-9]+\.[0-9]+)/g)) {
      const t = Math.floor(Date.parse(m[1] + " UTC") / DAYMS); if (isFinite(t)) out.push({ t, v: +m[2] });
    }
    return out.sort((a, b) => a.t - b.t).filter((p) => p.t > today() - 365 * 11);
  } catch (_) { return []; }
}
async function fred(): Promise<Record<string, Ser>> {
  const { data: st } = await db.from("dial_mkt_state").select("updated_at").eq("key", "fred").maybeSingle();
  if (!st || Date.now() - Date.parse(st.updated_at) > 12 * 3600000) { try { await db.rpc("dial_mkt_fred_refresh"); } catch (_) { /* sigue con lo guardado */ } }
  const out: Record<string, Ser> = {};
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("dial_mkt_fred").select("series,d,v").order("series").order("d").range(from, from + 999);
    if (error || !data?.length) break;
    for (const r of data) (out[r.series] ||= []).push({ t: Math.floor(Date.parse(r.d) / DAYMS), v: r.v });
    if (data.length < 1000) break;
  }
  return out;
}

// ---------- universo ----------
// Bolsas: [símbolo, nombre, bandera, región]
const EXCH: [string, string, string, string][] = [
  ["^GSPC", "S&P 500", "🇺🇸", "na"], ["^IXIC", "Nasdaq", "🇺🇸", "na"], ["^DJI", "Dow Jones", "🇺🇸", "na"], ["^GSPTSE", "S&P/TSX", "🇨🇦", "na"],
  ["CHL", "MSCI Chile", "🇨🇱", "la"], ["^BVSP", "Ibovespa", "🇧🇷", "la"], ["^MXX", "S&P/BMV IPC", "🇲🇽", "la"],
  ["^FTSE", "FTSE 100", "🇬🇧", "eu"], ["^GDAXI", "DAX", "🇩🇪", "eu"], ["^FCHI", "CAC 40", "🇫🇷", "eu"], ["^SSMI", "SMI", "🇨🇭", "eu"], ["^IBEX", "IBEX 35", "🇪🇸", "eu"], ["FTSEMIB.MI", "FTSE MIB", "🇮🇹", "eu"],
  ["^N225", "Nikkei 225", "🇯🇵", "as"], ["000001.SS", "Shanghai", "🇨🇳", "as"], ["^HSI", "Hang Seng", "🇭🇰", "as"], ["^KS11", "KOSPI", "🇰🇷", "as"], ["^NSEI", "Nifty 50", "🇮🇳", "as"], ["^AXJO", "S&P/ASX 200", "🇦🇺", "as"], ["^TWII", "TAIEX", "🇹🇼", "as"],
  ["^TASI.SR", "Tadawul", "🇸🇦", "me"],
];
const REG: Record<string, string> = { na: "na", la: "la", eu: "eu", as: "as", me: "me" };
const MACRO = ["ACWI", "^STOXX50E", "^VIX", "^VIX3M", "^IRX", "^TNX", "DX-Y.NYB", "CLP=X", "HG=F", "BZ=F", "GC=F", "ECH"];
// Monedas: [código, nombre, bandera, símbolo Yahoo, true si Yahoo da dólares por unidad (EURUSD) en vez de unidades por dólar]
const FX: [string, string, string, string, boolean][] = [
  ["EUR", "Euro", "🇪🇺", "EURUSD=X", true], ["GBP", "Libra esterlina", "🇬🇧", "GBPUSD=X", true], ["JPY", "Yen japonés", "🇯🇵", "JPY=X", false],
  ["CNY", "Yuan chino", "🇨🇳", "CNY=X", false], ["CHF", "Franco suizo", "🇨🇭", "CHF=X", false], ["CAD", "Dólar canadiense", "🇨🇦", "CAD=X", false],
  ["AUD", "Dólar australiano", "🇦🇺", "AUDUSD=X", true], ["KRW", "Won surcoreano", "🇰🇷", "KRW=X", false], ["INR", "Rupia india", "🇮🇳", "INR=X", false],
  ["BRL", "Real brasileño", "🇧🇷", "BRL=X", false], ["MXN", "Peso mexicano", "🇲🇽", "MXN=X", false], ["ARS", "Peso argentino", "🇦🇷", "ARS=X", false],
  ["COP", "Peso colombiano", "🇨🇴", "COP=X", false], ["PEN", "Sol peruano", "🇵🇪", "PEN=X", false],
  ["DKK", "Corona danesa", "🇩🇰", "DKK=X", false], ["HKD", "Dólar de Hong Kong", "🇭🇰", "HKD=X", false], ["TWD", "Dólar taiwanés", "🇹🇼", "TWD=X", false], ["SAR", "Riyal saudí", "🇸🇦", "SAR=X", false],
];
// Compañías que más pesan en los índices del mundo: [símbolo, nombre, bandera, sector, moneda, acciones en circulación (miles de millones, últimos reportes)]
// La capitalización es aproximada: acciones en circulación × precio de cierre, pasada a dólares con el tipo de cambio del día.
const COS: [string, string, string, string, string, number, [string, number]?][] = [
  ["AAPL", "Apple", "🇺🇸", "tech", "USD", 14.84], ["MSFT", "Microsoft", "🇺🇸", "tech", "USD", 7.43], ["NVDA", "NVIDIA", "🇺🇸", "semi", "USD", 24.3],
  ["GOOGL", "Alphabet", "🇺🇸", "comm", "USD", 12.1],
  // Anthropic: salió a bolsa en Nasdaq el 19 nov 2026 a US$ 83; acciones totales (incluye restringidas y opciones) ≈ 1,76 billones / 97,17
  ["ANT", "Anthropic", "🇺🇸", "tech", "USD", 18.1, ["2026-11-19", 83]], ["AMZN", "Amazon", "🇺🇸", "cons", "USD", 10.7], ["META", "Meta", "🇺🇸", "comm", "USD", 2.52],
  ["AVGO", "Broadcom", "🇺🇸", "semi", "USD", 4.72], ["TSLA", "Tesla", "🇺🇸", "auto", "USD", 3.22], ["BRK-B", "Berkshire Hathaway", "🇺🇸", "fin", "USD", 2.157],
  ["2330.TW", "TSMC", "🇹🇼", "semi", "TWD", 25.93], ["LLY", "Eli Lilly", "🇺🇸", "health", "USD", 0.897], ["JPM", "JPMorgan Chase", "🇺🇸", "fin", "USD", 2.75],
  ["V", "Visa", "🇺🇸", "fin", "USD", 1.93], ["WMT", "Walmart", "🇺🇸", "cons", "USD", 7.98], ["ORCL", "Oracle", "🇺🇸", "tech", "USD", 2.81],
  ["XOM", "Exxon Mobil", "🇺🇸", "energy", "USD", 4.3], ["2222.SR", "Saudi Aramco", "🇸🇦", "energy", "SAR", 242], ["005930.KS", "Samsung Electronics", "🇰🇷", "tech", "KRW", 5.92],
  ["0700.HK", "Tencent", "🇨🇳", "comm", "HKD", 9.15], ["ASML.AS", "ASML", "🇳🇱", "semi", "EUR", 0.393], ["MC.PA", "LVMH", "🇫🇷", "cons", "EUR", 0.5],
  ["SAP.DE", "SAP", "🇩🇪", "tech", "EUR", 1.17], ["NOVO-B.CO", "Novo Nordisk", "🇩🇰", "health", "DKK", 4.44], ["NESN.SW", "Nestlé", "🇨🇭", "cons", "CHF", 2.58],
  ["7203.T", "Toyota", "🇯🇵", "auto", "JPY", 13.0], ["RELIANCE.NS", "Reliance Industries", "🇮🇳", "energy", "INR", 13.53],
  ["PETR4.SA", "Petrobras", "🇧🇷", "energy", "BRL", 12.89], ["VALE3.SA", "Vale", "🇧🇷", "mining", "BRL", 4.27], ["SQM", "SQM", "🇨🇱", "mining", "USD", 0.2857],
];
// Países: [código, bandera, moneda, índices]
const CTRY: [string, string, string, string[]][] = [
  ["US", "🇺🇸", "USD", ["^GSPC", "^IXIC", "^DJI"]], ["CA", "🇨🇦", "CAD", ["^GSPTSE"]], ["CL", "🇨🇱", "CLP", ["CHL"]], ["BR", "🇧🇷", "BRL", ["^BVSP"]], ["MX", "🇲🇽", "MXN", ["^MXX"]],
  ["GB", "🇬🇧", "GBP", ["^FTSE"]], ["DE", "🇩🇪", "EUR", ["^GDAXI"]], ["FR", "🇫🇷", "EUR", ["^FCHI"]], ["CH", "🇨🇭", "CHF", ["^SSMI"]], ["ES", "🇪🇸", "EUR", ["^IBEX"]], ["IT", "🇮🇹", "EUR", ["FTSEMIB.MI"]],
  ["JP", "🇯🇵", "JPY", ["^N225"]], ["CN", "🇨🇳", "CNY", ["000001.SS"]], ["HK", "🇭🇰", "HKD", ["^HSI"]], ["KR", "🇰🇷", "KRW", ["^KS11"]], ["IN", "🇮🇳", "INR", ["^NSEI"]], ["AU", "🇦🇺", "AUD", ["^AXJO"]], ["TW", "🇹🇼", "TWD", ["^TWII"]],
  ["SA", "🇸🇦", "SAR", ["^TASI.SR"]],
];
const CONE: [string, string][] = [["ACWI", "MSCI Mundo"], ["^GSPC", "S&P 500"], ["CHL", "MSCI Chile en pesos"], ["^BVSP", "Ibovespa"], ["^STOXX50E", "Euro Stoxx 50"], ["^N225", "Nikkei 225"]];
const HZ = [1, 7, 30, 91, 365]; // día (observación anterior), semana, mes, trimestre, año
const HZN = ["en el día", "en la semana", "en el mes", "en el trimestre", "en el año"];

// ---------- formato ----------
// formato chileno sin Intl (toLocaleString es muy lento en el runtime y agotaba el tiempo de CPU)
const nf = (x: number, d = 1) => { const [i, f] = Math.abs(x).toFixed(d).split("."); const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, "."); return (x < 0 && +Math.abs(x).toFixed(d) !== 0 ? "-" : "") + g + (f ? "," + f : ""); };
const sg = (x: number, d = 1) => (x > 0 ? "+" : x < 0 ? "−" : "") + nf(Math.abs(x), d);
type Kind = "pct" | "pb" | "pp" | "pt" | "abs2" | "abs1";
function delta(kind: Kind, a: number, b: number) {
  if (kind === "pct") { const x = (a / b - 1) * 100; return { x, s: sg(x, 1) + "%" }; }
  if (kind === "pb") { const x = (a - b) * 100; return { x, s: sg(x, 0) + " pb" }; }
  if (kind === "pp") { const x = a - b; return { x, s: sg(x, 1) + " pp" }; }
  if (kind === "pt") { const x = a - b; return { x, s: sg(x, 1) + " pts" }; }
  if (kind === "abs2") { const x = a - b; return { x, s: sg(x, 2) }; }
  const x = a - b; return { x, s: sg(x, 1) };
}
// cambio del valor vigente en t respecto de hace h días (h=1: observación anterior)
function chg(s: Ser, t: number, h: number, kind: Kind) {
  let lo = 0, hi = s.length - 1, i = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m].t <= t) { i = m; lo = m + 1; } else hi = m - 1; } if (i < 1) return null;
  const a = s[i].v; const b = h === 1 ? s[i - 1].v : at(s, s[i].t - h); if (b == null) return null;
  return delta(kind, a, b);
}

// ---------- modelo GARCH(1,1) ----------
function garch(r: number[]) {
  const v0 = mean(r.map((x) => x * x)); let best = { a: 0.08, b: 0.9, ll: -Infinity };
  for (let a = 0.02; a <= 0.3; a += 0.02) for (let b = 0.5; b <= 0.98; b += 0.02) {
    if (a + b >= 0.995) continue; const w = v0 * (1 - a - b); let h = v0, ll = 0;
    for (const x of r) { ll += -0.5 * (Math.log(h) + (x * x) / h); h = w + a * x * x + b * h; }
    if (ll > best.ll) best = { a, b, ll };
  }
  const w = v0 * (1 - best.a - best.b); const hs: number[] = []; let h = v0;
  for (const x of r) { hs.push(h); h = w + best.a * x * x + best.b * h; }
  const z = r.map((x, i) => x / Math.sqrt(hs[i])); const zm = mean(z), zs = sd(z);
  return { a: best.a, b: best.b, w, v0, hs, hNext: h, z: z.map((x) => (x - zm) / zs) };
}
function weekly(s: Ser): Ser {
  const out: Ser = []; for (const p of s) { const wk = Math.floor((p.t + 3) / 7); if (out.length && Math.floor((last(out).t + 3) / 7) === wk) last(out).t = p.t, last(out).v = p.v; else out.push({ ...p }); }
  return out;
}

// ---------- cálculo principal ----------
async function compute() {
  const syms = [...new Set([...EXCH.map((e) => e[0]).filter((s) => s !== "CHL"), ...MACRO, ...FX.map((f) => f[3])])];
  const [got, gotCo] = await Promise.all([Promise.all(syms.map((s) => yahoo(s))), Promise.all(COS.map((c) => yahoo(c[0], "2y")))]);
  const Y: Record<string, Ser> = {}; syms.forEach((s, i) => (Y[s] = got[i]));
  const [F, CA, CLX] = await Promise.all([fred(), cape(), chileIdx()]);
  // MSCI Chile en pesos = ECH (USD) × dólar en Chile
  Y["CHL"] = (Y["ECH"] || []).map((p) => { const c = at(Y["CLP=X"] || [], p.t); return c ? { t: p.t, v: p.v * c } : null; }).filter(Boolean) as Ser;
  const T = today();

  // Series derivadas
  const spx = Y["^GSPC"]; const rv: Ser = [];
  for (let i = 21; i < spx.length; i++) { const r: number[] = []; for (let k = i - 20; k <= i; k++) r.push(Math.log(spx[k].v / spx[k - 1].v)); rv.push({ t: spx[i].t, v: sd(r) * Math.sqrt(252) * 100 }); }
  const vixS = Y["^VIX"] || [], v3S = Y["^VIX3M"] || [];
  const vrp: Ser = rv.map((p) => { const v = at(vixS, p.t); return v == null ? null : { t: p.t, v: v - p.v }; }).filter(Boolean) as Ser;
  const vts: Ser = vixS.map((p) => { const v3 = at(v3S, p.t); return v3 ? { t: p.t, v: p.v / v3 } : null; }).filter(Boolean) as Ser;
  const cur = F["T10Y3M"] || []; const rec: Ser = [];
  for (let i = 20; i < cur.length; i++) { const m = mean(cur.slice(i - 20, i + 1).map((p) => p.v)); rec.push({ t: cur[i].t, v: Phi(-0.5333 - 0.6330 * m) * 100 }); }
  const ecy: Ser = CA.map((p) => { const r = at(F["DFII10"] || [], p.t); return r == null ? null : { t: p.t, v: 100 / p.v - r }; }).filter(Boolean) as Ser;
  // Amplitud: % de bolsas sobre su media de 200 sesiones (semanal hacia atrás, diaria al final)
  const sma: Record<string, Ser> = {};
  for (const [s] of EXCH) { const x = Y[s] || []; const o: Ser = []; let acc = 0; for (let i = 0; i < x.length; i++) { acc += x[i].v; if (i >= 200) acc -= x[i - 200].v; if (i >= 199) o.push({ t: x[i].t, v: acc / 200 }); } sma[s] = o; }
  const bdays: number[] = []; for (let t = T - 3650; t < T - 14; t += 7) bdays.push(t); for (let t = T - 14; t <= T; t++) bdays.push(t);
  const br: Ser = bdays.map((t) => { let n = 0, up = 0; for (const [s] of EXCH) { const v = at(Y[s] || [], t), m = at(sma[s], t); if (v != null && m != null) { n++; if (v > m) up++; } } return n >= 10 ? { t, v: (up / n) * 100 } : null; }).filter(Boolean) as Ser;
  const brDedup: Ser = []; for (const p of br) { if (brDedup.length && last(brDedup).v === p.v && p.t - last(brDedup).t < 3) continue; brDedup.push(p); }

  // Indicadores: [id, grupo, nombre, serie, kind del cambio, decimales, unidad, regla, fuente]
  type Rule = (v: number, s: Ser, t: number) => "f" | "n" | "a";
  const c3 = (s: Ser, t: number, k: Kind) => chg(s, t, 91, k)?.x ?? 0;
  const IND: { id: string; g: string; n: string; s: Ser; k: Kind; d: number; u: string; rule: Rule; txt: Record<string, string>; src: string }[] = [
    { id: "vix", g: "Riesgo y volatilidad", n: "VIX (volatilidad implícita S&P 500)", s: Y["^VIX"], k: "pt", d: 1, u: "", rule: (v) => (v < 16 ? "f" : v > 25 ? "a" : "n"),
      txt: { f: "Calma: bajo 16 el mercado no paga por protegerse.", n: "Miedo moderado; sobre 25 suele acompañar caídas fuertes.", a: "Miedo alto: sobre 25 el mercado paga caro por protegerse." }, src: "Whaley (2000); Rey (2013), ciclo financiero global" },
    { id: "rv", g: "Riesgo y volatilidad", n: "Volatilidad realizada S&P 500 (21 días)", s: rv, k: "pp", d: 1, u: "%", rule: (v) => (v < 12 ? "f" : v > 20 ? "a" : "n"),
      txt: { f: "Bajo su promedio histórico cercano a 16%.", n: "Cerca de su promedio histórico de 16%.", a: "Sobre 20%: oscilaciones diarias grandes." }, src: "Andersen y Bollerslev (1998)" },
    { id: "vrp", g: "Riesgo y volatilidad", n: "Prima de volatilidad (VIX menos volatilidad realizada)", s: vrp, k: "pt", d: 1, u: " pts", rule: (v) => (v > 5 ? "f" : v < 0 ? "a" : "n"),
      txt: { f: "El mercado paga caro por protegerse; históricamente antecede mejores retornos.", n: "Prima en rango normal.", a: "Negativa: la volatilidad real supera a la esperada; estrés en curso." }, src: "Bollerslev, Tauchen y Zhou (2009)" },
    { id: "vts", g: "Riesgo y volatilidad", n: "Curva del VIX (1 mes / 3 meses)", s: vts, k: "abs2", d: 2, u: "", rule: (v) => (v > 1 ? "a" : v < 0.9 ? "f" : "n"),
      txt: { f: "Curva normal: el miedo de corto plazo es menor que el de mediano.", n: "Curva plana: el mercado se prepara para turbulencia.", a: "Invertida: el miedo inmediato supera al de 3 meses; señal clásica de estrés agudo." }, src: "Johnson (2017); Simon y Campasano (2014)" },
    { id: "tnx", g: "Tasas y ciclo", n: "Treasury EE.UU. 10 años", s: Y["^TNX"], k: "pb", d: 2, u: "%", rule: (_v, s, t) => { const c = c3(s, t, "pb"); return c > 40 ? "a" : c < -40 ? "f" : "n"; },
      txt: { f: "Bajó más de 40 pb en 3 meses: abarata el capital.", n: "Sin shock de tasas en los últimos 3 meses.", a: "Subió más de 40 pb en 3 meses: encarece el capital y castiga a las acciones." }, src: "Fama y French (1989)" },
    { id: "curve", g: "Tasas y ciclo", n: "Curva 10 años menos 3 meses", s: cur, k: "pb", d: 2, u: " pp", rule: (v) => (v < 0 ? "a" : v > 1 ? "f" : "n"),
      txt: { f: "Curva con pendiente sana: sin señal de recesión.", n: "Positiva pero plana: señal de recesión débil.", a: "Invertida: el predictor clásico de recesión." }, src: "Estrella y Mishkin (1998)" },
    { id: "rec", g: "Tasas y ciclo", n: "Probabilidad de recesión EE.UU. a 12 meses", s: rec, k: "pp", d: 0, u: "%", rule: (v) => (v > 40 ? "a" : v < 25 ? "f" : "n"),
      txt: { f: "Baja: bajo 25%.", n: "Intermedia; sobre 40% históricamente precede recesiones.", a: "Sobre 40%: nivel que históricamente precede recesiones." }, src: "Modelo probit de la curva, Fed de Nueva York" },
    { id: "hy", g: "Crédito y liquidez", n: "Spread high yield EE.UU.", s: F["BAMLH0A0HYM2"] || [], k: "pb", d: 2, u: "%", rule: (v) => (v < 4 ? "f" : v > 6 ? "a" : "n"),
      txt: { f: "Estrecho: el crédito no ve estrés. Es la señal adelantada más confiable.", n: "En zona media: el crédito empieza a pedir más premio.", a: "Sobre 6%: el crédito descuenta estrés." }, src: "Gilchrist y Zakrajšek (2012)" },
    { id: "nfci", g: "Crédito y liquidez", n: "Condiciones financieras (NFCI)", s: F["NFCI"] || [], k: "abs2", d: 2, u: "", rule: (v) => (v < -0.3 ? "f" : v > 0 ? "a" : "n"),
      txt: { f: "Bajo cero: condiciones más holgadas que el promedio.", n: "Cerca del promedio histórico.", a: "Sobre cero: condiciones más restrictivas que el promedio." }, src: "Fed de Chicago; Brave y Butters (2011)" },
    { id: "dxy", g: "Dólar y emergentes", n: "Dólar global (DXY)", s: Y["DX-Y.NYB"], k: "pct", d: 1, u: "", rule: (_v, s, t) => { const c = c3(s, t, "pct"); return c > 3 ? "a" : c < -3 ? "f" : "n"; },
      txt: { f: "Se debilita: alivia el financiamiento de emergentes.", n: "Estable en los últimos 3 meses.", a: "Se fortalece: endurece el financiamiento global y resta a emergentes." }, src: "Bruno y Shin (2015)" },
    { id: "em", g: "Dólar y emergentes", n: "Spread de bonos corporativos emergentes", s: F["BAMLEMCBPIOAS"] || [], k: "pb", d: 2, u: "%", rule: (v) => (v < 2.5 ? "f" : v > 4 ? "a" : "n"),
      txt: { f: "Riesgo emergente contenido.", n: "Riesgo emergente en zona media.", a: "Riesgo emergente elevado." }, src: "ICE BofA vía FRED; Longstaff et al. (2011)" },
    { id: "clp", g: "Dólar y emergentes", n: "Dólar en Chile (USD/CLP)", s: Y["CLP=X"], k: "pct", d: 0, u: "", rule: (_v, s, t) => { const c = c3(s, t, "pct"); return c > 4 ? "a" : c < -4 ? "f" : "n"; },
      txt: { f: "El peso se aprecia.", n: "Peso estable en los últimos 3 meses.", a: "El peso se deprecia más de 4% en 3 meses." }, src: "Chen, Rogoff y Rossi (2010)" },
    { id: "hg", g: "Materias primas", n: "Cobre (USD/lb)", s: Y["HG=F"], k: "pct", d: 2, u: "", rule: (_v, s, t) => { const c = c3(s, t, "pct"); return c > 5 ? "f" : c < -5 ? "a" : "n"; },
      txt: { f: "Sube: demanda industrial firme; favorece a Chile.", n: "Estable: sin señal de la demanda china.", a: "Cae: demanda industrial débil; resta a Chile." }, src: "Hamilton (2015); Chen, Rogoff y Rossi (2010)" },
    { id: "bz", g: "Materias primas", n: "Petróleo Brent (USD/barril)", s: Y["BZ=F"], k: "pct", d: 1, u: "", rule: (_v, s, t) => { const c = c3(s, t, "pct"); return Math.abs(c) > 25 ? "a" : "n"; },
      txt: { f: "", n: "Sin shock de precio en 3 meses.", a: "Movimiento de más de 25% en 3 meses: los shocks de petróleo anteceden recesiones." }, src: "Hamilton (1983, 2009)" },
    { id: "gc", g: "Materias primas", n: "Oro (USD/oz)", s: Y["GC=F"], k: "pct", d: 0, u: "", rule: (_v, s, t) => (c3(s, t, "pct") > 10 ? "a" : "n"),
      txt: { f: "", n: "Sin huida masiva a refugio.", a: "Sube más de 10% en 3 meses: demanda de refugio." }, src: "Baur y Lucey (2010)" },
    { id: "cape", g: "Valoración y tendencia", n: "CAPE de Shiller, S&P 500", s: CA, k: "abs1", d: 1, u: "", rule: (v) => (v > 30 ? "a" : v < 20 ? "f" : "n"),
      txt: { f: "Valoración barata: históricamente, mejores retornos a 10 años.", n: "Valoración en zona media.", a: "Valoración muy exigente: anticipa retornos bajos a 10 años, no a 1 año." }, src: "Campbell y Shiller (1988); Shiller (2000)" },
    { id: "ecy", g: "Valoración y tendencia", n: "Prima de riesgo accionario (CAPE en exceso)", s: ecy, k: "pp", d: 1, u: "%", rule: (v) => (v < 1.5 ? "a" : v > 3.5 ? "f" : "n"),
      txt: { f: "Buena compensación por tomar riesgo frente a bonos.", n: "Compensación por riesgo en zona media.", a: "Poca compensación por tomar riesgo frente a bonos indexados." }, src: "Shiller, Black y Jivraj (2020)" },
    { id: "br", g: "Valoración y tendencia", n: "Amplitud: bolsas sobre su media de 200 días", s: brDedup, k: "pp", d: 0, u: "%", rule: (v) => (v > 60 ? "f" : v < 40 ? "a" : "n"),
      txt: { f: "Tendencia alcista con base amplia entre las 21 bolsas.", n: "Tendencia mixta entre bolsas.", a: "Mayoría de bolsas bajo su tendencia de largo plazo." }, src: "Moskowitz, Ooi y Pedersen (2012); Faber (2007)" },
  ];
  const sigAt = (x: typeof IND[0], t: number) => { const v = at(x.s, t); return v == null ? null : x.rule(v, x.s, t); };
  const SV = { f: 100, n: 50, a: 0 } as Record<string, number>;
  const scoreAt = (t: number) => { const v = IND.map((x) => sigAt(x, t)).filter(Boolean).map((k) => SV[k!]); return Math.round(mean(v)); };

  const inds = IND.filter((x) => x.s.length).map((x) => {
    const L = last(x.s); const win = x.s.filter((p) => p.t > T - 3650); const pct = Math.round((win.filter((p) => p.v <= L.v).length / win.length) * 100);
    const yrs = Math.max(1, Math.round((T - win[0].t) / 365));
    const sgn = x.rule(L.v, x.s, L.t);
    // z del cambio en cada horizonte vs su distribución histórica
    const d = HZ.map((h) => {
      const c = chg(x.s, L.t, h, x.k); if (!c) return null;
      const hist: number[] = []; const step = Math.max(1, Math.floor(x.s.length / 250));
      for (let i = x.s.length - 1; i > 0; i -= step) { const cc = chg(x.s, x.s[i].t, h, x.k); if (cc) hist.push(cc.x); }
      const z = hist.length > 20 ? c.x / (sd(hist) || 1) : 0;
      return { s: c.s, x: c.x, z: Math.round(z * 10) / 10 };
    });
    const v = x.id === "clp" ? "$" + nf(L.v, 0) : nf(L.v, x.d) + x.u;
    return { id: x.id, g: x.g, n: x.n, v, raw: L.v, asof: iso(L.t), pct, yrs, sg: sgn, txt: x.txt[sgn], src: x.src, d };
  });
  const I = Object.fromEntries(inds.map((i) => [i.id, i]));

  // Bolsas y regiones por horizonte
  const ex = EXCH.map(([s, n, f, r]) => ({ s, n, f, r, d: HZ.map((h) => { const x = Y[s] || []; const L = x.length ? last(x).t : 0; return L ? chg(x, L, h, "pct")?.x ?? null : null; }) }));
  const glob = HZ.map((h) => { const x = Y["ACWI"]; return chg(x, last(x).t, h, "pct"); });
  const read = HZ.map((_h, k) => {
    const sc = scoreAt(T), sc0 = k ? scoreAt(T - HZ[k]) : scoreAt(T - 1);
    const ups = ex.filter((e) => (e.d[k] ?? 0) > 0).length, nn = ex.filter((e) => e.d[k] != null).length;
    const regs = Object.keys(REG).map((r) => { const v = ex.filter((e) => e.r === r && e.d[k] != null).map((e) => e.d[k]!); return v.length ? { r: REG[r], v: mean(v) } : null; }).filter(Boolean) as { r: string; v: number }[];
    regs.sort((a, b) => b.v - a.v);
    const g = glob[k];
    const mv = inds.filter((i) => i.d[k]).sort((a, b) => Math.abs(b.d[k]!.z) - Math.abs(a.d[k]!.z))[0];
    const cv = I.curve, hy = I.hy, rc = I.rec, hg = I.hg, cl = I.clp, ch = ex.find((e) => e.s === "CHL");
    const D: RD = { k, g: g ? g.s : null, ups, nn, regs: regs.map((x) => [x.r, sg(x.v, 1) + "%"]),
      mv: mv ? { id: mv.id, n: mv.n, s: mv.d[k]!.s, z: Math.abs(mv.d[k]!.z) } : null,
      cyc: cv && hy && rc ? { cv: cv.v, inv: cv.raw < 0, hy: hy.v, hs: hy.sg, rc: rc.v } : null,
      chl: hg && cl && ch ? { hg: hg.d[k]?.s ?? null, cl: cl.d[k]?.s ?? null, clv: cl.v, ch: ch.d[k] != null ? sg(ch.d[k]!, 1) + "%" : null } : null };
    const L = lines("es", D);
    return { score: sc, prev: sc0, lines: L, D };
  });

  // Puntos de inflexión: días en que el MSCI Mundo se movió más de 2,5 desviaciones según su volatilidad del momento
  const aw = Y["ACWI"]; const ar: number[] = []; for (let i = 1; i < aw.length; i++) ar.push(Math.log(aw[i].v / aw[i - 1].v));
  const gd = garch(ar);
  const evs: { t: string; r: number; z: number; co: string[]; k: number }[] = [];
  for (let i = 0; i < ar.length; i++) {
    const z = ar[i] / Math.sqrt(gd.hs[i]); const t = aw[i + 1].t; if (Math.abs(z) < 2.5 || t < T - 366) continue;
    const co: string[] = [];
    // solo lo que se movió fuerte ese mismo día
    const add = (lbl: string, s: Ser, kind: Kind, min: number) => { const c = chg(s, t, 1, kind); if (c && s.find((p) => p.t === t) && Math.abs(c.x) >= min) co.push(`${lbl} ${c.s}`); };
    add("VIX", Y["^VIX"], "pt", 2); add("Treasury 10a", Y["^TNX"], "pb", 6); add("Dólar", Y["DX-Y.NYB"], "pct", 0.6); add("Petróleo", Y["BZ=F"], "pct", 2.5); add("Cobre", Y["HG=F"], "pct", 2); add("Oro", Y["GC=F"], "pct", 1.5);
    const rg = ex.map((e) => ({ n: e.f + " " + e.n, c: chg(Y[e.s] || [], t, 1, "pct") })).filter((x) => x.c).sort((a, b) => (z < 0 ? a.c!.x - b.c!.x : b.c!.x - a.c!.x)).slice(0, 3).map((x) => `${x.n} ${x.c!.s}`);
    const k = T - t <= 1 ? 0 : T - t <= 7 ? 1 : T - t <= 30 ? 2 : T - t <= 91 ? 3 : 4;
    evs.push({ t: iso(t), r: Math.round((Math.exp(ar[i]) - 1) * 1000) / 10, z: Math.round(z * 10) / 10, co: [...co, ...rg], k });
  }
  evs.sort((a, b) => (a.t < b.t ? 1 : -1));

  // Probabilidad de caída según opciones: Black-Scholes con el VIX como volatilidad; P(S_T < K) = N(−d₂), d₂ = d₁ − σ√T
  const spx0 = last(Y["^GSPC"]).v, rf = (last(Y["^IRX"] || [{ t: 0, v: 4 }]).v || 4) / 100;
  const pDown = (sig: number, days: number, drop: number) => { const T_ = days / 365, K = spx0 * (1 - drop), d1 = (Math.log(spx0 / K) + (rf + sig * sig / 2) * T_) / (sig * Math.sqrt(T_)); return Math.round(Phi(-(d1 - sig * Math.sqrt(T_))) * 1000) / 10; };
  const vixN = vixS.length ? last(vixS).v : null, v3N = v3S.length ? last(v3S).v : null;
  const opt = vixN ? { vix: vixN, vix3m: v3N, p5: pDown(vixN / 100, 30, 0.05), p10: pDown(vixN / 100, 30, 0.10), p10q: v3N ? pDown(v3N / 100, 91, 0.10) : null, p20q: v3N ? pDown(v3N / 100, 91, 0.20) : null } : null;

  // Cono: GARCH(1,1) semanal con simulación histórica filtrada (Barone-Adesi et al., 1999)
  const capeNow = CA.length ? last(CA).v : null;
  const cones = CONE.map(([s, n]) => {
    const w = weekly((Y[s] || []).filter((p) => p.t > T - 3650 - 14)); if (w.length < 200) return null;
    const r: number[] = []; for (let i = 1; i < w.length; i++) r.push(Math.log(w[i].v / w[i - 1].v));
    const g = garch(r); const hist = mean(r) * 52, prior = Math.log(1.07);
    let mu = 0.5 * hist + 0.5 * prior; let how = "lr";
    if (s === "^GSPC" && capeNow) { mu = 0.5 * hist + 0.5 * Math.log(1 + 1 / capeNow + 0.025); how = "cape"; }
    const y1 = w.length > 53 ? Math.log(last(w).v / w[w.length - 53].v) : 0; mu += y1 > 0 ? 0.01 : -0.01;
    mu = Math.max(-0.05, Math.min(0.15, mu)); const muw = mu / 52;
    // Precisión histórica y calibración: cada 4 semanas desde el segundo año, banda a 1 año con la varianza GARCH
    // pronosticada en ese momento; el ancho del cono se escala para que el 80% contenga el 80% de los resultados reales
    const lvar = g.w / (1 - g.a - g.b); const errs: number[] = [];
    for (let i = 104; i + 52 < r.length; i += 4) {
      const h1 = g.w + g.a * r[i] ** 2 + g.b * g.hs[i]; let hs = 0; for (let k = 1; k <= 52; k++) hs += lvar + (g.a + g.b) ** (k - 1) * (h1 - lvar);
      errs.push((Math.log(w[i + 53].v / w[i + 1].v) - muw * 52) / Math.sqrt(hs));
    }
    const raw80 = errs.length ? Math.round((errs.filter((e) => Math.abs(e) <= 1.2816).length / errs.length) * 100) : null;
    const kS = errs.length >= 30 ? Math.max(0.6, Math.min(1.4, quant(errs.map(Math.abs), 0.8) / 1.2816)) : 1;
    const cal95 = errs.length ? Math.round((errs.filter((e) => Math.abs(e) <= 1.96 * kS).length / errs.length) * 100) : null;
    // S&P 500: los primeros 13 semanas mezclan 50/50 la varianza GARCH con la implícita en opciones (VIX a 3 meses); se diluye hasta la semana 26
    let impl: { garch: number; opt: number } | null = null, mImp = 1;
    if (s === "^GSPC" && v3N) { let hs = 0, h = g.hNext; for (let k = 0; k < 13; k++) { hs += h; h = g.w + (g.a + g.b) * h; }
      const gA = Math.sqrt((hs / 13) * 52), oA = v3N / 100; mImp = Math.sqrt(0.5 + 0.5 * (oA * oA) / (gA * gA)); impl = { garch: Math.round(gA * 1000) / 10, opt: Math.round(oA * 1000) / 10 }; }
    const S0 = last(w).v, N = 3000, W = 104, rnd = mulberry(hash(s + iso(T)));
    const lv: number[][] = Array.from({ length: 8 }, () => []); let below = 0;
    for (let p = 0; p < N; p++) {
      let h = g.hNext, x = 0, mn = 0;
      for (let k = 1; k <= W; k++) { const z = g.z[Math.floor(rnd() * g.z.length)]; const e = Math.sqrt(h) * z; const mi = k <= 13 ? mImp : k <= 26 ? 1 + (mImp - 1) * (26 - k) / 13 : 1; x += muw + kS * mi * e; h = g.w + g.a * e * e + g.b * h; if (k <= 52) mn = Math.min(mn, x); if (k % 13 === 0) lv[k / 13 - 1].push(x); }
      if (mn < Math.log(0.8)) below++;
    }
    const P = [0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95];
    lv.forEach((a) => a.sort((x, y) => x - y));
    const fc = lv.map((a, q) => { const td = T + Math.round((q + 1) * 91.3); const d = new Date(td * DAYMS); return { q: q + 1, target: iso(td), lbl: `${Math.floor(d.getUTCMonth() / 3) + 1}T${String(d.getUTCFullYear()).slice(2)}`, p: P.map((pp) => Math.round(S0 * Math.exp(quant(a, pp, true)) * 100) / 100) }; });
    const up = (q: number) => Math.round((lv[q - 1].filter((x) => x > 0).length / N) * 100);
    const hw = w.filter((p) => p.t > T - 7 * 78).map((p) => ({ t: iso(p.t), v: Math.round(p.v * 100) / 100 }));
    return { impl, s, n, S0, asof: iso(last(w).t), hist: hw, fc, pUp4: up(4), pUp8: up(8), pDD: Math.round((below / N) * 100), med1: Math.round((Math.exp(quant(lv[3], 0.5)) - 1) * 1000) / 10, mu: Math.round(mu * 1000) / 10, volA: Math.round(Math.sqrt(lvar * 52) * 1000) / 10, how, bt: { n: errs.length, raw80, k: Math.round(kS * 100) / 100, c95: cal95, from: iso(w[105]?.t || T) }, garch: { a: Math.round(g.a * 100) / 100, b: Math.round(g.b * 100) / 100 } };
  }).filter(Boolean) as any[];

  // Tipo de cambio: cada moneda en dólares y en pesos chilenos; el cambio positivo significa que la moneda se aprecia
  const fxStat = (sr: Ser) => {
    if (sr.length < 30) return null; const L = last(sr); const win = sr.filter((p) => p.t > T - 3650);
    const pct = Math.round((win.filter((p) => p.v <= L.v).length / win.length) * 100); const step = Math.max(1, Math.floor(sr.length / 250));
    const d = HZ.map((h) => { const c = chg(sr, L.t, h, "pct"); if (!c) return null; const hs: number[] = [];
      for (let i = sr.length - 1; i > 0; i -= step) { const cc = chg(sr, sr[i].t, h, "pct"); if (cc) hs.push(cc.x); }
      return { s: c.s, x: Math.round(c.x * 100) / 100, z: Math.round((hs.length > 20 ? c.x / (sd(hs) || 1) : 0) * 10) / 10 }; });
    return { v: L.v, asof: iso(L.t), pct, yrs: Math.max(1, Math.round((T - win[0].t) / 365)), d };
  };
  const clpS = Y["CLP=X"] || [];
  const FXS: Record<string, [number, number][]> = { CLP: clpS.filter((p) => p.t > T - 400).map((p) => [p.t, +p.v.toPrecision(6)]) };
  const fx = FX.map(([c, n, f, y, inv]) => {
    const u = (Y[y] || []).map((p) => ({ t: p.t, v: inv ? 1 / p.v : p.v })); // unidades por dólar
    if (!u.length) return null;
    FXS[c] = u.filter((p) => p.t > T - 400).map((p) => [p.t, +p.v.toPrecision(6)]);
    const usd = u.map((p) => ({ t: p.t, v: 1 / p.v }));
    const clp = u.map((p) => { const k = at(clpS, p.t); return k ? { t: p.t, v: k / p.v } : null; }).filter(Boolean) as Ser;
    return { c, n, f, usd: fxStat(usd), clp: fxStat(clp) };
  }).filter((x) => x && x.usd) as any[];
  // el dólar y el peso chileno, cada uno frente al otro
  fx.unshift({ c: "USD", n: "Dólar estadounidense", f: "🇺🇸", usd: null, clp: fxStat(clpS) }, { c: "CLP", n: "Peso chileno", f: "🇨🇱", usd: fxStat(clpS.map((p) => ({ t: p.t, v: 1 / p.v }))), clp: null });

  // Mirada por país: cada índice con su tendencia, distancia al máximo, volatilidad y días fuera de lo normal
  const idxStat = (sym: string) => {
    const x = Y[sym] || []; const st = fxStat(x); if (!st) return null; const L = last(x);
    const m = at(sma[sym] || [], L.t); const hi = Math.max(...x.filter((p) => p.t > L.t - 365).map((p) => p.v));
    const r: number[] = []; for (let i = 1; i < x.length; i++) r.push(Math.log(x[i].v / x[i - 1].v));
    // volatilidad de 21 sesiones anualizada y su percentil (muestreo semanal en 10 años)
    const vAt = (i: number) => { const w = r.slice(Math.max(0, i - 20), i + 1); return sd(w) * Math.sqrt(252) * 100; };
    const vNow = vAt(r.length - 1); const vh: number[] = []; for (let i = 21; i < r.length; i += 5) vh.push(vAt(i));
    // días fuera de lo normal: retorno sobre la volatilidad EWMA (λ = 0,94; RiskMetrics)
    let v2 = mean(r.slice(0, 60).map((y) => y * y)); const ev: { t: string; r: number; z: number; k: number }[] = [];
    for (let i = 0; i < r.length; i++) { const z = r[i] / Math.sqrt(v2); const t = x[i + 1].t;
      if (Math.abs(z) >= 2.5 && t > T - 366) ev.push({ t: iso(t), r: Math.round((Math.exp(r[i]) - 1) * 1000) / 10, z: Math.round(z * 10) / 10, k: T - t <= 1 ? 0 : T - t <= 7 ? 1 : T - t <= 30 ? 2 : T - t <= 91 ? 3 : 4 });
      v2 = 0.94 * v2 + 0.06 * r[i] * r[i]; }
    const y0 = at(x, Math.floor(Date.UTC(new Date(T * DAYMS).getUTCFullYear(), 0, 1) / DAYMS) - 1);
    return { s: sym, n: (EXCH.find((e) => e[0] === sym) || [sym, sym])[1], ...st,
      ma: m ? Math.round((L.v / m - 1) * 1000) / 10 : null, dd: Math.round((L.v / hi - 1) * 1000) / 10,
      vol: Math.round(vNow * 10) / 10, volP: vh.length ? Math.round((vh.filter((v) => v <= vNow).length / vh.length) * 100) : null,
      ytd: y0 ? Math.round((L.v / y0 - 1) * 1000) / 10 : null, evs: ev.reverse().slice(0, 8),
      ser: x.filter((p) => p.t > T - 400).map((p) => [p.t, +p.v.toPrecision(6)]) };
  };
  // Compañías: precio, tendencia, volatilidad, capitalización aproximada en dólares y cuánto valor sumaron o restaron por horizonte
  const uAt = (cur: string, t: number) => { if (cur === "USD") return 1; const a = FXS[cur]; if (!a?.length) return null; let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m][0] <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r < 0 ? a[0][1] : a[r][1]; };
  const cos = COS.map(([sym, n, f, sec, cur, sh, ipo], j) => {
    const x = gotCo[j]; if (!x.length || (!ipo && x.length < 60)) return null; Y[sym] = x;
    const o: Ser = []; let acc = 0; for (let i = 0; i < x.length; i++) { acc += x[i].v; if (i >= 200) acc -= x[i - 200].v; if (i >= 199) o.push({ t: x[i].t, v: acc / 200 }); } sma[sym] = o;
    // recién salida a bolsa: sin historia suficiente para tendencia, volatilidad ni percentiles
    const st = x.length >= 30 ? idxStat(sym) : { s: sym, v: last(x).v, asof: iso(last(x).t), pct: null, yrs: 0, ma: null, dd: null, vol: null, volP: null, ytd: null, evs: [],
      d: HZ.map((h) => { const c = chg(x, last(x).t, h, "pct"); return c && x.length > 1 && (h === 1 || x[0].t <= last(x).t - h) ? { s: c.s, x: Math.round(c.x * 100) / 100, z: 0 } : null; }),
      ser: x.map((p) => [p.t, +p.v.toPrecision(6)]) };
    if (!st) return null; const L = last(x); const u = uAt(cur, L.t); if (!u) return null;
    const cap = (L.v * sh) / u; // miles de millones de dólares
    const con = HZ.map((h) => { let i = x.length - 1; const b = h === 1 ? x[i - 1] : null; const t0 = b ? b.t : L.t - h; const p0 = b ? b.v : at(x, t0); const u0 = uAt(cur, t0); return p0 && u0 ? Math.round((cap - (p0 * sh) / u0) * 10) / 10 : null; });
    const ip = ipo ? { t: ipo[0], p: ipo[1], x: Math.round((L.v / ipo[1] - 1) * 1000) / 10, s: sg((L.v / ipo[1] - 1) * 100, 1) + "%" } : null;
    return { ...st, n, f, sec, cur, cap: Math.round(cap * 10) / 10, con: con.map((c, i) => (st.d[i] ? c : null)), ipo: ip };
  }).filter(Boolean);
  const countries = CTRY.map(([cc, f, cur, syms]) => ({ cc, f, cur, idx: syms.map(idxStat).filter(Boolean) })).filter((c) => c.idx.length);

  // Qué mueve a cada país y compañía: regresión de retornos semanales (2 años) sobre 7 indicadores.
  // Unidades: Treasury 10a por 10 pb, VIX por 1 punto, dólar global y moneda local por 1%, petróleo, cobre y oro por 5%.
  const FXY: Record<string, [string, boolean]> = Object.fromEntries(FX.map((f) => [f[0], [f[3], f[4]]]));
  const wk = (sr: Ser) => weekly(sr.filter((p) => p.t > T - 760));
  const FAC: [string, Ser, (a: number, b: number) => number][] = [
    ["tnx", wk(Y["^TNX"] || []), (a, b) => (a - b) * 10], ["dxy", wk(Y["DX-Y.NYB"] || []), (a, b) => (a / b - 1) * 100],
    ["vix", wk(Y["^VIX"] || []), (a, b) => a - b], ["bz", wk(Y["BZ=F"] || []), (a, b) => (a / b - 1) * 20],
    ["hg", wk(Y["HG=F"] || []), (a, b) => (a / b - 1) * 20], ["gc", wk(Y["GC=F"] || []), (a, b) => (a / b - 1) * 20],
  ];
  const ols = (X: number[][], y: number[]) => { // mínimos cuadrados con constante (eliminación de Gauss)
    const k = X[0].length + 1, A = Array.from({ length: k }, () => new Array(k + 1).fill(0));
    X.forEach((r, i) => { const z = [1, ...r]; for (let a = 0; a < k; a++) { for (let b = 0; b < k; b++) A[a][b] += z[a] * z[b]; A[a][k] += z[a] * y[i]; } });
    for (let c = 0; c < k; c++) { let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; if (Math.abs(A[c][c]) < 1e-12) return null;
      for (let r = 0; r < k; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let j = c; j <= k; j++) A[r][j] -= f * A[c][j]; } }
    const bt = A.map((r, i) => r[k] / r[i]); const res = y.map((v, i) => v - [1, ...X[i]].reduce((s, z, j) => s + z * bt[j], 0));
    const s2 = res.reduce((s, e) => s + e * e, 0) / Math.max(1, y.length - k); const sst = y.reduce((s, v) => s + (v - mean(y)) ** 2, 0);
    // errores estándar con la inversa de X'X
    const M = Array.from({ length: k }, () => new Array(2 * k).fill(0)); X.forEach((r) => { const z = [1, ...r]; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) M[a][b] += z[a] * z[b]; });
    for (let i = 0; i < k; i++) M[i][k + i] = 1;
    for (let c = 0; c < k; c++) { let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; const d = M[c][c]; for (let j = 0; j < 2 * k; j++) M[c][j] /= d; for (let r = 0; r < k; r++) if (r !== c) { const f = M[r][c]; for (let j = 0; j < 2 * k; j++) M[r][j] -= f * M[c][j]; } }
    return { b: bt, se: bt.map((_, i) => Math.sqrt(Math.max(0, s2 * M[i][k + i]))), r2: sst ? 1 - res.reduce((s, e) => s + e * e, 0) / sst : 0 };
  };
  const drivers = (sr: Ser, cur: string) => {
    const w = wk(sr); if (w.length < 40) return null;
    const fs: [string, Ser, (a: number, b: number) => number][] = [...FAC];
    if (cur !== "USD" && FXY[cur]) { const [ys, inv] = FXY[cur]; fs.push(["ccy", wk((Y[ys] || []).map((p) => ({ t: p.t, v: inv ? p.v : 1 / p.v }))), (a, b) => (a / b - 1) * 100]); }
    if (cur === "CLP") fs.push(["ccy", wk(clpS.map((p) => ({ t: p.t, v: 1 / p.v }))), (a, b) => (a / b - 1) * 100]);
    const X: number[][] = [], yv: number[] = [];
    for (let i = 1; i < w.length; i++) { const t0 = w[i - 1].t, t1 = w[i].t; const row: number[] = [];
      for (const [, f, d] of fs) { const a = at(f, t1), b = at(f, t0); if (a == null || b == null || !b) { row.length = 0; break; } row.push(d(a, b)); }
      if (row.length === fs.length) { X.push(row); yv.push((w[i].v / w[i - 1].v - 1) * 100); } }
    if (X.length < 40) return null; const o = ols(X, yv); if (!o) return null;
    const sdx = fs.map((_, j) => sd(X.map((r) => r[j])));
    const rk = fs.map(([id], j) => ({ id, b: Math.round(o.b[j + 1] * 100) / 100, t: o.se[j + 1] ? o.b[j + 1] / o.se[j + 1] : 0, w: Math.abs(o.b[j + 1] * sdx[j]) }))
      .sort((a, b) => (Math.abs(b.t) >= 2 ? 1 : 0) - (Math.abs(a.t) >= 2 ? 1 : 0) || b.w - a.w).slice(0, 2).map(({ id, b, t }) => ({ id, b, t: Math.round(t * 10) / 10 }));
    return { r2: Math.round(o.r2 * 100), n: X.length, d: rk };
  };
  countries.forEach((c: any) => { const i0 = c.idx[0]; if (i0) i0.drv = drivers(Y[i0.s] || [], c.cur); });
  cos.forEach((c: any) => { c.drv = c.ipo ? null : drivers(Y[c.s] || [], c.cur); });

  // Seguimiento: guarda el pronóstico de hoy y evalúa los que ya vencieron
  const rows = cones.flatMap((c) => c.fc.map((f: any) => ({ made_on: iso(T), symbol: c.s, q: f.q, target_date: f.target, level0: c.S0, p05: f.p[0], p10: f.p[1], p25: f.p[2], p50: f.p[3], p75: f.p[4], p90: f.p[5], p95: f.p[6] })));
  await db.from("dial_mkt_forecasts").upsert(rows, { onConflict: "made_on,symbol,q", ignoreDuplicates: true });
  const { data: due } = await db.from("dial_mkt_forecasts").select("made_on,symbol,q,target_date").is("realized", null).lte("target_date", iso(T - 1)).limit(500);
  for (const d of due || []) { const src = Y[d.symbol]; const v = src ? at(src, Math.floor(Date.parse(d.target_date) / DAYMS)) : null; if (v != null) await db.from("dial_mkt_forecasts").update({ realized: v, evaluated_at: new Date().toISOString() }).match({ made_on: d.made_on, symbol: d.symbol, q: d.q }); }
  const { data: ev } = await db.from("dial_mkt_forecasts").select("symbol,p10,p90,realized,made_on").not("realized", "is", null).limit(5000);
  const { data: first } = await db.from("dial_mkt_forecasts").select("made_on").order("made_on").limit(1);
  const track = { first: first?.[0]?.made_on || iso(T), n: ev?.length || 0, c80: ev?.length ? Math.round((ev.filter((e: any) => e.realized >= e.p10 && e.realized <= e.p90).length / ev.length) * 100) : null };

  return { at: new Date().toISOString(), read, inds, fx, fxs: FXS, countries, cos, clx: CLX, evs, cones, track, opt,
    sources: ["Yahoo Finance (índices, tasas, monedas, materias primas)", "FRED, Fed de St. Louis (spreads, NFCI, curva, tasa real)", "multpl.com (CAPE de Shiller)"] };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const force = new URL(req.url).searchParams.get("fresh") === "1";
  const { data: st } = await db.from("dial_mkt_state").select("payload,updated_at").eq("key", "payload").maybeSingle();
  const lang = (new URL(req.url).searchParams.get("lang") || "es").slice(0, 2);
  if (st?.payload && !force && Date.now() - Date.parse(st.updated_at) < TTL) return json(localize(st.payload, lang));
  try {
    const p = await compute();
    await db.from("dial_mkt_state").upsert({ key: "payload", payload: p, updated_at: new Date().toISOString() });
    return json(localize(p, lang));
  } catch (e) {
    if (st?.payload) return json(localize({ ...st.payload, stale: true }, lang), 200, 60);
    return json({ error: "No se pudieron calcular los mercados: " + String(e).slice(0, 200) }, 502, 15);
  }
});

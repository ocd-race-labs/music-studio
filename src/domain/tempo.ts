// Tempo of a recording, for warp: the same idea as the DJ booth's analysis (onsets, then the beat length that lines
// them up best), in plain code so it runs anywhere and can be tested. Returns the BPM (folded into 78–180, where
// most music is counted) and where the first beat falls, or null when no steady beat is found.

export interface Tempo { bpm: number; firstBeatMs: number }

export function detectTempo(samples: Float32Array, sampleRate: number): Tempo | null {
  const hop = Math.max(64, Math.floor(sampleRate / 150));
  const n = Math.floor(samples.length / hop);
  const fps = sampleRate / hop;
  if (n < fps * 2) return null; // under two seconds: too short to count
  // Energy of the lows (a one-pole low-pass near 160 Hz) and of the whole sound, per hop.
  const k = 1 - Math.exp((-2 * Math.PI * 160) / sampleRate);
  let lp = 0;
  const env = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let lo = 0, all = 0;
    for (let j = i * hop; j < (i + 1) * hop; j++) {
      const x = samples[j];
      lp += k * (x - lp);
      lo += lp * lp;
      all += x * x;
    }
    env[i] = Math.sqrt(lo / hop) * 2 + Math.sqrt(all / hop);
  }
  const on = new Float32Array(n);
  for (let i = 1; i < n; i++) on[i] = Math.max(0, env[i] - env[i - 1]);
  const a0 = Math.floor(n * 0.02);
  const a1 = Math.min(n, a0 + Math.floor(fps * 120));
  let bestL = 0, bestS = -1;
  for (let L = Math.round((fps * 60) / 190); L <= Math.round((fps * 60) / 65); L++) {
    let sc = 0;
    for (let i = a0; i < a1 - L; i++) sc += on[i] * on[i + L];
    if (sc > bestS) { bestS = sc; bestL = L; }
  }
  if (!bestL || bestS <= 0) return null;
  // Fold the onsets over one beat: the right tempo stacks them in one place.
  const fold = (bpm: number) => {
    const P = (60 * fps) / bpm, B = 48, h = new Float32Array(B);
    for (let i = a0; i < a1; i++) { const ph = i / P; h[Math.floor((ph - Math.floor(ph)) * B)] += on[i]; }
    let kk = 0, v = -1;
    for (let j = 0; j < B; j++) { const w = h[j] + h[(j + 1) % B]; if (w > v) { v = w; kk = j; } }
    return { v, at: (((kk + 0.5) / B) * P) / fps };
  };
  const c = (60 * fps) / bestL;
  let best = c, bv = -1;
  for (let b = c - 2; b <= c + 2; b += 0.01) { const r = fold(b); if (r.v > bv) { bv = r.v; best = b; } }
  let bpm = best;
  while (bpm < 78) bpm *= 2;
  while (bpm > 180) bpm /= 2;
  // A whole number that lines the beats up almost as well wins: most music is played to a click at whole BPM.
  const whole = Math.round(bpm);
  if (Math.abs(bpm - whole) < 0.5 && fold(whole).v >= fold(bpm).v * 0.95) bpm = whole;
  bpm = Math.abs(bpm - Math.round(bpm)) < 0.07 ? Math.round(bpm) : Math.round(bpm * 100) / 100;
  // Steadiness: the folded peak must stand out, or it was not a beat.
  const r = fold(bpm);
  let total = 0;
  for (let i = a0; i < a1; i++) total += on[i];
  if (total <= 0 || r.v / total < 0.12) return null;
  return { bpm, firstBeatMs: Math.max(0, Math.round(r.at * 1000)) };
}

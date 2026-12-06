// Automation: how a track's volume, filter, room and echo sends or pan change along the song, drawn as points.
// Between two points the value moves in a straight line; before the first and after the last it holds. A parameter
// with no points does not move: the desk's own setting stays as it is.

import type { AutoParam, AutoPoint, Song, Track } from './types';
import { now } from './factory';

export interface AutoDef { id: AutoParam; min: number; max: number; neutral: number }

/** Volume is a multiplier on the fader (1 = as the fader says); filter runs from low-pass (-1) to high-pass (1). */
export const AUTO_PARAMS: AutoDef[] = [
  { id: 'volume', min: 0, max: 1.4, neutral: 1 },
  { id: 'filter', min: -1, max: 1, neutral: 0 },
  { id: 'room', min: 0, max: 1, neutral: 0 },
  { id: 'echo', min: 0, max: 1, neutral: 0 },
  { id: 'pan', min: -1, max: 1, neutral: 0 },
];
export const autoDef = (id: AutoParam): AutoDef => AUTO_PARAMS.find((d) => d.id === id)!;

/** The value at a tick, or null when the parameter has no points. */
export function valueAt(points: AutoPoint[] | undefined, tick: number): number | null {
  if (!points || points.length === 0) return null;
  if (tick <= points[0].tick) return points[0].v;
  const last = points[points.length - 1];
  if (tick >= last.tick) return last.v;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (tick <= b.tick) return b.tick === a.tick ? b.v : a.v + ((b.v - a.v) * (tick - a.tick)) / (b.tick - a.tick);
  }
  return last.v;
}

/** Points in order, inside the range, one per tick (the later wins). */
export function tidyPoints(param: AutoParam, points: AutoPoint[]): AutoPoint[] {
  const d = autoDef(param);
  const byTick = new Map<number, number>();
  for (const p of points) byTick.set(Math.max(0, Math.round(p.tick)), Math.min(d.max, Math.max(d.min, p.v)));
  return [...byTick.entries()].sort((a, b) => a[0] - b[0]).map(([tick, v]) => ({ tick, v: Math.round(v * 1000) / 1000 }));
}

/** Replace one parameter's curve; an empty list removes it. */
export function setAutomation(song: Song, trackId: string, param: AutoParam, points: AutoPoint[], by: string | null): Song {
  const at = now();
  return {
    ...song,
    updated_at: at,
    updated_by: by ?? song.updated_by,
    tracks: song.tracks.map((t): Track => {
      if (t.id !== trackId) return t;
      const next = { ...(t.automation ?? {}) };
      const clean = tidyPoints(param, points);
      if (clean.length) next[param] = clean; else delete next[param];
      return { ...t, automation: Object.keys(next).length ? next : undefined, updated_at: at };
    }),
  };
}

/** The low-pass or high-pass cutoff for a filter value (-1 to 1), in Hz; null when the filter is open. */
export function filterCutoff(v: number): { type: 'lowpass' | 'highpass'; hz: number } | null {
  if (Math.abs(v) < 0.02) return null;
  return v < 0 ? { type: 'lowpass', hz: 20000 * Math.pow(0.0035, -v) } : { type: 'highpass', hz: 20 * Math.pow(300, v) };
}

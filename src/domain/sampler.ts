// The sampler: one of your own recordings cut into slices ("chops"). Each slice is a pad you can tap and a row of
// the track's beat grid, so a sampler track is written like a drum track. Slices are only marks over the recording
// (start and end in ms); the recording itself stays in the store, untouched.

import type { PatternContent, Slice, Song, Track } from './types';
import { BAR_TICKS } from './types';
import { CHOPS_KEY } from '../packs/core';
import { clip, newId, now, songBars, songSteps } from './factory';

export const SAMPLER_COLOR = '#FBBF24';
export const MAX_SLICES = 16;
export const MIN_SLICE_MS = 30;

export const isSampler = (t: Track | undefined): boolean => t?.instrument?.key === CHOPS_KEY;
export const sliceKey = (id: string): string => `slice.${id}`;
export const sliceOfKey = (key: string): string | null => (key.startsWith('slice.') ? key.slice(6) : null);

const done = (song: Song, tracks: Track[], by: string | null): Song => ({ ...song, tracks, updated_at: now(), updated_by: by ?? song.updated_by });

/** A new, empty sampler track at the end of the song. */
export function addSamplerTrack(song: Song, name: string, by: string | null): { song: Song; trackId: string } {
  const at = now();
  const c = clip('pattern', songBars(song) * BAR_TICKS, { steps: songSteps(song), rows: [] } satisfies PatternContent);
  const t: Track = {
    id: newId(), position: song.tracks.length + 1, name, kind: 'drums', instrument: { key: CHOPS_KEY, version: '1.0.0' }, role: 'perc',
    color: SAMPLER_COLOR, muted: false, solo: false, gain: 0.9, pan: 0, fx_chain: { routing: 'series', slots: [] }, fx_schema_version: 1,
    origin: 'person', clips: [c], sampler: { recording_id: null, duration_ms: 0, slices: [] }, created_at: at, updated_at: at,
  };
  return { song: done(song, [...song.tracks, t], by), trackId: t.id };
}

/** Slices in order, inside the recording, at least MIN_SLICE_MS long, at most MAX_SLICES. */
export function tidySlices(slices: Slice[], durationMs: number): Slice[] {
  return slices
    .map((s) => {
      const start = Math.max(0, Math.min(durationMs - MIN_SLICE_MS, Math.round(s.start_ms)));
      return { ...s, start_ms: start, end_ms: Math.min(durationMs, Math.max(start + MIN_SLICE_MS, Math.round(s.end_ms))), gain: Math.min(2, Math.max(0, s.gain)) };
    })
    .sort((a, b) => a.start_ms - b.start_ms)
    .slice(0, MAX_SLICES);
}

/** Names pads 1, 2, 3… in order; a name the person gave stays. */
const named = (slices: Slice[]): Slice[] => slices.map((s, i) => (/^\d+$/.test(s.name) || !s.name ? { ...s, name: String(i + 1) } : s));

/**
 * Set the slices of a sampler track. The grid gets one row per slice, in order; rows of slices that remain keep
 * their hits, rows of slices that went away go with them.
 */
export function setSlices(song: Song, trackId: string, slices: Slice[], by: string | null): Song {
  return done(song, song.tracks.map((t) => {
    if (t.id !== trackId || !t.sampler) return t;
    const clean = named(tidySlices(slices, t.sampler.duration_ms));
    const at = now();
    const clips = t.clips.map((c, i) => {
      if (i !== 0 || c.kind !== 'pattern') return c;
      const p = c.content as PatternContent;
      const rows = clean.map((s) => p.rows.find((r) => r.sound.key === sliceKey(s.id)) ?? { sound: { key: sliceKey(s.id), version: '1.0.0' }, hits: [] });
      return { ...c, content: { ...p, rows }, updated_at: at };
    });
    return { ...t, clips, sampler: { ...t.sampler, slices: clean }, updated_at: at };
  }), by);
}

/** Load a recording into the sampler, cut into the given slices (the old slices and their hits go). */
export function loadSource(song: Song, trackId: string, recordingId: string, durationMs: number, slices: Slice[], by: string | null): Song {
  const cleared = done(song, song.tracks.map((t) => (t.id === trackId && t.sampler
    ? { ...t, sampler: { recording_id: recordingId, duration_ms: Math.round(durationMs), slices: [] } }
    : t)), by);
  return setSlices(cleared, trackId, slices, by);
}

export const newSlice = (start_ms: number, end_ms: number, name = ''): Slice => ({ id: newId().slice(0, 8), name, start_ms, end_ms, gain: 1 });

/** Cut a recording into n equal parts. */
export function chopEven(durationMs: number, n: number): Slice[] {
  const len = durationMs / n;
  return Array.from({ length: n }, (_, i) => newSlice(i * len, (i + 1) * len));
}

/**
 * Where the hits are: a simple onset detector over the sound's energy, in 10 ms hops. A hit is a jump in level
 * clearly above the recent average, at least 90 ms after the previous one. Returns times in ms.
 */
export function detectOnsets(samples: Float32Array, sampleRate: number, max = MAX_SLICES): number[] {
  const hop = Math.max(1, Math.round(sampleRate / 100));
  const frames = Math.floor(samples.length / hop);
  const env: number[] = [];
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) sum += samples[i] * samples[i];
    env.push(Math.sqrt(sum / hop));
  }
  const peak = Math.max(1e-9, ...env);
  const floor = peak * 0.06;
  const db = env.map((v) => 20 * Math.log10(Math.max(v, 1e-6)));
  const out: number[] = [];
  let last = -Infinity;
  for (let f = 1; f < frames; f++) {
    const rise = db[f] - Math.max(...db.slice(Math.max(0, f - 4), f));
    const ms = f * 10;
    const fresh = env[f - 1] < floor && env[f] >= floor;
    if (env[f] >= floor && (rise > 6 || fresh) && ms - last >= 90) {
      // Start a touch before the jump, so the attack is whole.
      out.push(Math.max(0, ms - 10));
      last = ms;
    }
  }
  if (out.length === 0 && env.some((v) => v >= floor)) out.push(Math.max(0, env.findIndex((v) => v >= floor) * 10 - 10));
  // Too many: keep the strongest jumps, in time order.
  if (out.length > max) {
    const strength = (ms: number) => env[Math.min(frames - 1, Math.round(ms / 10) + 1)] ?? 0;
    return [...out].sort((a, b) => strength(b) - strength(a)).slice(0, max).sort((a, b) => a - b);
  }
  return out;
}

/** Slices that start at each hit and end at the next one (the last at the end of the recording). */
export function chopAtOnsets(onsets: number[], durationMs: number): Slice[] {
  return onsets.map((ms, i) => newSlice(ms, i + 1 < onsets.length ? onsets[i + 1] : durationMs));
}

/** Recordings a sampler on this song is using. */
export const samplerRecordings = (song: Song): string[] =>
  song.tracks.flatMap((t) => (t.sampler?.recording_id ? [t.sampler.recording_id] : []));

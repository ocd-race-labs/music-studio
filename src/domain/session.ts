// The Session view: clips to launch live, like a desktop studio's clip grid. A slot is a stretch of a track's own
// song (a scene: a section, or every 4 bars when the song has none) or one of its saved patterns. A launched slot
// loops on its own from the next bar line; launching another slot in the same track replaces it at that bar line.
// Nothing here changes the song: the session is played live, and can be recorded as audio.

import type { Clip, Song, Track } from './types';
import { BAR_TICKS } from './types';
import { songBars } from './factory';
import { sectionBars, sectionColor, sectionStartBar } from './arrange';
import { hasContent } from './clips';

export const BAR_STEPS = 16;

export interface Scene { id: string; name: string; from: number; bars: number; color: string | null }

export type Launch =
  | { kind: 'range'; key: string; from: number; bars: number }
  | { kind: 'pattern'; key: string; patternId: string; bars: number };

/** The rows of the grid: the song's sections in order, or blocks of 4 bars when it has none. */
export function scenesOf(song: Song): Scene[] {
  const secs = [...song.sections].sort((a, b) => a.start_tick - b.start_tick);
  if (secs.length) return secs.map((s) => ({ id: s.id, name: s.name, from: sectionStartBar(s), bars: Math.max(1, sectionBars(s)), color: sectionColor(s) }));
  const bars = songBars(song);
  const out: Scene[] = [];
  for (let b = 0; b < bars; b += 4) out.push({ id: `b${b}`, name: '', from: b, bars: Math.min(4, bars - b), color: null });
  return out;
}

export const rangeLaunch = (from: number, bars: number): Launch => ({ kind: 'range', key: `r:${from}:${bars}`, from, bars });
export const patternLaunch = (patternId: string, bars: number): Launch => ({ kind: 'pattern', key: `p:${patternId}`, patternId, bars });

/** Tracks that can be launched: notes, beats and chords (recorded audio stays in the arrangement). */
export const sessionTracks = (tracks: Track[]): Track[] => tracks.filter((t) => t.kind !== 'audio');

/** Whether a track has anything to play in a stretch of bars. */
export const rangeHasContent = (track: Track, from: number, bars: number): boolean =>
  hasContent(track.clips[0], from * BAR_TICKS, (from + bars) * BAR_TICKS);

/** What a launch plays: the clip kind and content, and the step inside that content for a session step. */
export function sourceOf(track: Track, launch: Launch): { kind: Clip['kind']; content: Clip['content'] } | null {
  const clip = track.clips[0];
  if (launch.kind === 'range') return clip ? { kind: clip.kind, content: clip.content } : null;
  const p = track.patterns?.find((x) => x.id === launch.patternId);
  return p ? { kind: clip?.kind ?? 'notes', content: p.content } : null;
}

/** The step in the source for a session step, given when the launch started. */
export function sourceStep(launch: Launch, startStep: number, step: number): number {
  const len = launch.bars * BAR_STEPS;
  const local = (((step - startStep) % len) + len) % len;
  return launch.kind === 'range' ? launch.from * BAR_STEPS + local : local;
}

/** How far a launch is through its loop, 0 to 1. */
export const loopProgress = (launch: Launch, startStep: number, step: number): number =>
  ((((step - startStep) % (launch.bars * BAR_STEPS)) + launch.bars * BAR_STEPS) % (launch.bars * BAR_STEPS)) / (launch.bars * BAR_STEPS);

/** The first step of the next bar (launches land there); a step already on a bar line is its own. */
export const nextBarStep = (step: number): number => Math.ceil(step / BAR_STEPS) * BAR_STEPS;

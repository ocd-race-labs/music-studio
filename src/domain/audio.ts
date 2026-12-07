// Recorded audio in a song: a track of kind 'audio' holds takes, each a clip that points to a recording (the sound
// itself is kept apart, in the store). A clip sits at a bar and plays the recording from `offset_ms` on, which also
// takes out the count-in and the device's delay. A new take over the same bars replaces the old one on the timeline;
// the recording stays in the store and can be put back.

import type { AudioContent, Clip, Song, Track } from './types';
import { BAR_TICKS, PPQ } from './types';
import { newId, now, songLength } from './factory';
import { MAX_BARS, setSongBars } from './arrange';

export const AUDIO_COLOR = '#F0509E';

const done = (song: Song, patch: Partial<Song>, by: string | null): Song => ({ ...song, ...patch, updated_at: now(), updated_by: by ?? song.updated_by });

export const msToTicks = (ms: number, bpm: number): number => Math.round((ms / 1000) * (bpm / 60) * PPQ);

/** A new audio track at the end of the song: no instrument, no clips yet. */
export function addAudioTrack(song: Song, name: string, by: string | null): { song: Song; trackId: string } {
  const at = now();
  const t: Track = {
    id: newId(), position: song.tracks.length + 1, name, kind: 'audio', instrument: null, color: AUDIO_COLOR,
    muted: false, solo: false, gain: 0.9, pan: 0, fx_chain: { routing: 'series', slots: [] }, fx_schema_version: 1,
    origin: 'person', clips: [], created_at: at, updated_at: at,
  };
  return { song: done(song, { tracks: [...song.tracks, t] }, by), trackId: t.id };
}

export const takes = (t: Track | undefined): Clip[] => (t?.clips ?? []).filter((c) => c.kind === 'audio').sort((a, b) => a.start_tick - b.start_tick);

/**
 * Put a recording on an audio track at `startTick`. Takes it overlaps are taken off the timeline (their recordings
 * stay in the store). `offsetMs` is where in the recording the song's start falls.
 */
export function addTake(song: Song, trackId: string, recordingId: string, durationMs: number, startTick: number, offsetMs: number, by: string | null, warpBpm: number | null = null): Song {
  const t = song.tracks.find((x) => x.id === trackId);
  if (!t || t.kind !== 'audio') return song;
  const len = Math.max(1, msToTicks(Math.max(0, durationMs - offsetMs), warpBpm ?? song.tempo_bpm));
  const at = now();
  const n = (t.clips.length ? Math.max(...t.clips.map((c) => Number(/\d+$/.exec(c.name ?? '')?.[0] ?? 0))) : 0) + 1;
  const clip: Clip = {
    id: newId(), name: `${n}`, kind: 'audio', start_tick: Math.max(0, startTick), length_ticks: len, loop: false,
    content: { offset_ms: Math.max(0, Math.round(offsetMs)), gain: 1, dur_ms: Math.round(durationMs), ...(warpBpm ? { warp: { bpm: warpBpm } } : {}) }, content_schema_version: 1,
    recording_id: recordingId, idea_id: null, origin: 'person', created_at: at, updated_at: at,
  };
  const a = clip.start_tick, b = a + len;
  const kept = t.clips.filter((c) => c.start_tick + c.length_ticks <= a || c.start_tick >= b);
  // A take longer than the song makes the song longer (up to the most bars a song can have).
  if (b > songLength(song)) song = setSongBars(song, Math.min(MAX_BARS, Math.ceil(b / BAR_TICKS)), by);
  return done(song, { tracks: song.tracks.map((x) => (x.id === trackId ? { ...x, clips: [...kept, clip], updated_at: at } : x)) }, by);
}

/** Move a take to start at a bar. */
export function moveTake(song: Song, trackId: string, clipId: string, toBar: number, by: string | null): Song {
  const start = Math.max(0, Math.round(toBar)) * BAR_TICKS;
  return done(song, { tracks: song.tracks.map((x) => (x.id !== trackId ? x : { ...x, clips: x.clips.map((c) => (c.id === clipId ? { ...c, start_tick: start, updated_at: now() } : c)) })) }, by);
}

/** Take a take off the timeline; its recording stays. */
export function removeTake(song: Song, trackId: string, clipId: string, by: string | null): Song {
  return done(song, { tracks: song.tracks.map((x) => (x.id !== trackId ? x : { ...x, clips: x.clips.filter((c) => c.id !== clipId) })) }, by);
}

/** How loud a take plays, 0 to 2 (linear). */
export function setTakeGain(song: Song, trackId: string, clipId: string, gain: number, by: string | null): Song {
  const g = Math.max(0, Math.min(2, gain));
  return done(song, { tracks: song.tracks.map((x) => (x.id !== trackId ? x : { ...x, clips: x.clips.map((c) => (c.id === clipId ? { ...c, content: { ...(c.content as { offset_ms: number; gain: number }), gain: g } } : c)) })) }, by);
}

/** Line a take up with the beat: a positive change plays it earlier (cuts more of its start). */
export function nudgeTake(song: Song, trackId: string, clipId: string, deltaMs: number, by: string | null): Song {
  return done(song, { tracks: song.tracks.map((x) => (x.id !== trackId ? x : { ...x, clips: x.clips.map((c) => {
    if (c.id !== clipId) return c;
    const cont = c.content as { offset_ms: number; gain: number };
    return { ...c, content: { ...cont, offset_ms: Math.max(0, Math.round(cont.offset_ms + deltaMs)) } };
  }) })) }, by);
}

/** Warp limits: from half to double the take's own tempo, so the sound stays natural. */
export const WARP_MIN = 40;
export const WARP_MAX = 300;

/**
 * Warp a take: with a BPM (the tempo it was played at), it follows the song's tempo, its length counted in beats;
 * the engine stretches it and keeps its pitch. With null it plays at its own speed again.
 */
export function setWarp(song: Song, trackId: string, clipId: string, bpm: number | null, durationMs: number, by: string | null): Song {
  const t = song.tracks.find((x) => x.id === trackId);
  const c = t?.clips.find((x) => x.id === clipId);
  if (!t || !c || c.kind !== 'audio') return song;
  const cont = c.content as AudioContent;
  const b = bpm === null ? null : Math.min(WARP_MAX, Math.max(WARP_MIN, Math.round(bpm * 100) / 100));
  const len = Math.max(1, msToTicks(Math.max(0, durationMs - cont.offset_ms), b ?? song.tempo_bpm));
  const { warp: _old, ...rest } = cont;
  const content: AudioContent = { ...rest, dur_ms: Math.round(durationMs), ...(b ? { warp: { bpm: b } } : {}) };
  const end = c.start_tick + len;
  if (end > songLength(song)) song = setSongBars(song, Math.min(MAX_BARS, Math.ceil(end / BAR_TICKS)), by);
  const at = now();
  return done(song, { tracks: song.tracks.map((x) => (x.id !== trackId ? x : { ...x, updated_at: at, clips: x.clips.map((k) => (k.id === clipId ? { ...k, content, length_ticks: len, updated_at: at } : k)) })) }, by);
}

/** How fast a warped take plays against its own speed (1 = as recorded). */
export const warpRate = (song: Song, c: Clip): number => {
  const w = (c.content as AudioContent).warp?.bpm;
  return w ? song.tempo_bpm / w : 1;
};

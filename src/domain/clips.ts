// The arrangement, track by track: pieces of one track's timeline (whole bars) copied, moved, repeated or cleared,
// and named patterns (Beat A, Bass verse) saved to place again. Every track keeps a single clip that runs the whole
// song, so what plays and what the editors show never change shape; these commands only move content in it.

import type { ChordsContent, Clip, NotesContent, PatternContent, Song, Track, TrackPattern } from './types';
import { BAR_TICKS, STEP_TICKS } from './types';
import { newId, now, songLength } from './factory';
import { cut, MAX_BARS, merge, slice } from './arrange';

type Content = Clip['content'];

const done = (song: Song, patch: Partial<Song>, by: string | null): Song => ({ ...song, ...patch, updated_at: now(), updated_by: by ?? song.updated_by });

/** True when the content has anything in [from, to). */
export function hasContent(c: Clip | undefined, from: number, to: number): boolean {
  if (!c) return false;
  if (c.kind === 'notes') return (c.content as NotesContent).notes.some((n) => n.tick >= from && n.tick < to);
  if (c.kind === 'chords') return (c.content as ChordsContent).chords.some((x) => x.tick >= from && x.tick < to);
  if (c.kind === 'pattern') {
    const [a, b] = [from / STEP_TICKS, to / STEP_TICKS];
    return (c.content as PatternContent).rows.some((r) => r.hits.some((h) => h.step >= a && h.step < b));
  }
  return false;
}

/** A comparable fingerprint of content from tick 0, so a placed pattern is recognised on the timeline. */
export function fingerprint(kind: Clip['kind'], content: Content): string {
  if (kind === 'notes') return (content as NotesContent).notes.map((n) => `${n.tick}:${n.midi}:${n.dur}`).sort().join('|');
  if (kind === 'chords') return (content as ChordsContent).chords.map((x) => `${x.tick}:${x.degree}:${x.dur}`).sort().join('|');
  if (kind === 'pattern') return (content as PatternContent).rows.map((r, i) => `${i}=${r.hits.map((h) => h.step).sort((a, b) => a - b).join(',')}`).join('|');
  return '';
}

export interface LaneBlock { from: number; bars: number; pattern: TrackPattern | null; label?: string }

/**
 * What a track's lane shows: runs of bars with content, and where a saved pattern sits as it was saved, its name.
 * Patterns are found left to right, longest first.
 */
export function laneBlocks(song: Song, track: Track): LaneBlock[] {
  if (track.kind === 'audio') {
    return track.clips.filter((c) => c.kind === 'audio').sort((a, b) => a.start_tick - b.start_tick)
      .map((c) => ({ from: c.start_tick / BAR_TICKS, bars: c.length_ticks / BAR_TICKS, pattern: null, label: c.name ?? '' }));
  }
  const c = track.clips[0];
  const bars = Math.round(songLength(song) / BAR_TICKS);
  const full = (b: number) => hasContent(c, b * BAR_TICKS, (b + 1) * BAR_TICKS);
  const pats = [...(track.patterns ?? [])].sort((a, b) => b.bars - a.bars);
  const prints = new Map(pats.map((p) => [p.id, fingerprint(c?.kind ?? 'notes', p.content)]));
  const out: LaneBlock[] = [];
  let b = 0;
  while (b < bars) {
    const hit = c && pats.find((p) => b + p.bars <= bars && prints.get(p.id) !== '' &&
      fingerprint(c.kind, slice(c, b * BAR_TICKS, (b + p.bars) * BAR_TICKS, 0)) === prints.get(p.id));
    if (hit) { out.push({ from: b, bars: hit.bars, pattern: hit }); b += hit.bars; continue; }
    if (!full(b)) { b++; continue; }
    const last = out[out.length - 1];
    if (last && !last.pattern && last.from + last.bars === b) last.bars++;
    else out.push({ from: b, bars: 1, pattern: null });
    b++;
  }
  return out;
}

function onTrack(song: Song, trackId: string, length: number, fn: (c: Clip) => Content): Song['tracks'] {
  const at = now();
  return song.tracks.map((t) => {
    if (t.id !== trackId) {
      if (length === songLength(song)) return t;
      // The song grew: every track's clip grows with it (patterns count their steps).
      return { ...t, clips: t.clips.map((c) => ({ ...c, length_ticks: length, content: c.kind === 'pattern' ? { ...(c.content as PatternContent), steps: length / STEP_TICKS } : c.content })) };
    }
    return { ...t, updated_at: at, clips: t.clips.map((c, i) => {
      if (i !== 0) return c;
      const base = { ...c, length_ticks: length, content: c.kind === 'pattern' ? { ...(c.content as PatternContent), steps: length / STEP_TICKS } : c.content };
      return { ...base, content: fn(base), updated_at: at };
    }) };
  });
}

/** Put `piece` (content from tick 0, `bars` long) at `toBar`, over whatever was there. The song grows if needed. */
function writeAt(song: Song, trackId: string, piece: (c: Clip) => Content, bars: number, toBar: number, by: string | null): Song {
  const to = Math.max(0, Math.round(toBar)) * BAR_TICKS;
  const len = bars * BAR_TICKS;
  const length = Math.max(songLength(song), to + len);
  if (length > MAX_BARS * BAR_TICKS) return song;
  return done(song, {
    length_ticks: length,
    tracks: onTrack(song, trackId, length, (c) => {
      const cleared = { ...c, content: cut(c, to, to + len, 0, length) };
      const src = { ...c, content: piece(c) };
      return merge(cleared, cleared.content, slice(src, 0, len, to));
    }),
  }, by);
}

/** Copy bars [fromBar, fromBar + bars) of one track to `toBar`, replacing what was there. */
export function copyBars(song: Song, trackId: string, fromBar: number, bars: number, toBar: number, by: string | null): Song {
  if (bars < 1 || fromBar === toBar) return song;
  const from = fromBar * BAR_TICKS;
  return writeAt(song, trackId, (c) => slice(c, from, from + bars * BAR_TICKS, 0), bars, toBar, by);
}

/** Empty bars [fromBar, fromBar + bars) of one track. */
export function clearBars(song: Song, trackId: string, fromBar: number, bars: number, by: string | null): Song {
  const length = songLength(song);
  const from = fromBar * BAR_TICKS;
  return done(song, { tracks: onTrack(song, trackId, length, (c) => cut(c, from, from + bars * BAR_TICKS, 0, length)) }, by);
}

/** Move bars to `toBar`: copied there, then the bars they left (and only those) emptied. */
export function moveBars(song: Song, trackId: string, fromBar: number, bars: number, toBar: number, by: string | null): Song {
  if (bars < 1 || fromBar === toBar) return song;
  const copied = copyBars(song, trackId, fromBar, bars, toBar, by);
  if (copied === song) return song;
  // Clear the source bars the copy does not cover.
  let out = copied;
  for (let b = fromBar; b < fromBar + bars; b++) if (b < toBar || b >= toBar + bars) out = clearBars(out, trackId, b, 1, by);
  return out;
}

/** Play the bars `times` more times right after themselves, over what came next on this track only. */
export function repeatBars(song: Song, trackId: string, fromBar: number, bars: number, times: number, by: string | null): Song {
  let out = song;
  for (let k = 1; k <= times; k++) {
    const next = copyBars(out, trackId, fromBar, bars, fromBar + k * bars, by);
    if (next === out) break;
    out = next;
  }
  return out;
}

/** The next free name for a track's pattern: "Beat A", "Beat B"... */
export function nextPatternName(track: Track, base: string): string {
  const used = new Set((track.patterns ?? []).map((p) => p.name));
  for (let i = 0; i < 26; i++) { const n = `${base} ${String.fromCharCode(65 + i)}`; if (!used.has(n)) return n; }
  return `${base} ${(track.patterns?.length ?? 0) + 1}`;
}

/** Keep bars [fromBar, fromBar + bars) of a track as a named pattern. */
export function savePattern(song: Song, trackId: string, fromBar: number, bars: number, name: string, by: string | null): Song {
  const t = song.tracks.find((x) => x.id === trackId);
  const c = t?.clips[0];
  if (!t || !c || c.kind === 'audio' || bars < 1) return song;
  const from = fromBar * BAR_TICKS;
  const content = slice(c, from, from + bars * BAR_TICKS, 0) as TrackPattern['content'];
  if (c.kind === 'pattern') (content as PatternContent).steps = bars * 16;
  const p: TrackPattern = { id: newId(), name: name.trim() || nextPatternName(t, 'Patrón'), bars, content, created_at: now() };
  return done(song, { tracks: song.tracks.map((x) => (x.id === trackId ? { ...x, patterns: [...(x.patterns ?? []), p] } : x)) }, by);
}

/** Place a saved pattern at `toBar`, over what was there. */
export function placePattern(song: Song, trackId: string, patternId: string, toBar: number, by: string | null): Song {
  const p = song.tracks.find((x) => x.id === trackId)?.patterns?.find((x) => x.id === patternId);
  if (!p) return song;
  return writeAt(song, trackId, () => p.content, p.bars, toBar, by);
}

export function renamePattern(song: Song, trackId: string, patternId: string, name: string, by: string | null): Song {
  if (!name.trim()) return song;
  return done(song, { tracks: song.tracks.map((x) => (x.id === trackId ? { ...x, patterns: (x.patterns ?? []).map((p) => (p.id === patternId ? { ...p, name: name.trim() } : p)) } : x)) }, by);
}

/** Forget a pattern; what was placed stays on the timeline. */
export function deletePattern(song: Song, trackId: string, patternId: string, by: string | null): Song {
  return done(song, { tracks: song.tracks.map((x) => (x.id === trackId ? { ...x, patterns: (x.patterns ?? []).filter((p) => p.id !== patternId) } : x)) }, by);
}

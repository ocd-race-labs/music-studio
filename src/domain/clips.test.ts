import { describe, expect, it } from 'vitest';
import { setSongBars } from './arrange';
import { clearBars, copyBars, deletePattern, laneBlocks, moveBars, nextPatternName, placePattern, renamePattern, repeatBars, savePattern } from './clips';
import { toggleHit, toggleNote } from './commands';
import { newProfile, newSong, songBars } from './factory';
import type { NotesContent, PatternContent, Song } from './types';

const me = newProfile('Test', 'graphite', '#74747A');
const kick = (s: Song) => (s.tracks[0].clips[0].content as PatternContent).rows[0].hits.map((h) => h.step).sort((a, b) => a - b);
const bass = (s: Song) => (s.tracks[1].clips[0].content as NotesContent).notes.map((n) => [n.tick / 240, n.midi]).sort((a, b) => a[0] - b[0]);

/** 4 bars, empty, then a kick on steps 0 and 8 of bar 0 and a bass note on bar 0 and bar 1. */
function base(): Song {
  let s = setSongBars(newSong(me.id, 'x', 2), 4, me.id);
  s = { ...s, tracks: s.tracks.map((t, i) => (i < 2 ? { ...t, clips: t.clips.map((c) => ({ ...c, content: c.kind === 'pattern' ? { ...(c.content as PatternContent), rows: (c.content as PatternContent).rows.map((r) => ({ ...r, hits: [] })) } : { notes: [] } })) } : t)) };
  s = toggleHit(s, s.tracks[0].id, 0, 0, me.id);
  s = toggleHit(s, s.tracks[0].id, 0, 8, me.id);
  s = toggleNote(s, s.tracks[1].id, 36, 0, 4, me.id);
  s = toggleNote(s, s.tracks[1].id, 38, 16, 4, me.id);
  return s;
}

describe('arranging one track', () => {
  it('copies bars of one track only, over what was there', () => {
    const s = base();
    const c = copyBars(s, s.tracks[0].id, 0, 1, 2, me.id);
    expect(kick(c)).toEqual([0, 8, 32, 40]);
    expect(bass(c)).toEqual(bass(s));
  });
  it('grows the song when the copy goes past the end', () => {
    const s = base();
    const c = copyBars(s, s.tracks[1].id, 0, 2, 4, me.id);
    expect(songBars(c)).toBe(6);
    expect(bass(c)).toEqual([[0, 36], [16, 38], [64, 36], [80, 38]]);
    expect((c.tracks[0].clips[0].content as PatternContent).steps).toBe(96);
  });
  it('moves, repeats and clears', () => {
    const s = base();
    expect(kick(moveBars(s, s.tracks[0].id, 0, 1, 3, me.id))).toEqual([48, 56]);
    expect(kick(repeatBars(s, s.tracks[0].id, 0, 1, 3, me.id))).toEqual([0, 8, 16, 24, 32, 40, 48, 56]);
    expect(bass(clearBars(s, s.tracks[1].id, 1, 1, me.id))).toEqual([[0, 36]]);
  });
  it('moving onto an overlapping place keeps what lands there', () => {
    const s = base();
    expect(bass(moveBars(s, s.tracks[1].id, 0, 2, 1, me.id))).toEqual([[16, 36], [32, 38]]);
  });
});

describe('patterns', () => {
  it('saves, places and recognises a pattern on the lane', () => {
    const s = base();
    const tid = s.tracks[0].id;
    const saved = savePattern(s, tid, 0, 1, 'Beat A', me.id);
    const p = saved.tracks[0].patterns![0];
    expect(p).toMatchObject({ name: 'Beat A', bars: 1 });
    const placed = placePattern(saved, tid, p.id, 3, me.id);
    expect(kick(placed)).toEqual([0, 8, 48, 56]);
    const blocks = laneBlocks(placed, placed.tracks[0]);
    expect(blocks.map((b) => [b.from, b.bars, b.pattern?.name ?? null])).toEqual([[0, 1, 'Beat A'], [3, 1, 'Beat A']]);
  });
  it('groups unnamed bars with content into one block', () => {
    const s = base();
    expect(laneBlocks(s, s.tracks[1]).map((b) => [b.from, b.bars])).toEqual([[0, 2]]);
  });
  it('names, renames and forgets patterns; placed content stays', () => {
    let s = base();
    const tid = s.tracks[0].id;
    expect(nextPatternName(s.tracks[0], 'Beat')).toBe('Beat A');
    s = savePattern(s, tid, 0, 1, 'Beat A', me.id);
    expect(nextPatternName(s.tracks[0], 'Beat')).toBe('Beat B');
    const id = s.tracks[0].patterns![0].id;
    s = renamePattern(s, tid, id, 'Groove', me.id);
    expect(s.tracks[0].patterns![0].name).toBe('Groove');
    s = placePattern(s, tid, id, 2, me.id);
    s = deletePattern(s, tid, id, me.id);
    expect(s.tracks[0].patterns).toEqual([]);
    expect(kick(s)).toEqual([0, 8, 32, 40]);
  });
});

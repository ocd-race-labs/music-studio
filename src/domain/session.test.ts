import { describe, expect, it } from 'vitest';
import { nextBarStep, patternLaunch, rangeHasContent, rangeLaunch, scenesOf, sessionTracks, sourceOf, sourceStep } from './session';
import { newProfile, newSong } from './factory';
import { setSongBars } from './arrange';
import { savePattern } from './clips';

const me = newProfile('Test', 'graphite', '#74747A');

describe('session', () => {
  it('makes scenes of 4 bars when the song has no sections', () => {
    const s = setSongBars(newSong(me.id), 10, me.id);
    expect(scenesOf(s).map((x) => [x.from, x.bars])).toEqual([[0, 4], [4, 4], [8, 2]]);
  });
  it('loops a range from its first bar and a pattern from zero', () => {
    const r = rangeLaunch(4, 2);
    expect(sourceStep(r, 32, 32)).toBe(64);
    expect(sourceStep(r, 32, 32 + 31)).toBe(95);
    expect(sourceStep(r, 32, 32 + 32)).toBe(64);
    expect(sourceStep(patternLaunch('x', 1), 16, 40)).toBe(8);
  });
  it('lands launches on the next bar line', () => {
    expect(nextBarStep(0)).toBe(0);
    expect(nextBarStep(1)).toBe(16);
    expect(nextBarStep(16)).toBe(16);
    expect(nextBarStep(17)).toBe(32);
  });
  it('finds content and patterns', () => {
    let s = newSong(me.id);
    const drums = s.tracks[0];
    expect(rangeHasContent(drums, 0, 1)).toBe(true);
    s = savePattern(s, drums.id, 0, 1, 'Beat A', me.id);
    const pat = s.tracks[0].patterns![0];
    const src = sourceOf(s.tracks[0], patternLaunch(pat.id, pat.bars));
    expect(src?.kind).toBe('pattern');
    expect(sourceOf(s.tracks[0], patternLaunch('nope', 1))).toBeNull();
    expect(sessionTracks(s.tracks).every((t) => t.kind !== 'audio')).toBe(true);
  });
});

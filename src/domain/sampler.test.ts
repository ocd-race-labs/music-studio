import { describe, expect, it } from 'vitest';
import { addSamplerTrack, chopAtOnsets, chopEven, detectOnsets, isSampler, loadSource, newSlice, setSlices, sliceKey } from './sampler';
import { newProfile, newSong } from './factory';
import { toggleHit } from './commands';
import type { PatternContent } from './types';

const me = newProfile('Test', 'graphite', '#74747A');

describe('sampler', () => {
  it('adds an empty sampler track', () => {
    const { song, trackId } = addSamplerTrack(newSong(me.id), 'Sampler', me.id);
    const t = song.tracks.find((x) => x.id === trackId)!;
    expect(isSampler(t)).toBe(true);
    expect((t.clips[0].content as PatternContent).rows).toEqual([]);
  });
  it('loads a recording as rows, one per slice, and keeps hits of slices that stay', () => {
    const a = addSamplerTrack(newSong(me.id), 'Sampler', me.id);
    let s = loadSource(a.song, a.trackId, 'rec1', 2000, chopEven(2000, 4), me.id);
    let t = s.tracks.find((x) => x.id === a.trackId)!;
    expect(t.sampler!.slices.map((x) => x.name)).toEqual(['1', '2', '3', '4']);
    expect((t.clips[0].content as PatternContent).rows.map((r) => r.sound.key)).toEqual(t.sampler!.slices.map((x) => sliceKey(x.id)));
    s = toggleHit(s, a.trackId, 1, 3, me.id);
    t = s.tracks.find((x) => x.id === a.trackId)!;
    const keep = t.sampler!.slices.filter((_, i) => i !== 0);
    s = setSlices(s, a.trackId, keep, me.id);
    t = s.tracks.find((x) => x.id === a.trackId)!;
    const rows = (t.clips[0].content as PatternContent).rows;
    expect(rows).toHaveLength(3);
    expect(rows[0].hits.map((h) => h.step)).toEqual([3]);
    expect(t.sampler!.slices[0].name).toBe('1');
  });
  it('keeps slices inside the recording', () => {
    const a = addSamplerTrack(newSong(me.id), 'Sampler', me.id);
    const s = loadSource(a.song, a.trackId, 'r', 1000, [newSlice(-50, 400), newSlice(990, 5000, 'Snare')], me.id);
    const sl = s.tracks.find((x) => x.id === a.trackId)!.sampler!.slices;
    expect(sl[0].start_ms).toBe(0);
    expect(sl[1].end_ms).toBe(1000);
    expect(sl[1].start_ms).toBeLessThanOrEqual(970);
    expect(sl[1].name).toBe('Snare');
  });
  it('finds hits in a recording', () => {
    const sr = 8000;
    const x = new Float32Array(sr);
    for (const at of [0.1, 0.4, 0.7]) for (let i = 0; i < 400; i++) x[Math.round(at * sr) + i] = Math.sin(i / 3) * Math.exp(-i / 120);
    const on = detectOnsets(x, sr);
    expect(on).toHaveLength(3);
    on.forEach((ms, i) => expect(Math.abs(ms - [100, 400, 700][i])).toBeLessThanOrEqual(20));
    const sl = chopAtOnsets(on, 1000);
    expect(sl[2].end_ms).toBe(1000);
  });
});

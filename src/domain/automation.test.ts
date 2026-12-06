import { describe, expect, it } from 'vitest';
import { filterCutoff, setAutomation, tidyPoints, valueAt } from './automation';
import { newProfile, newSong } from './factory';

const me = newProfile('Test', 'graphite', '#74747A');

describe('automation', () => {
  it('holds before and after, and moves in a line between points', () => {
    const pts = [{ tick: 100, v: 0 }, { tick: 300, v: 1 }];
    expect(valueAt(pts, 0)).toBe(0);
    expect(valueAt(pts, 200)).toBe(0.5);
    expect(valueAt(pts, 999)).toBe(1);
    expect(valueAt([], 5)).toBeNull();
    expect(valueAt(undefined, 5)).toBeNull();
  });
  it('keeps points in order, in range, one per tick', () => {
    expect(tidyPoints('volume', [{ tick: 50, v: 3 }, { tick: 10, v: -1 }, { tick: 50, v: 0.5 }])).toEqual([{ tick: 10, v: 0 }, { tick: 50, v: 0.5 }]);
  });
  it('sets and removes a curve on one track', () => {
    const s = newSong(me.id);
    const id = s.tracks[1].id;
    const a = setAutomation(s, id, 'filter', [{ tick: 0, v: -1 }, { tick: 3840, v: 0 }], me.id);
    expect(a.tracks[1].automation?.filter).toHaveLength(2);
    expect(a.tracks[0].automation).toBeUndefined();
    const b = setAutomation(a, id, 'filter', [], me.id);
    expect(b.tracks[1].automation).toBeUndefined();
  });
  it('maps the filter knob to a cutoff', () => {
    expect(filterCutoff(0)).toBeNull();
    expect(filterCutoff(-1)?.type).toBe('lowpass');
    expect(Math.round(filterCutoff(1)!.hz)).toBe(6000);
  });
});

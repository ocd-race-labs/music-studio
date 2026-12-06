import { describe, expect, it } from 'vitest';
import { camelotOf, withTrack } from './cabina';

describe('the bridge to the DJ booth', () => {
  it('puts the key on the Camelot wheel', () => {
    expect(camelotOf('C', 'major')).toBe('8B');
    expect(camelotOf('A', 'minor')).toBe('8A');
    expect(camelotOf('Db', 'major')).toBe('3B');
    expect(camelotOf('F#', 'minor')).toBe('11A');
    expect(camelotOf('G', 'mixolydian')).toBe('9B');
    expect(camelotOf('E', 'dorian')).toBe('9A');
  });
  it('adds a track to the list once, keeping the sets', () => {
    const before = JSON.stringify({ lib: [{ id: 'x|1' }], sets: [{ id: 1, name: 'Set', items: ['x|1'] }], cs: 0 });
    const t = { title: 'Mi beat', artist: 'Rodrigo', bpm: 92, cam: '8A', dur: 21 };
    const once = withTrack(before, 'mi-beat.wav|10', 'mi-beat.wav', t, 5);
    const twice = JSON.parse(withTrack(once, 'mi-beat.wav|10', 'mi-beat.wav', t, 6));
    expect(twice.lib).toHaveLength(2);
    expect(twice.lib[1]).toMatchObject({ title: 'Mi beat', bpm: 92, cam: '8A', status: 'ok', added: 6, grid: { fb: 0 } });
    expect(twice.sets[0].items).toEqual(['x|1']);
  });
  it('starts a list when there is none or it is broken', () => {
    const t = { title: 'A', artist: '', bpm: 120, cam: '', dur: 1 };
    expect(JSON.parse(withTrack(null, 'a|1', 'a', t, 1)).lib).toHaveLength(1);
    expect(JSON.parse(withTrack('{oops', 'a|1', 'a', t, 1)).lib).toHaveLength(1);
  });
});

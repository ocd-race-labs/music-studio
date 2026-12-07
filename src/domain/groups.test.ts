import { describe, expect, it } from 'vitest';
import { addGroup, duckSource, effectiveLevel, removeGroup, setGroup, setStrip, setTrackGroup } from './mix';
import { newProfile, newSong } from './factory';

const me = newProfile('Test', 'graphite', '#74747A');

describe('groups and sidechain', () => {
  it('groups tracks under one fader and one mute', () => {
    const s0 = newSong(me.id);
    const [a, b, c] = s0.tracks;
    let { song, groupId } = addGroup(s0, 'Drums', [a.id, b.id], me.id);
    song = setGroup(song, groupId, { gain: 0.5 }, me.id);
    const ta = song.tracks.find((x) => x.id === a.id)!;
    expect(effectiveLevel(song, ta).gain).toBeCloseTo(a.gain * 0.5);
    song = setGroup(song, groupId, { muted: true }, me.id);
    expect(effectiveLevel(song, song.tracks.find((x) => x.id === b.id)!).muted).toBe(true);
    expect(effectiveLevel(song, song.tracks.find((x) => x.id === c.id)!).muted).toBe(false);
    song = setTrackGroup(song, b.id, null, me.id);
    expect(song.tracks.find((x) => x.id === b.id)!.group).toBeNull();
    song = removeGroup(song, groupId, me.id);
    expect(song.mix!.groups).toEqual([]);
    expect(song.tracks.find((x) => x.id === a.id)!.group).toBeNull();
  });
  it('ducks a track under another', () => {
    const s0 = newSong(me.id);
    const [kick, bass] = s0.tracks;
    const s = setStrip(s0, bass.id, { duck_from: kick.id, duck: 0.6 }, me.id);
    expect(duckSource(s, s.tracks.find((x) => x.id === bass.id)!)?.from.id).toBe(kick.id);
    const self = setStrip(s0, kick.id, { duck_from: kick.id, duck: 0.6 }, me.id);
    expect(duckSource(self, self.tracks[0])).toBeNull();
  });
});

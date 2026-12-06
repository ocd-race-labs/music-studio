import { describe, expect, it } from 'vitest';
import { addAudioTrack, addTake, moveTake, msToTicks, removeTake, takes } from './audio';
import { newProfile, newSong, switchKit, slotsFor } from './factory';
import { setSongBars } from './arrange';
import { BAR_TICKS } from './types';

const me = newProfile('Test', 'graphite', '#74747A');

describe('recorded takes', () => {
  it('adds an audio track with no instrument and no clips', () => {
    const { song, trackId } = addAudioTrack(newSong(me.id), 'Voz', me.id);
    const t = song.tracks.find((x) => x.id === trackId)!;
    expect(t).toMatchObject({ kind: 'audio', instrument: null, clips: [] });
  });
  it('places a take, its length from the tempo without the count-in', () => {
    const base = addAudioTrack(newSong(me.id), 'Voz', me.id);
    const s = addTake(base.song, base.trackId, 'rec1', 4000 + 2000, 0, 2000, me.id); // 90 BPM: 4 s = 6 beats
    const [c] = takes(s.tracks.find((x) => x.id === base.trackId));
    expect(c).toMatchObject({ kind: 'audio', recording_id: 'rec1', start_tick: 0, length_ticks: msToTicks(4000, 90), name: '1' });
    expect(c.content).toEqual({ offset_ms: 2000, gain: 1 });
  });
  it('a new take over the same bars replaces the old one on the timeline', () => {
    const base = addAudioTrack(setSongBars(newSong(me.id), 8, me.id), 'Voz', me.id);
    let s = addTake(base.song, base.trackId, 'a', 2600, 0, 0, me.id);
    s = addTake(s, base.trackId, 'b', 2600, 4 * BAR_TICKS, 0, me.id);
    s = addTake(s, base.trackId, 'c', 2600, 0, 0, me.id);
    expect(takes(s.tracks.find((x) => x.id === base.trackId)).map((c) => [c.recording_id, c.name])).toEqual([['c', '3'], ['b', '2']]);
  });
  it('a take longer than the song makes it longer', () => {
    const base = addAudioTrack(newSong(me.id), 'Voz', me.id); // 2 bars at 90 BPM: 5.3 s
    const s = addTake(base.song, base.trackId, 'a', 12000, 0, 0, me.id);
    expect(s.length_ticks).toBe(5 * BAR_TICKS);
  });
  it('moves and removes takes', () => {
    const base = addAudioTrack(newSong(me.id), 'Voz', me.id);
    let s = addTake(base.song, base.trackId, 'a', 1000, 0, 0, me.id);
    const id = takes(s.tracks.find((x) => x.id === base.trackId))[0].id;
    s = moveTake(s, base.trackId, id, 3, me.id);
    expect(takes(s.tracks.find((x) => x.id === base.trackId))[0].start_tick).toBe(3 * BAR_TICKS);
    s = removeTake(s, base.trackId, id, me.id);
    expect(takes(s.tracks.find((x) => x.id === base.trackId))).toEqual([]);
  });
  it('keeps the audio track when the song changes kit or length', () => {
    const base = addAudioTrack(newSong(me.id), 'Voz', me.id);
    let s = addTake(base.song, base.trackId, 'a', 1000, 0, 0, me.id);
    s = setSongBars(s, 6, me.id);
    expect(takes(s.tracks.find((x) => x.id === base.trackId))[0].length_ticks).toBe(msToTicks(1000, 90));
    s = switchKit(s, 'kit.pop', slotsFor('kit.pop', []), 'es', me.id);
    expect(s.tracks.find((x) => x.id === base.trackId)?.kind).toBe('audio');
  });
});

import { describe, expect, it } from 'vitest';
import { crc32, safeName, zipStore } from './zip';
import { gmDrum, songToMidi } from './midifile';
import { newProfile, newSong } from './factory';

describe('zip', () => {
  it('computes the standard CRC and lays out a stored archive', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const z = zipStore([{ name: 'a.txt', data: new TextEncoder().encode('hola') }, { name: 'b.txt', data: new Uint8Array(3) }]);
    const v = new DataView(z.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(z.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(z.length - 12, true)).toBe(2);
  });
  it('cleans file names', () => {
    expect(safeName('Bajo #2 & co')).toBe('Bajo 2  co');
    expect(safeName('***')).toBe('track');
  });
});

describe('midi file', () => {
  it('writes a type 1 file with tempo and the beat on channel 10', () => {
    const me = newProfile('Test', 'graphite', '#74747A');
    const s = newSong(me.id);
    const m = songToMidi(s);
    expect(String.fromCharCode(...m.slice(0, 4))).toBe('MThd');
    expect(m[9]).toBe(1);
    expect((m[12] << 8) | m[13]).toBe(960);
    const ntracks = (m[10] << 8) | m[11];
    expect(ntracks).toBeGreaterThan(1);
    expect(m.includes(0x99)).toBe(true);
    expect(gmDrum('sound.kick', 0)).toBe(36);
    expect(gmDrum('slice.abc', 2)).toBe(38);
  });
});

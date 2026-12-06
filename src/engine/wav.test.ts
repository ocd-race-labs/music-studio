import { describe, expect, it } from 'vitest';
import { encodeWav, encodeWavStereo, soundSpan } from './wav';

describe('WAV encoding', () => {
  it('writes a valid 16-bit mono header and samples', async () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const wav = encodeWav(samples, 48000);
    const view = new DataView(await wav.arrayBuffer());
    const text = (o: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(o + i)));
    expect(text(0)).toBe('RIFF');
    expect(text(8)).toBe('WAVE');
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(10);
    expect(view.getInt16(44 + 2 * 3, true)).toBe(32767);
    expect(view.getInt16(44 + 2 * 4, true)).toBe(-32768);
    expect(wav.size).toBe(54);
  });

  it('writes 16-bit stereo, left then right', async () => {
    const wav = encodeWavStereo(new Float32Array([1, 0]), new Float32Array([-1, 0.5]), 44100);
    const view = new DataView(await wav.arrayBuffer());
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(28, true)).toBe(44100 * 4);
    expect(view.getInt16(44, true)).toBe(32767);
    expect(view.getInt16(46, true)).toBe(-32768);
    expect(wav.size).toBe(44 + 8);
  });
  it('cuts the silence before and after the sound', () => {
    const l = new Float32Array(1000), r = new Float32Array(1000);
    l[200] = 0.5; r[600] = -0.3;
    const span = soundSpan(l, r, 1000);
    expect(span.from).toBe(200);
    expect(span.to).toBe(651);
  });
});

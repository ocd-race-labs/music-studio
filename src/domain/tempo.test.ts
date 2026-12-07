import { describe, expect, it } from 'vitest';
import { detectTempo } from './tempo';

const clicks = (bpm: number, seconds: number, startMs: number, sr = 22050) => {
  const x = new Float32Array(Math.round(seconds * sr));
  const beat = 60 / bpm;
  for (let t = startMs / 1000; t < seconds - 0.2; t += beat) {
    const s = Math.round(t * sr);
    for (let i = 0; i < 2000 && s + i < x.length; i++) x[s + i] += Math.sin((2 * Math.PI * 70 * i) / sr) * Math.exp(-i / 500) * 0.8;
  }
  return x;
};

describe('detectTempo', () => {
  it('finds a steady beat and where it starts', () => {
    for (const bpm of [92, 120, 140]) {
      const r = detectTempo(clicks(bpm, 12, 250), 22050);
      expect(r).not.toBeNull();
      expect(Math.abs(r!.bpm - bpm)).toBeLessThan(0.6);
      const beat = 60000 / bpm;
      const d = ((r!.firstBeatMs - 250) % beat + beat) % beat;
      expect(Math.min(d, beat - d)).toBeLessThan(40);
    }
  });
  it('says nothing about noise or a short sound', () => {
    const noise = new Float32Array(22050 * 6).map(() => (Math.random() - 0.5) * 0.3);
    expect(detectTempo(noise, 22050)).toBeNull();
    expect(detectTempo(clicks(100, 1, 0), 22050)).toBeNull();
  });
});

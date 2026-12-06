/** 16-bit mono WAV: plays everywhere. Compression comes later. */
export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (o: number, s: string) => [...s].forEach((ch, i) => view.setUint8(o + i, ch.charCodeAt(0)));
  write(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/** 16-bit stereo WAV: the song as it sounds out of the desk. */
export function encodeWavStereo(left: Float32Array, right: Float32Array, sampleRate: number): Blob {
  const n = Math.min(left.length, right.length);
  const buffer = new ArrayBuffer(44 + n * 4);
  const view = new DataView(buffer);
  const write = (o: number, s: string) => [...s].forEach((ch, i) => view.setUint8(o + i, ch.charCodeAt(0)));
  write(0, 'RIFF');
  view.setUint32(4, 36 + n * 4, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, n * 4, true);
  const put = (o: number, x: number) => { const s = Math.max(-1, Math.min(1, x)); view.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); };
  for (let i = 0; i < n; i++) { put(44 + i * 4, left[i]); put(46 + i * 4, right[i]); }
  return new Blob([buffer], { type: 'audio/wav' });
}

/** Where the sound starts and ends: leading and trailing silence cut, a short margin kept. */
export function soundSpan(left: Float32Array, right: Float32Array, sampleRate: number, floor = 1e-4): { from: number; to: number } {
  const n = Math.min(left.length, right.length);
  let a = 0;
  while (a < n && Math.abs(left[a]) < floor && Math.abs(right[a]) < floor) a++;
  let b = n - 1;
  while (b > a && Math.abs(left[b]) < floor && Math.abs(right[b]) < floor) b--;
  if (a >= n) return { from: 0, to: 0 };
  return { from: a, to: Math.min(n, b + 1 + Math.round(sampleRate * 0.05)) };
}

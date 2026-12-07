// The song as a Standard MIDI File (type 1): one MIDI track per instrument, the beat on channel 10 with General
// MIDI drum notes, chords spelled out as notes. Recorded audio is left out (it is not notes). Opens in any studio.

import type { ChordsContent, NotesContent, PatternContent, Song } from './types';
import { PPQ } from './types';
import { chordMidi, diatonicTriads } from '../theory/chords';

const GM: Record<string, number> = {
  kick: 36, 'bass-drum': 35, snare: 38, 'snare-orch': 38, clap: 39, 'hat-closed': 42, 'hat-open': 46, rim: 37, tom: 45,
  'tom-1': 48, 'tom-2': 45, crash: 49, 'suspended-cymbal': 55, cymbals: 57, ride: 51, china: 52, tambourine: 54, triangle: 81,
  woodblock: 76, timpani: 41, 'conga-low': 64, 'conga-high': 63, bongo: 60, guiro: 73, maracas: 70, clave: 75, agogo: 67,
  cowbell: 56, 'cowbell-high': 56,
};

/** The General MIDI drum note for a row of the beat (a sampler's slices take 36, 37, 38… in order). */
export function gmDrum(soundKey: string, index: number): number {
  if (soundKey.startsWith('slice.')) return 36 + index;
  const k = soundKey.replace(/^sound\./, '').replace(/@.*$/, '');
  if (GM[k] !== undefined) return GM[k];
  if (k.includes('kick')) return 36;
  if (k.includes('snare')) return 38;
  if (k.includes('open')) return 46;
  if (k.includes('hat')) return 42;
  if (k.includes('ride')) return 51;
  if (k.includes('crash')) return 49;
  if (k.includes('tom')) return 45;
  if (k.includes('clap')) return 39;
  return 37;
}

const vlq = (n: number): number[] => {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
};
const text = (s: string) => Array.from(new TextEncoder().encode(s.slice(0, 60)));

interface Ev { tick: number; data: number[]; order: number }

function trackChunk(events: Ev[], name: string): number[] {
  const evs = [...events].sort((a, b) => a.tick - b.tick || a.order - b.order);
  const body: number[] = [0, 0xff, 0x03, ...vlq(text(name).length), ...text(name)];
  let last = 0;
  for (const e of evs) { body.push(...vlq(e.tick - last), ...e.data); last = e.tick; }
  body.push(0, 0xff, 0x2f, 0);
  return [0x4d, 0x54, 0x72, 0x6b, (body.length >>> 24) & 255, (body.length >>> 16) & 255, (body.length >>> 8) & 255, body.length & 255, ...body];
}

export function songToMidi(song: Song): Uint8Array<ArrayBuffer> {
  const chunks: number[][] = [];
  const us = Math.round(60_000_000 / song.tempo_bpm);
  chunks.push(trackChunk([
    { tick: 0, data: [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255], order: 0 },
    { tick: 0, data: [0xff, 0x58, 4, song.time_sig_num, Math.log2(song.time_sig_den), 24, 8], order: 1 },
  ], song.title));
  let ch = 0;
  const vel = (v: number) => Math.max(1, Math.min(127, Math.round(v * 127)));
  for (const t of song.tracks) {
    const clip = t.clips[0];
    if (t.kind === 'audio' || !clip) continue;
    const evs: Ev[] = [];
    const note = (c: number, tick: number, dur: number, midi: number, v: number) => {
      if (midi < 0 || midi > 127) return;
      evs.push({ tick, data: [0x90 | c, midi, vel(v)], order: 1 }, { tick: tick + Math.max(1, dur), data: [0x80 | c, midi, 0], order: 0 });
    };
    if (clip.kind === 'pattern') {
      const p = clip.content as PatternContent;
      p.rows.forEach((r, i) => r.hits.forEach((h) => note(9, h.step * (PPQ / 4), PPQ / 8, gmDrum(r.sound.key, i), h.vel)));
    } else {
      const c = ch === 9 ? ++ch : ch;
      if (c > 15) continue;
      ch = c + 1;
      if (clip.kind === 'notes') (clip.content as NotesContent).notes.forEach((n) => note(c, n.tick, n.dur, n.midi, n.vel));
      else if (clip.kind === 'chords') {
        const triads = diatonicTriads({ tonic: song.key_tonic, mode: song.key_mode });
        (clip.content as ChordsContent).chords.forEach((k) => { if (triads[k.degree]) chordMidi(triads[k.degree], 52).forEach((m) => note(c, k.tick, k.dur, m, 0.6)); });
      }
    }
    if (evs.length) chunks.push(trackChunk(evs, t.name));
  }
  const head = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, (chunks.length >> 8) & 255, chunks.length & 255, (PPQ >> 8) & 255, PPQ & 255];
  return new Uint8Array([...head, ...chunks.flat()]);
}

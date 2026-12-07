// The sampler's voice: plays slices of one recording. A slice re-triggered cuts its previous hit short (like the
// pads of a classic sampler), with short fades so no cut clicks.

import * as Tone from 'tone';
import type { Slice } from '../domain/types';
import type { DrumVoice } from './voices';

export interface ChopVoice extends DrumVoice {
  setChops(getBuffer: () => AudioBuffer | undefined, slices: Slice[]): void;
}

export const isChopVoice = (v: { kind: string }): v is ChopVoice => typeof (v as Partial<ChopVoice>).setChops === 'function';

const FADE_IN = 0.003;
const FADE_OUT = 0.008;

export function createChopVoice(): ChopVoice {
  const output = new Tone.Gain(1);
  const raw = Tone.getContext().rawContext as unknown as AudioContext;
  let getBuffer: () => AudioBuffer | undefined = () => undefined;
  let byKey = new Map<string, Slice>();
  const playing = new Map<string, { src: AudioBufferSourceNode; g: GainNode }>();
  return {
    kind: 'drums',
    output,
    setChops(get, slices) {
      getBuffer = get;
      byKey = new Map(slices.map((s) => [`slice.${s.id}`, s]));
    },
    hit(name, time, velocity) {
      const s = byKey.get(name);
      const buf = getBuffer();
      if (!s || !buf) return;
      const at = Math.max(time, raw.currentTime);
      const prev = playing.get(name);
      if (prev) {
        prev.g.gain.cancelScheduledValues(at);
        prev.g.gain.setTargetAtTime(0, at, FADE_OUT / 3);
        try { prev.src.stop(at + FADE_OUT * 2); } catch { /* already stopped */ }
      }
      const offset = s.start_ms / 1000;
      const dur = Math.max(0.01, Math.min(buf.duration - offset, (s.end_ms - s.start_ms) / 1000));
      const src = raw.createBufferSource();
      src.buffer = buf;
      const g = raw.createGain();
      const level = Math.max(0, velocity) * s.gain;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level, at + FADE_IN);
      g.gain.setValueAtTime(level, at + Math.max(FADE_IN, dur - FADE_OUT));
      g.gain.linearRampToValueAtTime(0, at + dur);
      src.connect(g);
      Tone.connect(g, output);
      src.start(at, offset, dur + 0.005);
      const entry = { src, g };
      playing.set(name, entry);
      src.onended = () => {
        if (playing.get(name) === entry) playing.delete(name);
        try { g.disconnect(); } catch { /* gone */ }
      };
    },
    dispose() {
      for (const { src } of playing.values()) { try { src.stop(); } catch { /* stopped */ } }
      playing.clear();
      output.dispose();
    },
  };
}

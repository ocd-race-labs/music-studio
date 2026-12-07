// The audio engine: reads the song, never edits it. One channel per track:
// voice -> pedals in the song's order -> channel (volume, pan, mute, solo) -> master.
// No AudioWorklets: they need blob: or same-origin module loads that some hosts block,
// and they cost the most CPU on a tablet.

import * as Tone from 'tone';
import { encodeWavStereo, soundSpan } from './wav';
import { CHOPS_KEY, DRUM_VOICES, findByKey, findItem, FULL_KIT_VOICES, LATIN_VOICES, lowOf, ORCH_VOICES, resolveRow, rowsOf, rowVoice, STANDARD_ROWS } from '../packs/core';
import { chordMidi, diatonicTriads } from '../theory';
import type { AudioContent, AutoPoint, ChordsContent, Clip, FxChain, NotesContent, PatternContent, Song, Track } from '../domain/types';
import { PPQ, STEP_TICKS } from '../domain/types';
import { defaultFxParams, loopSteps } from '../domain/factory';
import { filterCutoff, valueAt } from '../domain/automation';
import { createChopVoice, isChopVoice } from './chops';
import { BAR_STEPS, loopProgress, sourceOf, sourceStep } from '../domain/session';
import type { Launch } from '../domain/session';

/** What the Session view shows: the step, and per track the slot playing (with how far through its loop) and the one queued. */
export interface SessionState { running: boolean; step: number; playing: Record<string, { key: string; progress: number }>; queued: Record<string, string | null> }
import { createDrumKit, createMelodicVoice } from './voices';
import type { Voice } from './voices';
import { createSampledKit, loadKit } from './sampled';
import { createSampler, loadSampler } from './sampler';
import { SAMPLED_KITS, SAMPLERS } from '../packs/collection';
import type { ChainSpec, Groove, Phrase } from '../packs/collection';
import { createPedal } from './pedals';
import type { Pedal } from './pedals';
import { compSettings, consoleOf, driveCurve, duckSource, echoSeconds, effectiveLevel, glueSettings, mixOf, qFor, ROOM_SECONDS, stripOf } from '../domain/mix';

/** The desk channel after a track's sound: gain, low cut, compressor, EQ, warmth, and the sends. */
interface StripNodes {
  trim: Tone.Gain;
  /** The low cut: two filters in series, 24 dB per octave. */
  hpf: Tone.BiquadFilter;
  hpf2: Tone.BiquadFilter;
  comp: Tone.Compressor;
  compTrim: Tone.Gain;
  eq: Tone.BiquadFilter[];
  bumps: Tone.BiquadFilter[];
  shaper: Tone.WaveShaper;
  driveSig: string;
  /** The compressor is in the path only while it works: off, it adds no look-ahead delay to live playing. */
  compOn: boolean;
  room: Tone.Gain;
  echo: Tone.Gain;
}

function createStrip(): StripNodes {
  const trim = new Tone.Gain(1);
  // Plain filters with fixed settings: the browser works out their curve once per block, not once per sample.
  const hpf = new Tone.BiquadFilter({ type: 'highpass', frequency: 5 });
  const hpf2 = new Tone.BiquadFilter({ type: 'highpass', frequency: 5 });
  const comp = new Tone.Compressor({ threshold: 0, ratio: 1, attack: 0.01, release: 0.3, knee: 6 });
  const compTrim = new Tone.Gain(1);
  const eq = [
    new Tone.BiquadFilter({ type: 'lowshelf', frequency: 100, gain: 0 }),
    new Tone.BiquadFilter({ type: 'peaking', frequency: 400, gain: 0, Q: 0.9 }),
    new Tone.BiquadFilter({ type: 'peaking', frequency: 2500, gain: 0, Q: 0.9 }),
    new Tone.BiquadFilter({ type: 'highshelf', frequency: 10000, gain: 0 }),
  ];
  const bumps = [new Tone.BiquadFilter({ type: 'peaking', frequency: 200, gain: 0, Q: 1 }), new Tone.BiquadFilter({ type: 'peaking', frequency: 5000, gain: 0, Q: 1 })];
  const shaper = new Tone.WaveShaper(driveCurve('clean', 0), 2048);
  shaper.oversample = 'none';
  trim.chain(hpf, hpf2, compTrim, ...eq, ...bumps, shaper);
  comp.connect(compTrim);
  return { trim, hpf, hpf2, comp, compTrim, eq, bumps, shaper, driveSig: 'clean:0', compOn: false, room: new Tone.Gain(0), echo: new Tone.Gain(0) };
}
const disposeStrip = (x: StripNodes) => [x.trim, x.hpf, x.hpf2, x.comp, x.compTrim, ...x.eq, ...x.bumps, x.shaper, x.room, x.echo].forEach((n) => n.dispose());

/** A soft ceiling after the limiter: flat until 0.98, then a gentle knee, so nothing ever clips hard. */
function softClipCurve(size = 2048): Float32Array<ArrayBuffer> {
  const c = new Float32Array(new ArrayBuffer(size * 4));
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1;
    const a = Math.abs(x);
    c[i] = a <= 0.98 ? x : Math.sign(x) * (0.98 + 0.02 * Math.tanh((a - 0.98) / 0.02));
  }
  return c;
}

interface TrackChannel {
  instrumentKey: string;
  /** The instrument plus whether a saved sound replaces its gear: a change rebuilds the voice. */
  voiceKey: string;
  voice: Voice;
  /** The pedal chain, in the song's order; rebuilt when pedals are added, removed or moved. */
  pedals: { key: string; pedal: Pedal | null; on: boolean }[];
  /** Where the chain meets the desk channel: a new chain fades in here while the old one fades out. */
  chainOut: Tone.Gain;
  chainSig: string;
  strip: StripNodes;
  channel: Tone.Channel;
  meter: Tone.Meter;
  /** Drawn changes along the song: a filter, a level and a pan after the strip, and the two sends. Neutral when nothing is drawn. */
  auto: AutoNodes;
}

interface AutoNodes {
  filter: Tone.Filter; gain: Tone.Gain; pan: Tone.Panner; sig: string;
  /** Sidechain: this level dips when the source track plays (1 − depth × its level). Rebuilt when it changes. */
  duck: Tone.Gain; duckSig: string; duckNodes: Tone.ToneAudioNode[]; duckSrc: Tone.ToneAudioNode | null;
}
const OPEN_HZ = 20000;

type AudioSessionNav = Navigator & { audioSession?: { type: string } };


/** How long a sound takes to fade when it is switched or taken away: short enough to feel instant, long enough not to click. */
const FADE_MS = 15;
const FADE = FADE_MS / 1000;
/**
 * How far ahead the song's notes are planned. A moment when the page is busy (building a sound, loading samples)
 * shorter than this costs nothing; longer, notes land late and click. Live pads and keys never wait for it.
 */
const LOOK_AHEAD = 0.1;
/** Instruments kept ready for previews outside the song. */
const PREVIEWS_KEPT = 4;

const gainToDb = (g: number) => (g <= 0.0001 ? -Infinity : 20 * Math.log10(g));

/**
 * Move a setting only when it changes. While a setting glides the browser works it out sample by sample, which
 * for a filter is costly, so a mix applied again with the same values must leave every setting still.
 */
type Knob = { value: unknown; rampTo(v: number, t: number): unknown; linearRampTo(v: number, t: number): unknown };
function glide(p: Knob, v: number, linear = false): void {
  if (Math.abs(Number(p.value) - v) < 1e-4) return;
  if (linear) p.linearRampTo(v, 0.05); else p.rampTo(v, 0.05);
}
function set(p: { value: unknown }, v: number): void {
  if (Math.abs(Number(p.value) - v) >= 1e-4) p.value = v;
}

export class StudioEngine {
  private song: Song | null = null;
  private channels = new Map<string, TrackChannel>();
  private master: Tone.Limiter | null = null;
  /** The last node before the speakers: what the song sounds like out of the desk (for the export). */
  private out: Tone.ToneAudioNode | null = null;
  private metronome = false;
  private exporting = false;
  private meter: Tone.Meter | null = null;
  /** The master bus: every channel and return goes here, then glue, tone, the limiter and a soft ceiling. */
  private bus: Tone.Gain | null = null;
  private glue: Tone.Compressor | null = null;
  private glueOn = false;
  private glueTrim: Tone.Gain | null = null;
  private body: Tone.BiquadFilter | null = null;
  private air: Tone.BiquadFilter | null = null;
  private limiterTrim: Tone.Gain | null = null;
  private roomIn: Tone.Gain | null = null;
  private reverb: Tone.Reverb | null = null;
  private roomOut: Tone.Gain | null = null;
  private roomDecay = 0;
  private echoIn: Tone.Gain | null = null;
  private delay: Tone.FeedbackDelay | null = null;
  private echoOut: Tone.Gain | null = null;
  private analyser: Tone.Analyser | null = null;
  private lufsFrames: { t: number; ms: number }[] = [];
  private lufsAll: { sum: number; n: number } = { sum: 0, n: 0 };
  /** When set, only this track sounds: a listening aid, never saved in the song. */
  private focusId: string | null = null;
  private unlockBound = false;
  private repeatId: number | null = null;
  /** What plays: the whole song, or one section on repeat. In steps; null means the whole song. */
  private range: { start: number; length: number } | null = null;
  private nextStep = 0;
  private stepListeners = new Set<(step: number) => void>();
  started = false;

  /**
   * Audio can only start after a tap (iPad rule). Call from a click handler, before any await.
   * Builds the sound graph right away and resolves true once the device is really playing.
   */
  async start(): Promise<boolean> {
    const resumed = this.ensure();
    if (this.running) return true;
    await Promise.race([resumed, new Promise((r) => setTimeout(r, 1500))]);
    return this.running;
  }

  /** Synchronous part of start: unlock audio inside the tap and build the graph. */
  private ensure(): Promise<void> {
    unlockMediaSession();
    if (!this.started) {
      // iPhone and iPad: a context created inside the tap starts reliably; the one Tone made at page load may stay suspended.
      try {
        // Chrome and Edge: a plain browser connection to the speakers, the same kind the Lab's "new connection" beep
        // uses. Safari keeps the audio library's own, which smooths over its differences.
        const webkitOnly = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|CriOS/.test(navigator.userAgent);
        Tone.setContext(webkitOnly || typeof window.AudioContext !== 'function'
          ? new Tone.Context({ latencyHint: 'interactive', lookAhead: LOOK_AHEAD })
          : new Tone.Context({ context: new window.AudioContext(), lookAhead: LOOK_AHEAD }), true);
      } catch { /* keep the existing context */ }
    }
    const resumed = Tone.start().catch(() => undefined);
    this.loadKeyLock();
    kickWebKit();
    this.bindUnlock();
    if (!this.started) {
      Tone.getContext().lookAhead = LOOK_AHEAD;
      this.meter = new Tone.Meter({ smoothing: 0.5 });
      this.master = new Tone.Limiter(-1);
      // The limiter's own makeup pushes peaks past its ceiling; this trim takes it back, a soft knee catches the rest.
      this.limiterTrim = new Tone.Gain(Tone.dbToGain(-0.57));
      const clip = new Tone.WaveShaper(softClipCurve(), 2048);
      this.master.chain(this.limiterTrim, clip);
      clip.connect(this.meter);
      clip.toDestination();
      this.out = clip;
      // Loudness as people hear it: K-weighting (a high shelf and a low cut), then the level over time.
      this.analyser = new Tone.Analyser({ type: 'waveform', size: 2048 });
      const kShelf = new Tone.BiquadFilter({ type: 'highshelf', frequency: 1682, gain: 4 });
      const kCut = new Tone.BiquadFilter({ type: 'highpass', frequency: 38, Q: 0.5 });
      clip.chain(kShelf, kCut, this.analyser);
      this.bus = new Tone.Gain(1);
      this.glue = new Tone.Compressor({ threshold: 0, ratio: 1, attack: 0.03, release: 0.3, knee: 0 });
      this.glueTrim = new Tone.Gain(1);
      this.body = new Tone.BiquadFilter({ type: 'lowshelf', frequency: 100, gain: 0 });
      this.air = new Tone.BiquadFilter({ type: 'highshelf', frequency: 10000, gain: 0 });
      this.bus.connect(this.glueTrim);
      this.glue.chain(this.glueTrim, this.body, this.air, this.master);
      // Shared returns: a room and an echo, each kept out of the lows and the very top so they never muddy the mix.
      this.roomIn = new Tone.Gain(1);
      this.reverb = new Tone.Reverb({ decay: 1.8, preDelay: 0.02, wet: 1 });
      this.roomDecay = 1.8;
      this.roomOut = new Tone.Gain(0.8);
      this.roomIn.chain(this.reverb, new Tone.BiquadFilter({ type: 'highpass', frequency: 150 }), new Tone.BiquadFilter({ type: 'lowpass', frequency: 8000 }), this.roomOut, this.bus);
      this.echoIn = new Tone.Gain(1);
      this.delay = new Tone.FeedbackDelay({ delayTime: 0.5, feedback: 0.3, wet: 1, maxDelay: 4 });
      this.echoOut = new Tone.Gain(0.7);
      this.echoIn.chain(this.delay, new Tone.BiquadFilter({ type: 'lowpass', frequency: 4500 }), new Tone.BiquadFilter({ type: 'highpass', frequency: 150 }), this.echoOut, this.bus);
      this.started = true;
      // The song's sounds are built once the audio runs, and a sound that fails to build never silences the rest.
      if (Tone.getContext().state === 'running') { if (this.song) this.sync(this.song); }
      else resumed.then(() => { if (this.song) this.sync(this.song); });
      this.watchClock();
      this.watchDevice();
    }
    return resumed;
  }

  /**
   * When the speakers fail while sound is rendered (a device change, an overload), the browser keeps rendering into
   * nowhere: the meter moves and nothing is heard. Browsers that report it fire 'error' on the context; the audio is
   * then built again on a new connection.
   */
  private watched = new WeakSet<object>();
  private watchDevice(): void {
    const raw = Tone.getContext().rawContext as unknown as EventTarget;
    if (this.watched.has(raw) || typeof raw.addEventListener !== 'function') return;
    this.watched.add(raw);
    raw.addEventListener('error', (ev) => {
      console.warn('[music-studio] the audio device failed; building the audio again', ev);
      this.problem('audio', 'device');
      void this.restart();
    });
  }

  /** Someone rebuilt the audio (by hand or after a failure): screens drop their playing state. */
  private restartFns = new Set<() => void>();
  onRestart(fn: () => void): () => void {
    this.restartFns.add(fn);
    return () => { this.restartFns.delete(fn); };
  }

  /**
   * A connection to the speakers can get stuck: the audio says it runs but its clock stops, nothing is heard and
   * the meter shows the last sound frozen. Checked every second while the page is in view; when the clock has not
   * moved for two seconds the audio is built again on a new connection.
   */
  private clockWatch: number | undefined;
  private watchClock(): void {
    if (this.clockWatch !== undefined || typeof window === 'undefined') return;
    let last = -1;
    let still = 0;
    this.clockWatch = window.setInterval(() => {
      const raw = Tone.getContext().rawContext as unknown as BaseAudioContext;
      if (raw.state !== 'running' || document.hidden) { last = -1; still = 0; return; }
      const now = raw.currentTime;
      still = last >= 0 && now - last < 0.05 ? still + 1 : 0;
      last = now;
      if (still >= 2) {
        still = 0;
        last = -1;
        console.warn('[music-studio] the audio clock stopped; building the audio again');
        this.problem('audio', 'stuck');
        void this.restart();
      }
    }, 1000);
  }

  /** How fast the audio clock moves against real time over a moment: about 1 while sound flows, 0 when stuck. */
  async clockRate(ms = 1000): Promise<{ state: string; rate: number }> {
    const raw = Tone.getContext().rawContext as unknown as BaseAudioContext;
    const a0 = raw.currentTime;
    const w0 = performance.now();
    await new Promise((r) => setTimeout(r, ms));
    const dw = (performance.now() - w0) / 1000;
    return { state: raw.state, rate: dw > 0 ? (raw.currentTime - a0) / dw : 0 };
  }

  /** Times the sound card ran dry since the audio started, where the browser tells (Chrome); null elsewhere. */
  underruns(): number | null {
    const raw = Tone.getContext().rawContext as unknown as { playbackStats?: { underrunEvents?: number } };
    return typeof raw.playbackStats?.underrunEvents === 'number' ? raw.playbackStats.underrunEvents : null;
  }

  /** A short beep straight to the speakers, outside the studio's chain: tells a stuck chain from a silent device. */
  directBeep(): void {
    try {
      const raw = Tone.getContext().rawContext as unknown as AudioContext;
      const osc = raw.createOscillator();
      const g = raw.createGain();
      osc.frequency.value = 880;
      g.gain.setValueAtTime(0.2, raw.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, raw.currentTime + 0.3);
      osc.connect(g);
      g.connect(raw.destination);
      osc.start();
      osc.stop(raw.currentTime + 0.32);
    } catch (e) { this.problem('beep', e); }
  }

  /** Throw the audio away and build it again on a new connection: the song's sounds come back as they were. */
  async restart(): Promise<boolean> {
    try { Tone.getTransport().stop(); } catch { /* the old clock may be gone */ }
    this.repeatId = null;
    this.stopPreview();
    this.channels.clear();
    this.previews.clear();
    this.glueOn = false;
    this.reported.clear();
    this.started = false;
    this.stepListeners.forEach((fn) => fn(-1));
    const ok = await this.start();
    this.restartFns.forEach((fn) => fn());
    return ok;
  }

  /** A track whose sound could not be built: the rest keep playing, and the app can say which one. */
  private problemFns = new Set<(trackName: string, error: string) => void>();
  onProblem(fn: (trackName: string, error: string) => void): () => void {
    this.problemFns.add(fn);
    return () => { this.problemFns.delete(fn); };
  }
  private reported = new Set<string>();
  private problem(where: string, e: unknown): void {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[music-studio] ${where}:`, e);
    const sig = `${where}:${msg}`;
    if (this.reported.has(sig)) return;
    this.reported.add(sig);
    this.problemFns.forEach((fn) => fn(where, msg));
  }

  /** True when the device is producing audio. */
  get running(): boolean {
    return Tone.getContext().state === 'running';
  }

  /** Browsers can suspend audio again (phone call, tab in background); any later tap brings it back. */
  private bindUnlock(): void {
    if (this.unlockBound || typeof document === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (Tone.getContext().state !== 'running') {
        unlockMediaSession();
        Tone.getContext().resume().catch(() => undefined);
        kickWebKit();
      }
    };
    for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, unlock, { capture: true, passive: true });
    // Out of sight (another app, the screen locked, the tab hidden) the studio goes quiet and the audio sleeps.
    // On iPhone and iPad the silent keep-alive would otherwise hold the audio open and the whole graph (rooms,
    // echoes, every track's chain) would keep running in the background, draining the battery. The next tap wakes it.
    // On a computer a song that is playing keeps playing in another tab; a quiet studio still sleeps.
    const touch = 'ontouchend' in document;
    const hide = () => { if (touch || Tone.getTransport().state !== 'started') this.sleep(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
    window.addEventListener('pagehide', () => this.sleep());
  }

  /** Stops the song, lets go of the device's audio and suspends the sound graph until the next tap. */
  sleep(): void {
    if (!this.started) return;
    const wasPlaying = Tone.getTransport().state === 'started';
    try { this.stop(); } catch { /* nothing playing */ }
    if (wasPlaying) this.endedFns.forEach((fn) => fn());
    try { silentAudio?.pause(); } catch { /* best effort */ }
    try { (Tone.getContext().rawContext as unknown as AudioContext).suspend?.().catch(() => undefined); } catch { /* best effort */ }
  }

  /** One second of A4, for the Lab sound check. Resolves with the loudest output level seen. */
  async testTone(): Promise<{ state: string; peak: number }> {
    await this.start();
    if (!this.master) return { state: Tone.getContext().state, peak: 0 };
    const tone = new Tone.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.02, decay: 0.1, sustain: 0.8, release: 0.2 }, volume: -6 });
    tone.connect(this.master);
    tone.triggerAttackRelease('A4', 1, Tone.now() + 0.05);
    let peak = 0;
    const started = performance.now();
    await new Promise<void>((done) => {
      const poll = () => {
        peak = Math.max(peak, this.outputLevel());
        if (performance.now() - started < 1300) setTimeout(poll, 30); else done();
      };
      poll();
    });
    setTimeout(() => tone.dispose(), 500);
    return { state: Tone.getContext().state, peak };
  }

  /** A short soft tick so a person knows the sound is on. */
  previewClick(): void {
    if (!this.master) return;
    const blip = new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.002, decay: 0.08, sustain: 0, release: 0.05 }, volume: -14 });
    blip.connect(this.master);
    blip.triggerAttackRelease('A5', 0.06, Tone.now() + 0.02);
    setTimeout(() => blip.dispose(), 600);
  }

  /** Listen to one track alone (or everything again with null). Mute and solo in the song stay as they are. */
  setFocus(trackId: string | null): void {
    if (this.focusId === trackId) return;
    this.focusId = trackId;
    if (this.song && this.started) this.sync(this.song);
  }

  /** Output level 0..1 for the meter next to Play. */
  outputLevel(): number {
    if (!this.meter) return 0;
    const db = this.meter.getValue() as number;
    return Number.isFinite(db) ? Math.max(0, Math.min(1, (db + 54) / 54)) : 0;
  }

  onStep(fn: (step: number) => void): () => void {
    this.stepListeners.add(fn);
    return () => this.stepListeners.delete(fn);
  }

  get playing(): boolean {
    return Tone.getTransport().state === 'started';
  }

  /** Give the engine the latest song after every change; it adjusts sounds and mix live. */
  setSong(song: Song): void {
    this.song = playedSong(song);
    if (this.started) this.sync(this.song);
  }

  private sync(song: Song): void {
    try {
      const transport = Tone.getTransport();
      transport.bpm.value = song.tempo_bpm;
      // A new tempo while takes play: they start again from here at the new speed.
      if (this.lastTempo && this.lastTempo !== song.tempo_bpm && this.active.size) this.stopAudio();
      this.lastTempo = song.tempo_bpm;
      transport.swing = song.swing;
      transport.swingSubdivision = '16n';
      this.applyMaster(song);
    } catch (e) { this.problem('master', e); }

    const seen = new Set<string>();
    for (const t of song.tracks) {
      seen.add(t.id);
      try {
        const key = voiceKey(t);
        let ch = this.channels.get(t.id);
        if (ch && ch.voiceKey !== key) {
          // A new instrument on the same track: the desk channel stays, the instrument and its chain cross-fade.
          const item = t.instrument ? findItem(t.instrument) : undefined;
          ch.instrumentKey = t.instrument?.key ?? '';
          ch.voiceKey = key;
          this.buildChain(ch, t, buildVoice(item?.manifest, !t.sound));
        }
        if (!ch) {
          ch = this.createChannel(t);
          this.channels.set(t.id, ch);
        }
        if (isChopVoice(ch.voice)) { const rid = t.sampler?.recording_id ?? ''; ch.voice.setChops(() => this.buffers.get(rid), t.sampler?.slices ?? []); }
        this.applyMix(ch, t);
      } catch (e) { this.problem(t.name, e); }
    }
    for (const [id, ch] of this.channels) {
      if (!seen.has(id)) {
        this.disposeChannel(ch);
        this.channels.delete(id);
      }
    }
    // Sidechains last: every source channel exists by now.
    for (const t of song.tracks) {
      const ch = this.channels.get(t.id);
      if (ch) { try { this.applyDuck(ch, t, song); } catch (e) { this.problem(t.name, e); } }
    }
  }

  private unduck(ch: TrackChannel): void {
    const a = ch.auto;
    if (a.duckSrc && a.duckNodes[0]) { try { a.duckSrc.disconnect(a.duckNodes[0]); } catch { /* gone */ } }
    a.duckNodes.forEach((n) => n.dispose());
    a.duckNodes = [];
    a.duckSrc = null;
  }

  /** Sidechain: the source's level (post fader) pushes this track's level down, like a kick pumping the bass. */
  private applyDuck(ch: TrackChannel, t: Track, song: Song): void {
    const d = duckSource(song, t);
    const src = d ? this.channels.get(d.from.id) : undefined;
    const sig = d && src ? `${d.from.id}:${d.amount.toFixed(3)}` : '';
    const a = ch.auto;
    if (a.duckSig === sig) return;
    a.duckSig = sig;
    this.unduck(ch);
    // A signal connected to a level takes it over, so the old node is replaced rather than reset.
    const fresh = new Tone.Gain(1);
    a.pan.disconnect(a.duck);
    a.duck.disconnect();
    a.duck.dispose();
    a.duck = fresh;
    a.pan.connect(fresh);
    fresh.connect(ch.channel);
    if (!d || !src) return;
    // The source's level, scaled so a normal mix level counts as full, shaped into 1 − depth × level (0 to 1).
    const depth = Math.min(0.95, d.amount * 0.95);
    const follow = new Tone.Follower(0.04);
    const boost = new Tone.Multiply(6);
    const shape = new Tone.WaveShaper((x) => 1 - depth * Math.min(1, Math.max(0, x)), 1024);
    src.channel.connect(follow);
    follow.chain(boost, shape);
    fresh.gain.value = 0;
    shape.connect(fresh.gain);
    a.duckNodes = [follow, boost, shape];
    a.duckSrc = src.channel;
  }

  /** The song's desk: glue, master tone, ceiling and the shared room and echo. */
  private applyMaster(song: Song): void {
    if (!this.glue || !this.glueTrim || !this.body || !this.air || !this.master || !this.limiterTrim) return;
    const m = mixOf(song);
    const g = glueSettings(m.glue_model, m.glue);
    // Like the channel compressor, the glue is in the path only while it works.
    if ((g.ratio > 1) !== this.glueOn && this.bus) {
      this.glueOn = g.ratio > 1;
      this.bus.disconnect();
      this.bus.connect(this.glueOn ? this.glue : this.glueTrim);
    }
    this.glue.threshold.value = g.threshold;
    this.glue.ratio.value = g.ratio;
    this.glue.attack.value = g.attack;
    this.glue.release.value = g.release;
    this.glue.knee.value = g.knee;
    this.glueTrim.gain.rampTo(Tone.dbToGain(g.trimDb), 0.05);
    glide(this.body.gain, m.body_db, true);
    glide(this.air.gain, m.air_db, true);
    this.master.threshold.value = m.ceiling_db;
    this.limiterTrim.gain.value = Tone.dbToGain(-0.6 * Math.abs(m.ceiling_db) * (1 - 1 / 20));
    const decay = ROOM_SECONDS[m.room_kind];
    if (this.reverb && decay !== this.roomDecay) { this.roomDecay = decay; this.reverb.decay = decay; }
    this.roomOut?.gain.rampTo(m.room_level, 0.05);
    if (this.delay) {
      this.delay.delayTime.rampTo(echoSeconds(m.echo_time, song.tempo_bpm), 0.05);
      this.delay.feedback.rampTo(m.echo_feedback, 0.05);
    }
    this.echoOut?.gain.rampTo(m.echo_level, 0.05);
  }

  /** How loud the song sounds (LUFS, K-weighted): the last 0.4 s, the last 3 s, and everything since Play. */
  loudness(): { momentary: number; short: number; integrated: number } {
    const none = { momentary: -Infinity, short: -Infinity, integrated: -Infinity };
    if (!this.analyser) return none;
    const data = this.analyser.getValue() as Float32Array;
    let ms = 0;
    for (let i = 0; i < data.length; i++) ms += data[i] * data[i];
    ms /= data.length;
    const t = performance.now();
    this.lufsFrames.push({ t, ms });
    while (this.lufsFrames.length && t - this.lufsFrames[0].t > 3000) this.lufsFrames.shift();
    const avg = (span: number) => {
      const f = this.lufsFrames.filter((x) => t - x.t <= span);
      return f.length ? f.reduce((a, b) => a + b.ms, 0) / f.length : 0;
    };
    // Two equal channels downmixed to one: add back the 3 dB of the second channel.
    const lufs = (v: number) => (v > 1e-10 ? -0.691 + 10 * Math.log10(2 * v) : -Infinity);
    const momentary = lufs(avg(400));
    if (this.playing && momentary > -70) { this.lufsAll.sum += avg(400); this.lufsAll.n++; }
    return { momentary, short: lufs(avg(3000)), integrated: this.lufsAll.n ? lufs(this.lufsAll.sum / this.lufsAll.n) : -Infinity };
  }

  /** Gain reduction in dB of one channel's compressor, and of the master's glue. */
  trackReduction(trackId: string): number { return this.channels.get(trackId)?.strip.comp.reduction ?? 0; }
  glueReduction(): number { return this.glue?.reduction ?? 0; }

  private createChannel(t: Track): TrackChannel {
    const item = t.instrument ? findItem(t.instrument) : undefined;
    const voice = buildVoice(item?.manifest, !t.sound);
    const channel = new Tone.Channel({ volume: 0, pan: 0 });
    const meter = new Tone.Meter({ smoothing: 0.6 });
    const strip = createStrip();
    const auto: AutoNodes = {
      filter: new Tone.Filter({ type: 'lowpass', frequency: OPEN_HZ, rolloff: -12, Q: 0.7 }),
      gain: new Tone.Gain(1), pan: new Tone.Panner(0), sig: '',
      duck: new Tone.Gain(1), duckSig: '', duckNodes: [], duckSrc: null,
    };
    strip.shaper.chain(auto.filter, auto.gain, auto.pan, auto.duck, channel);
    channel.connect(this.bus!);
    channel.connect(meter);
    channel.connect(strip.room);
    channel.connect(strip.echo);
    strip.room.connect(this.roomIn!);
    strip.echo.connect(this.echoIn!);
    const ch: TrackChannel = { instrumentKey: t.instrument?.key ?? '', voiceKey: voiceKey(t), voice, pedals: [], chainOut: new Tone.Gain(0), chainSig: '', strip, channel, meter, auto };
    ch.chainOut.connect(strip.trim);
    this.buildChain(ch, t);
    return ch;
  }

  /**
   * Wire voice -> saved sound's studio chain -> pedals -> channel for the track's current chains.
   * Unknown pedals (from a newer file) keep their place in the list but pass the sound through.
   */
  private buildChain(ch: TrackChannel, t: Track, voice: Voice = ch.voice): void {
    // A switch never cuts the sound mid-wave (that is the click of a loose cable): the new path fades in over a few
    // milliseconds while the old one fades out, and the old units go once they are silent.
    const oldOut = ch.chainOut;
    const oldPedals = ch.pedals;
    const oldVoice = voice !== ch.voice ? ch.voice : null;
    const slots = [...(t.sound?.chain.slots ?? []), ...t.fx_chain.slots];
    const pedals = slots.map((slot) => ({ key: slot.effect.key, pedal: createPedal(slot.effect.key), on: !slot.bypass }));
    const out = new Tone.Gain(0);
    out.connect(ch.strip.trim);
    let prev: Tone.ToneAudioNode = voice.output;
    // A pedal switched off is left out of the path: it costs nothing, and switching it on rebuilds the chain.
    pedals.forEach(({ pedal }, i) => { if (pedal && !slots[i].bypass) { prev.connect(pedal.input); prev = pedal.output; } });
    prev.connect(out);
    const now = Tone.immediate();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(1, now + FADE);
    oldOut.gain.cancelScheduledValues(now);
    oldOut.gain.setValueAtTime(oldOut.gain.value, now);
    oldOut.gain.linearRampToValueAtTime(0, now + FADE);
    const firstOld = oldPedals.find((x) => x.pedal && x.on)?.pedal;
    window.setTimeout(() => {
      // A new instrument takes the old one away with its chain; the same instrument only leaves its old chain.
      if (oldVoice) oldVoice.dispose();
      else { try { voice.output.disconnect(firstOld ? firstOld.input : oldOut); } catch { /* never joined */ } }
      oldPedals.forEach(({ pedal }) => pedal?.dispose());
      oldOut.dispose();
    }, FADE_MS * 3);
    ch.voice = voice;
    ch.pedals = pedals;
    ch.chainOut = out;
    ch.chainSig = chainSig(t);
  }

  private applyMix(ch: TrackChannel, t: Track): void {
    // A group's fader and mute act on each of its tracks.
    const lv = this.song ? effectiveLevel(this.song, t) : { gain: t.gain, muted: t.muted };
    ch.channel.volume.rampTo(gainToDb(lv.gain), 0.05);
    ch.channel.pan.rampTo(t.pan, 0.05);
    const focus = this.focusId !== null && this.song?.tracks.some((x) => x.id === this.focusId) ? this.focusId : null;
    ch.channel.mute = focus ? t.id !== focus : lv.muted;
    ch.channel.solo = focus ? false : t.solo;
    if (ch.chainSig !== chainSig(t)) this.buildChain(ch, t);
    const autoSig = JSON.stringify(t.automation ?? {});
    if (ch.auto.sig !== autoSig) { ch.auto.sig = autoSig; if (!this.playing || !t.automation) this.applyAuto(ch, t, null, Tone.immediate()); }
    [...(t.sound?.chain.slots ?? []), ...t.fx_chain.slots].forEach((slot, i) => ch.pedals[i]?.pedal?.set(slot.params, slot.bypass));
    this.applyStrip(ch, t);
  }

  /** The desk channel, read from the track and shaped by the song's console. */
  private applyStrip(ch: TrackChannel, t: Track): void {
    const s = stripOf(t);
    const c = consoleOf(mixOf(this.song ?? ({} as Song)).console);
    const x = ch.strip;
    glide(x.trim.gain, Tone.dbToGain(s.trim_db));
    const cut = s.hpf_hz > 0 ? s.hpf_hz : 5;
    glide(x.hpf.frequency, cut); glide(x.hpf2.frequency, cut);
    const k = compSettings(c, s.comp);
    if ((k.ratio > 1) !== x.compOn) {
      x.compOn = k.ratio > 1;
      x.hpf2.disconnect();
      x.hpf2.connect(x.compOn ? x.comp : x.compTrim);
    }
    x.comp.threshold.value = k.threshold;
    x.comp.ratio.value = k.ratio;
    x.comp.attack.value = k.attack;
    x.comp.release.value = k.release;
    x.comp.knee.value = k.knee;
    x.compTrim.gain.rampTo(Tone.dbToGain(k.trimDb), 0.05);
    const [low, lmid, hmid, high] = x.eq;
    glide(low.frequency, s.low_hz); glide(low.gain, s.low_db, true);
    glide(lmid.frequency, s.lmid_hz); glide(lmid.gain, c.bands.lmid.hidden ? 0 : s.lmid_db, true); set(lmid.Q, qFor(c, s.lmid_db));
    glide(hmid.frequency, s.hmid_hz); glide(hmid.gain, s.hmid_db, true); set(hmid.Q, qFor(c, s.hmid_db));
    glide(high.frequency, s.high_hz); glide(high.gain, s.high_db, true);
    // Classic shelves dip a little before they rise (and the reverse): a small opposite bump next to each.
    set(x.bumps[0].frequency, Math.min(2000, s.low_hz * 2)); glide(x.bumps[0].gain, c.shelfBump ? -s.low_db / 6 : 0, true);
    set(x.bumps[1].frequency, Math.max(500, s.high_hz / 2)); glide(x.bumps[1].gain, c.shelfBump ? -s.high_db / 6 : 0, true);
    const sig = `${c.drive}:${s.drive.toFixed(3)}`;
    if (sig !== x.driveSig) {
      x.shaper.curve = driveCurve(c.drive, s.drive);
      // Oversampling only matters while the curve bends; flat, the channel passes untouched.
      x.shaper.oversample = s.drive > 0 ? '2x' : 'none';
      x.driveSig = sig;
    }
    if (!t.automation?.room?.length) glide(x.room.gain, s.send_room);
    if (!t.automation?.echo?.length) glide(x.echo.gain, s.send_echo);
  }

  private disposeChannel(ch: TrackChannel): void {
    // Fade the track out before it goes, so a track taken away never clicks.
    const now = Tone.immediate();
    ch.chainOut.gain.cancelScheduledValues(now);
    ch.chainOut.gain.setValueAtTime(ch.chainOut.gain.value, now);
    ch.chainOut.gain.linearRampToValueAtTime(0, now + FADE);
    window.setTimeout(() => {
      ch.voice.dispose();
      ch.pedals.forEach(({ pedal }) => pedal?.dispose());
      ch.chainOut.dispose();
      disposeStrip(ch.strip);
      ch.channel.dispose();
      ch.meter.dispose();
      const a = ch.auto;
      this.unduck(ch);
      [a.filter, a.gain, a.pan, a.duck].forEach((n) => n.dispose());
    }, FADE_MS * 3);
  }

  /** Level 0..1 of one track after its fader, for the mixer. */
  trackLevel(trackId: string): number {
    const m = this.channels.get(trackId)?.meter;
    if (!m) return 0;
    const db = m.getValue() as number;
    return Number.isFinite(db) ? Math.max(0, Math.min(1, (db + 54) / 54)) : 0;
  }

  /** Play one part on repeat (start and length in steps), or the whole song with null. Takes effect at once. */
  setRange(range: { start: number; length: number } | null): void {
    this.range = range && range.length > 0 ? range : null;
  }

  private bounds(song: Song): { start: number; end: number } {
    const total = loopSteps(song);
    if (!this.range) return { start: 0, end: total };
    const start = Math.min(Math.max(0, this.range.start), total - 1);
    return { start, end: Math.min(total, start + this.range.length) };
  }

  /** Move the playhead while playing; the next step played is this one. */
  seek(step: number): void {
    this.nextStep = Math.max(0, step);
    this.stopAudio();
  }

  /** Start playing; `fromStep` picks where (inside the part on repeat, or anywhere in the song). */
  async play(fromStep = 0, opts: { once?: boolean } = {}): Promise<boolean> {
    const ok = await this.start();
    if (!this.song) return ok;
    const transport = Tone.getTransport();
    if (this.repeatId !== null) transport.clear(this.repeatId);
    if (this.session) { this.session = null; this.emitSession(); }
    this.nextStep = fromStep;
    this.lufsAll = { sum: 0, n: 0 };
    // Count sixteenths ourselves: swing moves the off-beats in time, so deriving the step from time is fragile.
    let counter = 0;
    let ending = false;
    this.once = !!opts.once;
    this.repeatId = transport.scheduleRepeat((time) => {
      const song = this.song;
      if (!song || ending) return;
      counter++;
      if (counter === 1) this.firstStepTime = time;
      const { start, end } = this.bounds(song);
      let step = this.nextStep;
      // Played once: at the end it stops (what still rings rings out) instead of starting again from the top.
      if (this.once && step >= end && counter > 1) {
        ending = true;
        Tone.getDraw().schedule(() => { this.stop(); this.endedFns.forEach((fn) => fn()); }, time);
        return;
      }
      if (step < start || step >= end) step = start;
      this.nextStep = step + 1;
      this.playStep(song, step, time);
      Tone.getDraw().schedule(() => this.stepListeners.forEach((fn) => fn(step)), time);
    }, '16n', 0);
    transport.position = 0;
    this.firstStepTime = null;
    this.lastAudioStep = -1;
    transport.start('+0.05');
    // Some hosts block the clock's background worker without an error; fall back to timers.
    setTimeout(() => {
      const ctx = Tone.getContext();
      if (this.repeatId !== null && counter === 0 && this.running && ctx instanceof Tone.Context && ctx.clockSource === 'worker') {
        ctx.clockSource = 'timeout';
      }
    }, 600);
    return ok;
  }

  /** Play once and stop at the end, instead of starting again; can change while playing. */
  private once = false;
  setOnce(once: boolean): void { this.once = once; }

  /** Playback that reached its end and stopped by itself (played once). */
  private endedFns = new Set<() => void>();
  onEnded(fn: () => void): () => void {
    this.endedFns.add(fn);
    return () => { this.endedFns.delete(fn); };
  }

  stop(): void {
    const transport = Tone.getTransport();
    transport.stop();
    if (this.repeatId !== null) transport.clear(this.repeatId);
    this.repeatId = null;
    this.stopAudio();
    Tone.getDraw().cancel(0); // drop playhead moves already queued, or the playhead lingers after Stop
    for (const ch of this.channels.values()) ch.pedals.forEach(({ pedal }) => pedal?.rest?.());
    const now = Tone.immediate();
    for (const t of this.song?.tracks ?? []) { const ch = this.channels.get(t.id); if (ch && t.automation) this.applyAuto(ch, t, null, now); }
    this.stepListeners.forEach((fn) => fn(-1));
    if (this.session) { this.session = null; this.emitSession(); }
  }

  private secondsFor(ticks: number, song: Song): number {
    return (ticks / PPQ) * (60 / song.tempo_bpm);
  }

  /** The click on every beat, louder on the first of the bar. Straight to the speakers: never in the mix or an export. */
  setMetronome(on: boolean): void { this.metronome = on; }
  get metronomeOn(): boolean { return this.metronome; }

  private click(time: number, accent: boolean): void {
    try {
      const raw = Tone.getContext().rawContext as unknown as AudioContext;
      const osc = raw.createOscillator();
      const g = raw.createGain();
      osc.frequency.value = accent ? 1760 : 1175;
      g.gain.setValueAtTime(accent ? 0.32 : 0.2, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
      osc.connect(g);
      g.connect(raw.destination);
      osc.start(time);
      osc.stop(time + 0.06);
    } catch (e) { this.problem('metronome', e); }
  }

  get isExporting(): boolean { return this.exporting; }

  /**
   * The song (or the section on repeat) as a stereo WAV: it plays once in real time while the desk's output is
   * captured, then the room and echo tails ring out. The metronome is never in it.
   */
  async renderWav(onProgress?: (f: number) => void): Promise<{ wav: Blob; seconds: number } | null> {
    if (!this.song || this.exporting) return null;
    const ok = await this.start();
    if (!ok || !this.out || !this.song) return null;
    this.stop();
    this.exporting = true;
    const raw = Tone.getContext().rawContext as unknown as AudioContext;
    const sp = raw.createScriptProcessor(4096, 2, 2);
    const mute = raw.createGain();
    mute.gain.value = 0;
    const left: Float32Array[] = [];
    const right: Float32Array[] = [];
    let capture = true;
    sp.onaudioprocess = (e) => {
      if (!capture) return;
      const ib = e.inputBuffer;
      left.push(new Float32Array(ib.getChannelData(0)));
      right.push(new Float32Array(ib.numberOfChannels > 1 ? ib.getChannelData(1) : ib.getChannelData(0)));
    };
    const metronome = this.metronome;
    this.metronome = false;
    let timer: number | undefined;
    try {
      this.out.connect(sp);
      sp.connect(mute);
      mute.connect(raw.destination);
      const { start, end } = this.bounds(this.song);
      const seconds = (end - start) * (60 / this.song.tempo_bpm / 4);
      const ended = new Promise<void>((res) => { const off = this.onEnded(() => { off(); res(); }); });
      const t0 = performance.now();
      timer = window.setInterval(() => onProgress?.(Math.min(0.99, (performance.now() - t0) / 1000 / (seconds + 2.2))), 250);
      await this.play(start, { once: true });
      await ended;
      await new Promise((r) => setTimeout(r, 2200));
    } finally {
      capture = false;
      window.clearInterval(timer);
      this.metronome = metronome;
      try { this.out.disconnect(sp); } catch { /* already gone */ }
      sp.disconnect();
      mute.disconnect();
      this.exporting = false;
    }
    const join = (parts: Float32Array[]) => {
      const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
      let o = 0;
      for (const p of parts) { out.set(p, o); o += p.length; }
      return out;
    };
    const l = join(left);
    const r = join(right);
    const span = soundSpan(l, r, raw.sampleRate);
    if (span.to <= span.from) return null;
    onProgress?.(1);
    return { wav: encodeWavStereo(l.subarray(span.from, span.to), r.subarray(span.from, span.to), raw.sampleRate), seconds: (span.to - span.from) / raw.sampleRate };
  }

  /**
   * Stems: one WAV per track (after its own channel and fader, before the master), plus the room and echo returns,
   * all from one real-time pass, all starting at the same instant so they line up in any studio. Silent stems are
   * left out. Kept as 16-bit as they arrive, to spare memory.
   */
  async renderStems(names: Record<string, string>, onProgress?: (f: number) => void): Promise<{ name: string; wav: Uint8Array<ArrayBuffer> }[] | null> {
    if (!this.song || this.exporting) return null;
    const ok = await this.start();
    if (!ok || !this.song || !this.roomOut || !this.echoOut) return null;
    this.stop();
    this.exporting = true;
    const raw = Tone.getContext().rawContext as unknown as AudioContext;
    const taps: { name: string; node: Tone.ToneAudioNode; sp: ScriptProcessorNode; parts: Int16Array[]; first: number; last: number }[] = [];
    const sink = raw.createGain();
    sink.gain.value = 0;
    sink.connect(raw.destination);
    let frames = 0;
    let capture = true;
    const add = (name: string, node: Tone.ToneAudioNode) => {
      const sp = raw.createScriptProcessor(4096, 2, 2);
      const tap = { name, node, sp, parts: [] as Int16Array[], first: -1, last: -1 };
      let at = 0;
      sp.onaudioprocess = (e) => {
        if (!capture) return;
        const ib = e.inputBuffer;
        const l = ib.getChannelData(0);
        const r = ib.numberOfChannels > 1 ? ib.getChannelData(1) : l;
        const pcm = new Int16Array(l.length * 2);
        for (let i = 0; i < l.length; i++) {
          const a = Math.max(-1, Math.min(1, l[i])), b = Math.max(-1, Math.min(1, r[i]));
          pcm[i * 2] = a < 0 ? a * 0x8000 : a * 0x7fff;
          pcm[i * 2 + 1] = b < 0 ? b * 0x8000 : b * 0x7fff;
          if (Math.abs(a) > 1e-4 || Math.abs(b) > 1e-4) { if (tap.first < 0) tap.first = at + i; tap.last = at + i; }
        }
        at += l.length;
        if (tap === taps[0]) frames = at;
        tap.parts.push(pcm);
      };
      Tone.connect(node, sp);
      sp.connect(sink);
      taps.push(tap);
    };
    for (const t of this.song.tracks) { const ch = this.channels.get(t.id); if (ch) add(names[t.id] ?? t.name, ch.channel); }
    add(names.__room ?? 'Room', this.roomOut);
    add(names.__echo ?? 'Echo', this.echoOut);
    const metronome = this.metronome;
    this.metronome = false;
    let timer: number | undefined;
    try {
      const { start, end } = this.bounds(this.song);
      const seconds = (end - start) * (60 / this.song.tempo_bpm / 4);
      const ended = new Promise<void>((res) => { const off = this.onEnded(() => { off(); res(); }); });
      const t0 = performance.now();
      timer = window.setInterval(() => onProgress?.(Math.min(0.99, (performance.now() - t0) / 1000 / (seconds + 2.2))), 250);
      await this.play(start, { once: true });
      await ended;
      await new Promise((r) => setTimeout(r, 2200));
    } finally {
      capture = false;
      window.clearInterval(timer);
      this.metronome = metronome;
      for (const tp of taps) { try { tp.node.disconnect(tp.sp); } catch { /* gone */ } tp.sp.disconnect(); }
      sink.disconnect();
      this.exporting = false;
    }
    const live = taps.filter((tp) => tp.first >= 0);
    if (!live.length) return null;
    // Every stem from the same first sound to the same last one, so they line up.
    const from = Math.min(...live.map((tp) => tp.first));
    const to = Math.min(frames, Math.max(...live.map((tp) => tp.last)) + Math.round(raw.sampleRate * 0.05));
    const out = live.map((tp) => {
      const n = Math.max(0, to - from);
      const bytes = new Uint8Array(44 + n * 4);
      const v = new DataView(bytes.buffer);
      const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
      v.setUint16(22, 2, true); v.setUint32(24, raw.sampleRate, true); v.setUint32(28, raw.sampleRate * 4, true); v.setUint16(32, 4, true);
      v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 4, true);
      const dst = new Int16Array(bytes.buffer, 44, n * 2);
      let pos = 0, o = 0;
      for (const part of tp.parts) {
        const frs = part.length / 2;
        const a = Math.max(from, pos), b = Math.min(to, pos + frs);
        if (b > a) { dst.set(part.subarray((a - pos) * 2, (b - pos) * 2), o); o += (b - a) * 2; }
        pos += frs;
      }
      tp.parts = [];
      return { name: tp.name, wav: bytes };
    });
    onProgress?.(1);
    return out;
  }

  /**
   * Record what comes out live (a Session performance), until finish() is called; the tails ring out for a moment,
   * then the silence at both ends is trimmed. The metronome never reaches it.
   */
  startCapture(): { finish: () => Promise<{ wav: Blob; seconds: number } | null>; seconds: () => number } | null {
    if (!this.out) return null;
    const raw = Tone.getContext().rawContext as unknown as AudioContext;
    const sp = raw.createScriptProcessor(4096, 2, 2);
    const mute = raw.createGain();
    mute.gain.value = 0;
    const left: Float32Array[] = [];
    const right: Float32Array[] = [];
    let frames = 0;
    let capture = true;
    sp.onaudioprocess = (e) => {
      if (!capture) return;
      const ib = e.inputBuffer;
      left.push(new Float32Array(ib.getChannelData(0)));
      right.push(new Float32Array(ib.numberOfChannels > 1 ? ib.getChannelData(1) : ib.getChannelData(0)));
      frames += ib.length;
    };
    const out = this.out;
    out.connect(sp);
    sp.connect(mute);
    mute.connect(raw.destination);
    return {
      seconds: () => frames / raw.sampleRate,
      finish: async () => {
        await new Promise((r) => setTimeout(r, 2200));
        capture = false;
        try { out.disconnect(sp); } catch { /* already gone */ }
        sp.disconnect();
        mute.disconnect();
        const join = (parts: Float32Array[]) => {
          const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
          let o = 0;
          for (const p of parts) { all.set(p, o); o += p.length; }
          return all;
        };
        const l = join(left);
        const r = join(right);
        const span = soundSpan(l, r, raw.sampleRate);
        if (span.to <= span.from) return null;
        return { wav: encodeWavStereo(l.subarray(span.from, span.to), r.subarray(span.from, span.to), raw.sampleRate), seconds: (span.to - span.from) / raw.sampleRate };
      },
    };
  }

  /** Recordings by id, decoded once; takes play them from the song's timeline. */
  private buffers = new Map<string, AudioBuffer>();
  private active = new Map<string, { src: AudioBufferSourceNode; gain: GainNode; lock?: AudioNode }>();
  /** The DJ booth's key lock (same-origin worklet): a warped take changes speed but keeps its pitch. */
  private keyLock: 'loading' | 'ready' | 'none' | null = null;
  private keyLockCtx: BaseAudioContext | null = null;
  private loadKeyLock(): void {
    const raw = Tone.getContext().rawContext as unknown as AudioContext;
    if (this.keyLockCtx === raw && this.keyLock) return;
    this.keyLockCtx = raw;
    if (!raw.audioWorklet || typeof document === 'undefined') { this.keyLock = 'none'; return; }
    this.keyLock = 'loading';
    raw.audioWorklet.addModule(new URL('cabina/keylock.js', document.baseURI).href)
      .then(() => { this.keyLock = 'ready'; })
      .catch(() => { this.keyLock = 'none'; });
  }
  /** Whether warped takes keep their pitch here (false: they still follow the tempo, but their pitch moves with it). */
  get keyLockReady(): boolean { return this.keyLock === 'ready'; }
  private lastTempo = 0;
  private lastAudioStep = -1;
  /** When the first step of the last play sounded (audio-clock seconds): lines a recording up with the song. */
  firstStepTime: number | null = null;

  async addRecording(id: string, blob: Blob): Promise<boolean> {
    if (this.buffers.has(id)) return true;
    try {
      const raw = Tone.getContext().rawContext as unknown as AudioContext;
      const ab = await blob.arrayBuffer();
      const buf = await new Promise<AudioBuffer>((res, rej) => { const p = raw.decodeAudioData(ab, res, rej); if (p) p.then(res, rej); });
      this.buffers.set(id, buf);
      return true;
    } catch (e) { this.problem('recording', e); return false; }
  }
  hasRecording(id: string): boolean { return this.buffers.has(id); }
  rawContext(): AudioContext { return Tone.getContext().rawContext as unknown as AudioContext; }
  recordingBuffer(id: string): AudioBuffer | undefined { return this.buffers.get(id); }

  /** The count-in before a recording: one bar of clicks starting at `at` (audio-clock seconds). */
  countIn(at: number, beats: number, beat: number): void {
    for (let i = 0; i < beats; i++) this.click(at + i * beat, i === 0);
  }

  private stopAudio(): void {
    for (const { src, gain, lock } of this.active.values()) { try { src.stop(); } catch { /* not started */ } gain.disconnect(); lock?.disconnect(); }
    this.active.clear();
  }

  private playAudio(song: Song, t: Track, ch: TrackChannel, stepStart: number, time: number): void {
    for (const c of t.clips) {
      if (c.kind !== 'audio' || !c.recording_id || this.active.has(c.id)) continue;
      const buf = this.buffers.get(c.recording_id);
      const a = c.start_tick, b = a + c.length_ticks;
      if (!buf || stepStart + STEP_TICKS <= a || stepStart >= b) continue;
      const content = c.content as AudioContent;
      // A warped take is counted in beats at its own tempo; it plays faster or slower to follow the song.
      const w = content.warp?.bpm;
      const rate = w ? song.tempo_bpm / w : 1;
      const own = (ticks: number) => (w ? (ticks / PPQ) * (60 / w) : this.secondsFor(ticks, song));
      const into = stepStart > a ? own(stepStart - a) : 0;
      const at = stepStart < a ? time + this.secondsFor(a - stepStart, song) : time;
      const off = content.offset_ms / 1000 + into;
      if (off >= buf.duration) continue;
      const raw = Tone.getContext().rawContext as unknown as AudioContext;
      const src = raw.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const gain = raw.createGain();
      gain.gain.value = content.gain ?? 1;
      let lock: AudioNode | undefined;
      if (Math.abs(rate - 1) > 0.002 && this.keyLock === 'ready') {
        try {
          const n = new AudioWorkletNode(raw, 'keylock', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p: 1 / rate } });
          n.port.postMessage(1 / rate);
          lock = n;
        } catch { lock = undefined; }
      }
      if (lock) { src.connect(lock); lock.connect(gain); } else src.connect(gain);
      Tone.connect(gain, ch.voice.output);
      // The length is in the recording's own time (Web Audio counts it before the speed change).
      src.start(at, off, Math.max(0.01, own(b - Math.max(a, stepStart))));
      this.active.set(c.id, { src, gain, lock });
      src.onended = () => { if (this.active.get(c.id)?.src === src) { this.active.delete(c.id); gain.disconnect(); lock?.disconnect(); } };
    }
  }

  /** Play one sixteenth of a clip's content (a beat, notes or chords) on a track's channel. */
  private playContent(song: Song, ch: TrackChannel, kind: Clip['kind'], content: Clip['content'], step: number, time: number): void {
    const stepStart = step * STEP_TICKS;
    if (kind === 'pattern' && ch.voice.kind === 'drums') {
      const p = content as PatternContent;
      for (const row of p.rows) {
        const hit = row.hits.find((h) => h.step === step);
        const name = hit && hitName(ch.instrumentKey, row.sound.key);
        if (hit && name) ch.voice.hit(name, time, hit.vel);
      }
    } else if (kind === 'notes' && ch.voice.kind === 'melodic') {
      for (const n of (content as NotesContent).notes) {
        if (n.tick >= stepStart && n.tick < stepStart + STEP_TICKS) {
          const offset = this.secondsFor(n.tick - stepStart, song);
          ch.voice.play(n.midi, this.secondsFor(n.dur, song) * 0.95, time + offset, n.vel, song.tuning_a4_hz);
        }
      }
    } else if (kind === 'chords' && ch.voice.kind === 'melodic') {
      const triads = diatonicTriads({ tonic: song.key_tonic, mode: song.key_mode });
      for (const c of (content as ChordsContent).chords) {
        if (c.tick >= stepStart && c.tick < stepStart + STEP_TICKS && triads[c.degree]) {
          const dur = this.secondsFor(c.dur, song) * 0.98;
          for (const m of chordMidi(triads[c.degree], 52)) ch.voice.play(m, dur, time, 0.6, song.tuning_a4_hz);
        }
      }
    }
  }

  // ---- Session: clips launched live, each looping on its own, landing on the next bar line ----
  private session: { step: number; playing: Map<string, { launch: Launch; start: number }>; queued: Map<string, Launch | null> } | null = null;
  private sessionFns = new Set<(s: SessionState) => void>();
  onSession(fn: (s: SessionState) => void): () => void { this.sessionFns.add(fn); return () => { this.sessionFns.delete(fn); }; }
  sessionState(): SessionState {
    const x = this.session;
    if (!x) return { running: false, step: -1, playing: {}, queued: {} };
    return {
      running: true, step: x.step,
      playing: Object.fromEntries([...x.playing].map(([id, p]) => [id, { key: p.launch.key, progress: loopProgress(p.launch, p.start, x.step) }])),
      queued: Object.fromEntries([...x.queued].map(([id, l]) => [id, l ? l.key : null])),
    };
  }
  private emitSession(): void { const st = this.sessionState(); this.sessionFns.forEach((fn) => fn(st)); }

  /** Launch (or stop, with null) clips per track. They land on the next bar line; the first launch starts at once. */
  async sessionLaunch(launches: Record<string, Launch | null>): Promise<boolean> {
    if (!this.session) {
      const ok = await this.start();
      if (!ok || !this.song) return false;
      this.stop();
      this.session = { step: 0, playing: new Map(), queued: new Map(Object.entries(launches)) };
      const transport = Tone.getTransport();
      this.repeatId = transport.scheduleRepeat((time) => this.sessionTick(time), '16n', 0);
      transport.position = 0;
      this.firstStepTime = null;
      transport.start('+0.05');
      this.stepListeners.forEach((fn) => fn(-1));
      this.emitSession();
      return true;
    }
    for (const [id, l] of Object.entries(launches)) this.session.queued.set(id, l);
    this.emitSession();
    return true;
  }

  /** Stop the whole session. */
  sessionStop(): void { if (this.session) this.stop(); }

  private sessionTick(time: number): void {
    const x = this.session;
    const song = this.song;
    if (!x || !song) return;
    if (this.firstStepTime === null) this.firstStepTime = time;
    const step = x.step;
    if (step % BAR_STEPS === 0 && x.queued.size) {
      for (const [id, l] of x.queued) { if (l) x.playing.set(id, { launch: l, start: step }); else x.playing.delete(id); }
      x.queued.clear();
    }
    if (this.metronome && step % 4 === 0) this.click(time, step % 16 === 0);
    if (step % 4 === 0) {
      const beat = 60 / song.tempo_bpm;
      for (const ch of this.channels.values()) ch.pedals.forEach(({ pedal }) => pedal?.onBeat?.(time, beat));
    }
    for (const t of song.tracks) {
      const p = x.playing.get(t.id);
      const ch = this.channels.get(t.id);
      if (!p || !ch) continue;
      try {
        const src = sourceOf(t, p.launch);
        if (!src) continue;
        const at = sourceStep(p.launch, p.start, step);
        if (t.automation && p.launch.kind === 'range') this.applyAuto(ch, t, at * STEP_TICKS, time);
        this.playContent(song, ch, src.kind, src.content, at, time);
      } catch (e) { this.problem(t.name, e); }
    }
    x.step = step + 1;
    Tone.getDraw().schedule(() => this.emitSession(), time);
  }

  private playStep(song: Song, step: number, time: number): void {
    const stepStart = step * STEP_TICKS;
    if (step <= this.lastAudioStep) this.stopAudio(); // went back to the start of the loop
    this.lastAudioStep = step;
    if (this.metronome && step % 4 === 0) this.click(time, step % 16 === 0);
    if (step % 4 === 0) {
      const beat = 60 / song.tempo_bpm;
      for (const ch of this.channels.values()) ch.pedals.forEach(({ pedal }) => pedal?.onBeat?.(time, beat));
    }
    for (const t of song.tracks) {
      try {
        const ch = this.channels.get(t.id);
        if (ch && t.automation) this.applyAuto(ch, t, stepStart, time);
        if (ch && t.kind === 'audio') { this.playAudio(song, t, ch, stepStart, time); continue; }
        const clip = t.clips[0];
        if (!ch || !clip) continue;
        this.playContent(song, ch, clip.kind, clip.content, step, time);
      } catch (e) { this.problem(t.name, e); }
    }
  }

  /**
   * Move the drawn parameters to where the song is (tick), or back to neutral (null: stopped).
   * Each step ramps in a straight line to the next step's value, so a sweep never steps audibly.
   */
  private applyAuto(ch: TrackChannel, t: Track, tick: number | null, time: number): void {
    const a = t.automation ?? {};
    // Playing: aim at the next step. Stopped: level, filter and pan rest neutral; drawn sends sit where the song starts.
    const at = (pts: AutoPoint[] | undefined, neutral: number) => (tick === null ? neutral : valueAt(pts, tick + STEP_TICKS) ?? neutral);
    const end = time + (tick === null ? 0.03 : this.song ? this.secondsFor(STEP_TICKS, this.song) : 0.1);
    const go = (param: Tone.Param<'gain'> | Tone.Param<'audioRange'>, v: number) => {
      param.cancelScheduledValues(time);
      param.setValueAtTime(param.getValueAtTime(time), time);
      param.linearRampToValueAtTime(v, end);
    };
    go(ch.auto.gain.gain, at(a.volume, 1));
    go(ch.auto.pan.pan, at(a.pan, 0));
    if (a.room?.length) go(ch.strip.room.gain, valueAt(a.room, tick === null ? 0 : tick + STEP_TICKS) ?? 0);
    if (a.echo?.length) go(ch.strip.echo.gain, valueAt(a.echo, tick === null ? 0 : tick + STEP_TICKS) ?? 0);
    const cut = filterCutoff(at(a.filter, 0));
    const type = cut?.type ?? 'lowpass';
    const f = ch.auto.filter.frequency;
    f.cancelScheduledValues(time);
    if (ch.auto.filter.type !== type) {
      // Crossing from low-pass to high-pass happens at the open end of both, so the switch is silent.
      ch.auto.filter.type = type;
      f.setValueAtTime(type === 'lowpass' ? OPEN_HZ : 20, time);
    } else f.setValueAtTime(f.getValueAtTime(time), time);
    f.exponentialRampToValueAtTime(cut?.hz ?? (type === 'lowpass' ? OPEN_HZ : 20), end);
  }

  /** Tap a pad or a key: hear it now. */
  async previewNote(trackId: string, midi: number): Promise<void> {
    this.ensure();
    const ch = this.channels.get(trackId);
    // Live playing sounds right away; only the song is planned ahead.
    if (ch?.voice.kind === 'melodic') ch.voice.play(midi, 0.4, Tone.immediate(), 0.8, this.song?.tuning_a4_hz ?? 440);
  }

  async previewDrum(trackId: string, soundKey: string): Promise<void> {
    this.ensure();
    const ch = this.channels.get(trackId);
    const name = ch && hitName(ch.instrumentKey, soundKey);
    if (ch?.voice.kind === 'drums' && name) ch.voice.hit(name, Tone.immediate(), 1);
  }

  /** Hear an idea before keeping it: notes (seconds from now) on a melodic track. */
  async previewNotes(trackId: string, items: { midi: number; at: number; dur: number; vel: number }[]): Promise<void> {
    this.ensure();
    const ch = this.channels.get(trackId);
    if (ch?.voice.kind !== 'melodic') return;
    const t0 = Tone.immediate() + 0.03;
    for (const n of items) ch.voice.play(n.midi, n.dur, t0 + n.at, n.vel, this.song?.tuning_a4_hz ?? 440);
  }

  /** Hear a drum idea: sound keys at seconds from now. */
  async previewHits(trackId: string, items: { soundKey: string; at: number; vel: number }[]): Promise<void> {
    this.ensure();
    const ch = this.channels.get(trackId);
    if (ch?.voice.kind !== 'drums') return;
    const t0 = Tone.immediate() + 0.03;
    for (const h of items) {
      const name = hitName(ch.instrumentKey, h.soundKey);
      if (name) ch.voice.hit(name, t0 + h.at, h.vel);
    }
  }

  private previews = new Map<string, Voice>();

  /** Hear any instrument from the catalog, even one no track uses yet: a short phrase or a short beat. */
  async previewInstrument(instrumentKey: string, vel = 0.8): Promise<void> {
    this.ensure();
    if (!this.master) return;
    const voice = this.previewVoice(instrumentKey);
    if (!voice) return;
    const asked = performance.now();
    await loadInstrument(findByKey(instrumentKey)?.manifest);
    if (performance.now() - asked > 4000) return; // too late: the person has moved on
    const t0 = Tone.immediate() + 0.03;
    const beat = 0.18;
    if (voice.kind === 'drums') {
      [[0, 0], [3, 1], [1, 2], [3, 3], [0, 4], [5, 5], [1, 6], [7, 7]].forEach(([row, at]) => voice!.kind === 'drums' && voice!.hit(this.padVoice(instrumentKey, row), t0 + at * beat, Math.min(1, vel + 0.1)));
    } else {
      const root = Math.ceil(lowOf(instrumentKey) / 12) * 12;
      [0, 4, 7, 12].forEach((iv, i) => voice!.kind === 'melodic' && voice!.play(root + iv, beat * 1.6, t0 + i * beat * 1.5, vel, this.song?.tuning_a4_hz ?? 440));
    }
  }

  /** The voice of a kit's standard row (0 kick, 1 snare, 2 clap, 3 closed hat, …) on any kit. */
  /** The voice a standard row (kick, snare, …) plays in this kit, wherever the kit keeps it. */
  private padVoice(instrumentKey: string, row: number): string {
    const rows = rowsOf(instrumentKey);
    return findByKey(resolveRow(rows, STANDARD_ROWS[row]) ?? rows[row])?.manifest.voice as string;
  }

  /** Play one note of any catalog instrument, as from a keyboard on screen. */
  async previewKey(instrumentKey: string, midi: number, vel = 0.8): Promise<void> {
    this.ensure();
    const voice = this.previewVoice(instrumentKey);
    if (voice?.kind !== 'melodic') return;
    const asked = performance.now();
    await loadInstrument(findByKey(instrumentKey)?.manifest);
    if (performance.now() - asked > 1500) return;
    voice.play(midi, 0.9, Tone.immediate() + 0.01, vel, this.song?.tuning_a4_hz ?? 440);
  }

  /** Hit one pad of any kit: the kit's own row at this place (a full kit has nine: two toms, a ride, a china). */
  async previewPad(instrumentKey: string, row: number, vel = 0.9): Promise<void> {
    this.ensure();
    const voice = this.previewVoice(instrumentKey);
    if (voice?.kind !== 'drums') return;
    const asked = performance.now();
    await loadInstrument(findByKey(instrumentKey)?.manifest);
    if (performance.now() - asked > 1500) return;
    voice.hit(findByKey(rowsOf(instrumentKey)[row])?.manifest.voice as string, Tone.immediate() + 0.01, vel);
  }

  /**
   * The instruments built to be heard outside the song (the idea's picker, the kit builder): the last few are kept
   * ready, older ones go, so trying many sounds never piles instruments up on the speakers.
   */
  private previewVoice(instrumentKey: string): Voice | null {
    if (!this.master) return null;
    let voice = this.previews.get(instrumentKey);
    if (voice) {
      this.previews.delete(instrumentKey);
    } else {
      voice = buildVoice(findByKey(instrumentKey)?.manifest);
      voice.output.connect(this.master);
    }
    this.previews.set(instrumentKey, voice);
    while (this.previews.size > PREVIEWS_KEPT) {
      const [oldest, v] = this.previews.entries().next().value as [string, Voice];
      this.previews.delete(oldest);
      window.setTimeout(() => v.dispose(), 2500); // whatever it still plays rings out first
    }
    return voice;
  }

  private groove: Voice | null = null;
  private grooveToken = 0;
  /** The groove's path: instrument -> fade -> units -> fade -> speakers, so it starts, swaps and stops without clicks. */
  private grooveIn: Tone.Gain | null = null;
  private groovePedals: (Pedal | null)[] = [];
  private grooveOut: Tone.Gain | null = null;
  private grooveKeys: string[] = [];

  /** Units for a preview, from the fade after the instrument to a fresh output fade on the speakers. */
  private wirePreview(chain: FxChain | undefined, fadeIn: boolean): { pedals: (Pedal | null)[]; out: Tone.Gain } {
    const pedals = (chain?.slots ?? []).map((slot) => {
      const pedal = createPedal(slot.effect.key);
      pedal?.set(slot.params, slot.bypass);
      return pedal;
    });
    const out = new Tone.Gain(fadeIn ? 0 : 1);
    out.connect(this.master!);
    let prev: Tone.ToneAudioNode = this.grooveIn!;
    pedals.forEach((pedal, i) => { if (pedal && !chain?.slots[i].bypass) { prev.connect(pedal.input); prev = pedal.output; } });
    prev.connect(out);
    if (fadeIn) { const now = Tone.immediate(); out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(1, now + FADE); }
    return { pedals, out };
  }

  /**
   * Hear a Colección sound in context: its groove at its tempo. Waits for recorded kits to load (only the first
   * time). Resolves with how long it plays, in seconds; 0 when it was stopped or could not load.
   */
  async previewGroove(instrumentKey: string, groove: Groove, tempo: number, chain?: FxChain, repeats = 1, phrase?: Phrase): Promise<number> {
    this.ensure();
    if (!this.master) return 0;
    this.stopPreview();
    const token = ++this.grooveToken;
    if (!(await loadInstrument(findByKey(instrumentKey)?.manifest))) return 0;
    if (token !== this.grooveToken) return 0;
    // A chain being shaped (or a saved sound) replaces the instrument's own gear, as it does on a track.
    const voice = buildVoice(findByKey(instrumentKey)?.manifest, !chain);
    this.groove = voice;
    this.grooveIn = new Tone.Gain(1);
    voice.output.connect(this.grooveIn);
    const wired = this.wirePreview(chain, false);
    this.groovePedals = wired.pedals;
    this.grooveOut = wired.out;
    this.grooveKeys = (chain?.slots ?? []).map(slotSig);
    const step = 60 / tempo / 4;
    const t0 = Tone.immediate() + 0.1;
    if (voice.kind === 'melodic') {
      if (!phrase) return 0;
      const span = phrase.bars * 16;
      for (let r = 0; r < repeats; r++) {
        for (const n of phrase.notes) {
          // Strummed chords: each string a few milliseconds after the last, as a pick crosses them.
          n.midi.forEach((m, i) => voice.play(m, n.len * step * 0.95, t0 + (r * span + n.at) * step + i * 0.006, n.vel ?? 0.85, this.song?.tuning_a4_hz ?? 440));
        }
      }
      return repeats * span * step + 0.8;
    }
    const span = groove.bars * 16;
    const swing = Math.max(0, (groove.swing ?? 0.5) - 0.5) * 2 * step;
    // A rhythm names standard pieces; each plays on this kit's piece in the same place, as a song's beat does
    // (kick on the low conga or the bass drum), so any kit can play any sample rhythm.
    const kitVoice = (name: string) => {
      const piece = VOICE_PIECE.get(name);
      return (piece && rowVoice(instrumentKey, piece)) ?? name;
    };
    for (let r = 0; r < repeats; r++) {
      for (const [name, steps] of Object.entries(groove.steps)) {
        const played = kitVoice(name);
        for (const s of steps ?? []) {
          const soft = groove.soft?.[name]?.includes(s);
          voice.hit(played, t0 + (r * span + s) * step + (s % 2 === 1 ? swing : 0), soft ? 0.42 : s % 4 === 0 ? 0.95 : 0.8);
        }
      }
    }
    return repeats * span * step + 0.6;
  }

  /** Follow the knobs while a groove plays through a chain being shaped. Same pedals in the same order only. */
  updatePreviewChain(chain: FxChain): void {
    if (this.groovePedals.length !== chain.slots.length || chain.slots.some((x, i) => this.grooveKeys[i] !== slotSig(x))) {
      this.rewirePreview(chain);
      return;
    }
    chain.slots.forEach((slot, i) => this.groovePedals[i]?.set(slot.params, slot.bypass));
  }

  /**
   * Swap the chain a groove plays through without stopping it: listen up to one stage, add or take out a unit,
   * compare with the original. The new chain fades in as the old one fades out.
   */
  rewirePreview(chain: FxChain): void {
    if (!this.groove || !this.grooveIn || !this.grooveOut || !this.master) return;
    const oldPedals = this.groovePedals;
    const oldOut = this.grooveOut;
    const input = this.grooveIn;
    const wired = this.wirePreview(chain, true);
    const now = Tone.immediate();
    oldOut.gain.cancelScheduledValues(now);
    oldOut.gain.setValueAtTime(oldOut.gain.value, now);
    oldOut.gain.linearRampToValueAtTime(0, now + FADE);
    const oldKeys = this.grooveKeys;
    const firstOld = oldPedals.find((p, i) => p && !oldKeys[i]?.endsWith(':off'));
    window.setTimeout(() => {
      try { input.disconnect(firstOld ? firstOld.input : oldOut); } catch { /* already gone */ }
      oldPedals.forEach((p) => p?.dispose());
      oldOut.dispose();
    }, FADE_MS * 3);
    this.groovePedals = wired.pedals;
    this.grooveOut = wired.out;
    this.grooveKeys = chain.slots.map(slotSig);
  }

  /** Hear one piece of a kit (the snare, the china). */
  async previewPiece(instrumentKey: string, voiceName: string): Promise<void> {
    this.ensure();
    const voice = this.previewVoice(instrumentKey);
    if (voice?.kind !== 'drums') return;
    const asked = performance.now();
    await loadInstrument(findByKey(instrumentKey)?.manifest);
    if (performance.now() - asked < 1500) voice.hit(voiceName, Tone.immediate() + 0.01, 0.9);
  }

  /** Stop a groove being previewed: the notes fade at once, the echoes and rooms die away, then everything goes. */
  stopPreview(): void {
    this.grooveToken++;
    const v = this.groove;
    const input = this.grooveIn;
    const out = this.grooveOut;
    const pedals = this.groovePedals;
    this.groove = null;
    this.grooveIn = null;
    this.grooveOut = null;
    this.groovePedals = [];
    this.grooveKeys = [];
    if (!v) return;
    const now = Tone.immediate();
    if (input) { input.gain.cancelScheduledValues(now); input.gain.setValueAtTime(input.gain.value, now); input.gain.linearRampToValueAtTime(0, now + FADE); }
    if (out) { out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(out.gain.value, now); out.gain.linearRampToValueAtTime(0, now + 0.3); }
    window.setTimeout(() => {
      v.dispose();
      input?.dispose();
      pedals.forEach((p) => p?.dispose());
      out?.dispose();
    }, 360);
  }

  /** Free the instruments built only to be previewed. */
  disposePreviews(): void {
    for (const v of this.previews.values()) v.dispose();
    this.previews.clear();
  }

  /** What the device reports about its audio timing, for the Phase 0 latency spike. */
  latencyInfo(): { state: string; session: string; sampleRate: number; baseLatencyMs: number | null; outputLatencyMs: number | null; lookAheadMs: number } {
    const raw = Tone.getContext().rawContext as AudioContext;
    return {
      state: Tone.getContext().state,
      session: (navigator as AudioSessionNav).audioSession?.type ?? 'not available',
      sampleRate: raw.sampleRate,
      baseLatencyMs: typeof raw.baseLatency === 'number' ? raw.baseLatency * 1000 : null,
      outputLatencyMs: typeof raw.outputLatency === 'number' ? raw.outputLatency * 1000 : null,
      lookAheadMs: Tone.getContext().lookAhead * 1000,
    };
  }
}

/** The song as it sounds: each track with the sound chosen for it, the musician's or the producer's. */
/** Every drum piece by the voice that plays it: 'kick' → sound.kick, 'congaLow' → sound.conga-low. */
const VOICE_PIECE = new Map<string, string>(
  [...DRUM_VOICES, ...FULL_KIT_VOICES, ...ORCH_VOICES, ...LATIN_VOICES].map((i) => [String(i.manifest.voice), i.key]),
);

function playedSong(song: Song): Song {
  if (!song.tracks.some((t) => t.producer && t.voice_from === 'producer')) return song;
  return {
    ...song,
    tracks: song.tracks.map((t) => (t.producer && t.voice_from === 'producer'
      ? { ...t, instrument: t.producer.instrument, sound: t.producer.sound }
      : t)),
  };
}

/** What decides a track's voice: its instrument, and whether a saved sound replaces the instrument's own gear. */
/** The voice a drum row plays: the kit's own, or on the sampler the slice itself. */
const hitName = (instrumentKey: string, soundKey: string): string | undefined =>
  instrumentKey === CHOPS_KEY ? soundKey : rowVoice(instrumentKey, soundKey);
const voiceKey = (t: Track): string => `${t.instrument?.key ?? ''}${t.sound ? '+sound' : ''}`;

/** What decides the wiring of a track: its saved sound's chain, then its pedals. */
/** A unit as the wiring sees it: which effect, and whether it is in the path. */
const slotSig = (x: { effect: { key: string }; bypass: boolean }) => `${x.effect.key}${x.bypass ? ':off' : ''}`;

const chainSig = (t: Track): string =>
  [...(t.sound?.chain.slots ?? []).map((x) => `s:${x.effect.key}${x.bypass ? ':off' : ''}`), ...t.fx_chain.slots.map((x) => `${x.effect.key}${x.bypass ? ':off' : ''}`)].join('|');

type Manifest = { type?: string; kit?: string; voice?: string; set?: string; mono?: boolean; chain?: ChainSpec; trimDb?: number } | undefined;

/** The recorded kit behind a Colección drum instrument, if it is one. */
const sampledSpec = (m: Record<string, unknown> | undefined) => {
  const x = m as Manifest;
  return x?.type === 'drumkit' && x.kit === 'sampled' && x.set ? SAMPLED_KITS[x.set] : undefined;
};

/** Load the recordings an instrument needs (none for synthesized ones). False when they could not load. */
export async function loadInstrument(manifest: Record<string, unknown> | undefined): Promise<boolean> {
  const m = (manifest ?? {}) as NonNullable<Manifest>;
  const kit = sampledSpec(manifest);
  if (kit) return (await loadKit(kit)) > 0;
  if (m.type === 'sampler' && m.set && SAMPLERS[m.set]) return (await loadSampler(SAMPLERS[m.set])) > 0;
  return true;
}

/**
 * An instrument's own gear (a Colección guitar's amp and cabinet): pedals after the voice, part of the instrument.
 * The track's saved sound and its pedals come after.
 */
function withGear(voice: Voice, chain: ChainSpec | undefined, trimDb: number): Voice {
  const pedals = (chain ?? []).map(([key, on, params]) => {
    const pedal = createPedal(key);
    pedal?.set({ ...defaultFxParams(key), ...params }, !on);
    return pedal;
  });
  if (!pedals.some(Boolean) && !trimDb) return voice;
  let prev: Tone.ToneAudioNode = voice.output;
  for (const p of pedals) if (p) { prev.connect(p.input); prev = p.output; }
  const out = new Tone.Gain(Tone.dbToGain(trimDb));
  prev.connect(out);
  const inner = voice.dispose.bind(voice);
  return { ...voice, output: out, dispose() { inner(); pedals.forEach((p) => p?.dispose()); out.dispose(); } } as Voice;
}

/**
 * The voice that plays an instrument: a recorded kit, a recorded guitar or bass, or a synthesized voice, each
 * through its own gear. A saved sound brings its own chain, which replaces that gear (ownGear false).
 */
export function buildVoice(manifest: Record<string, unknown> | undefined, ownGear = true): Voice {
  const m = (manifest ?? {}) as NonNullable<Manifest>;
  const spec = sampledSpec(manifest);
  if (spec) return createSampledKit(spec);
  if (m.type === 'chops') return createChopVoice();
  if (m.type === 'drumkit') return createDrumKit(m.kit ?? 'boomBap');
  const voice = m.type === 'sampler' && m.set && SAMPLERS[m.set]
    ? createSampler(SAMPLERS[m.set], { mono: m.mono, release: SAMPLERS[m.set].release ?? (m.mono ? 0.06 : 0.14) })
    : createMelodicVoice(m.voice ?? 'keysEp');
  return withGear(voice, ownGear ? m.chain : undefined, m.trimDb ?? 0);
}

export const engine = new StudioEngine();
// For checking a device from the browser's console: __musicStudio.engine.clockRate(), .restart().
if (typeof window !== 'undefined') (window as unknown as { __musicStudio?: unknown }).__musicStudio = { engine, Tone };

/**
 * iPhone and iPad mute web audio in silent mode unless the page asks for playback.
 * Safari 16.4+ has navigator.audioSession; older versions switch when an <audio> element plays.
 */
let silentAudio: HTMLAudioElement | null = null;
function unlockMediaSession(): void {
  if (typeof navigator === 'undefined') return;
  const session = (navigator as AudioSessionNav).audioSession;
  if (session) {
    try { session.type = 'playback'; } catch { /* not allowed here */ }
  }
  // Belt and braces on iPhone and iPad: an <audio> element playing also switches the device to playback.
  if (!/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return;
  try {
    if (!silentAudio) {
      silentAudio = new Audio(silentWavDataUri());
      silentAudio.setAttribute('playsinline', '');
      silentAudio.loop = true;
    }
    silentAudio.play().catch(() => undefined);
  } catch { /* best effort */ }
}

/** A tenth of a second of silence as a WAV data URI (8 kHz, 8-bit mono). */
function silentWavDataUri(): string {
  const n = 800;
  const bytes = new Uint8Array(44 + n);
  const v = new DataView(bytes.buffer);
  const text = (o: number, str: string) => { for (let i = 0; i < str.length; i++) bytes[o + i] = str.charCodeAt(i); };
  text(0, 'RIFF'); v.setUint32(4, 36 + n, true); text(8, 'WAVE');
  text(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  text(36, 'data'); v.setUint32(40, n, true);
  bytes.fill(128, 44);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return `data:audio/wav;base64,${btoa(bin)}`;
}

/** The old iPhone unlock: play one silent sample inside the tap. */
function kickWebKit(): void {
  try {
    const raw = Tone.getContext().rawContext as unknown as AudioContext;
    const src = raw.createBufferSource();
    src.buffer = raw.createBuffer(1, 1, raw.sampleRate);
    src.connect(raw.destination);
    src.start(0);
  } catch { /* best effort */ }
}

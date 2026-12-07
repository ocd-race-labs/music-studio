import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as C from '../domain/commands';
import { classroomOn, loopBars, newSong, normalizeSong, ROLE_NAMES, roleOf, slotsFor, songSteps } from '../domain/factory';
import * as A from '../domain/arrange';
import type { CopyMode } from '../domain/arrange';
import { SongTimeline, StructureBar } from './Arrange';
import type { GridFrame } from './editors';
import type { Jump, MarkSel, View } from './timegrid';
import { exportSongFile, parseIdeasFile, parseSongFile, SONG_FILE_EXT, withFreshIds } from '../domain/files';
import type { CustomSound, Idea, NotesContent, PatternContent, Profile, Role, SectionKind, Song, SongVersion, ChordsContent, StarredInstrument } from '../domain/types';
import { BAR_TICKS, PPQ, STEP_TICKS } from '../domain/types';
import { engine } from '../engine/engine';
import { CUSTOM_KIT, DEFAULT_KIT, findItem, KITS, kitSlots, kitTitle, lowOf, title as catalogTitle } from '../packs/core';
import { chordMidi, diatonicTriads } from '../theory';
import type { SongStore } from '../store/store';
import { ChordLane, DrumGrid, Keyboard, NoteGrid, Pads, songKey } from './editors';
import { autoZoom, ZOOMS } from './zoom';
import type { Zoom } from './zoom';
import { CLAUDE_INSTRUCTIONS, IdeasTray, InstrumentSelect, MixerPanel, TheoryPanel } from './panels';
import Desk, { ChannelInspector } from './Desk';
import type { DeskView } from './Desk';
import * as MX from '../domain/mix';
import SoundStudio from './SoundStudio';
import BeatAssistant from './BeatAssistant';
import IdeaWords from './IdeaWords';
import Hub from './Hub';
import Store from './Store';
import IdeaStage from './IdeaStage';
import * as SK from '../domain/sketch';
import type { Place } from '../domain/sketch';
import { camelotOf, sendToCabina } from './cabina';
import ClipLanes from './ClipLanes';
import SessionView from './SessionView';
import AudioTakes from './AudioTakes';
import type { VoiceRec } from './AudioTakes';
import * as AU from '../domain/audio';
import * as SM from '../domain/sampler';
import { detectTempo } from '../domain/tempo';
import { gmDrum, songToMidi } from '../domain/midifile';
import { safeName, zipStore } from '../domain/zip';
import SamplerPanel from './SamplerPanel';
import type { SampleRec } from './SamplerPanel';
import { startRecording } from '../engine/recorder';
import type { ActiveRecording } from '../engine/recorder';
import type { AudioContent, Clip, Recording, Slice } from '../domain/types';
import SongsRoom, { soundName } from './SongsRoom';
import { OutMeter, Reconnect, Transport } from './Transport';
import { t, tn } from './i18n';
import type { StringKey } from './i18n';
import type { Mode } from './prefs';
import { Avatar, downloadBlob, downloadText, Icon, LangToggle, Modal, ModeSwitch, pickFile, KeyBadge, slug, TrackBadge, useToast, useWidth } from './ui';
import type { Lang } from '../domain/types';
import { ROOMS } from './rooms';
import type { Room } from './rooms';

/* Zoom is remembered per device: the iPhone, the iPad and the laptop each keep their own. */
const ZOOM_KEY = 'music-studio.zoom';
const readZoom = (): Zoom | null => {
  try {
    const z = localStorage.getItem(ZOOM_KEY);
    return z && (ZOOMS as string[]).includes(z) ? (z as Zoom) : null;
  } catch { return null; }
};
/* Note length is remembered per device too; one square, one note by default. */
const LEN_KEY = 'music-studio.note-length';
const readLen = (): number => {
  try {
    const n = Number(localStorage.getItem(LEN_KEY));
    return [1, 2, 4, 8, 16].includes(n) ? n : 1;
  } catch { return 1; }
};
/* The desk view (simple or full) is remembered per device. */
const DESK_KEY = 'music-studio.desk-view';
const readDeskView = (fallback: DeskView): DeskView => {
  try { const v = localStorage.getItem(DESK_KEY); return v === 'simple' || v === 'full' ? v : fallback; } catch { return fallback; }
};
const isTouch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const ZOOM_LABEL = { fit: 'zoomFit', two: 'zoomTwo', bar: 'zoomBar', half: 'zoomHalf' } as const;
const ROOM_ICON = { sounds: 'amp', musician: 'music', producer: 'sliders', songs: 'disc' } as const;
const ROOM_LABEL: Record<Exclude<Room, 'hub' | 'store'>, StringKey> = { sounds: 'roomSounds', musician: 'roomMusician', producer: 'roomProducer', songs: 'roomSongs' };

const LENGTHS = [
  { steps: 1, label: '1/16' },
  { steps: 2, label: '1/8' },
  { steps: 4, label: '1/4' },
  { steps: 8, label: '1/2' },
  { steps: 16, label: '1' },
];

/** Where the musician lands in a song: the idea while it is a draft or the song is empty, else the detail. */
const stageFor = (s: Song): 'idea' | 'detail' => (s.sketch && !s.sketch.accepted_at) || (!s.sketch && !C.hasWritten(s)) ? 'idea' : 'detail';

const kitName = (key: string, lang: Lang) => (key === CUSTOM_KIT ? t('kitCustom', lang) : kitTitle(key, lang));
const sameSlots = (a: { role: Role; instrument: string }[], b: { role: Role; instrument: string }[]) =>
  a.length === b.length && a.every((x, i) => x.role === b[i].role && x.instrument === b[i].instrument);

export default function Studio({ store, profile, room, onRoom, lang, onLang, mode, onToggleMode, onProfiles, onSettings, onClassroom, onProfile }: {
  store: SongStore;
  profile: Profile;
  /** Which room is open; the song, its undo history and the sound stay the same from room to room. */
  room: Room;
  onRoom: (room: Room) => void;
  onProfile: (p: Profile) => void;
  lang: Lang;
  onLang: (l: Lang) => void;
  mode: Mode;
  onToggleMode: () => void;
  /** Back to the profile picker. */
  onProfiles: () => void;
  onSettings?: () => void;
  /** Opens Music Studio Classroom; absent where Classroom is off. */
  onClassroom?: () => void;
}) {
  const langRef = useRef(lang);
  useLayoutEffect(() => { langRef.current = lang; }, [lang]);
  const by = profile.id;
  const [song, setSong] = useState<Song | null>(null);
  const past = useRef<Song[]>([]);
  const future = useRef<Song[]>([]);
  const songRef = useRef<Song | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [selected, setSelected] = useState<string | null>(null);
  const [step, setStep] = useState(-1);
  const stepRef = useRef(-1);
  const [playing, setPlaying] = useState(false);
  const [rec, setRec] = useState(false);
  const [noteLen, setNoteLenState] = useState(readLen);
  const setNoteLen = (n: number) => {
    setNoteLenState(n);
    try { localStorage.setItem(LEN_KEY, String(n)); } catch { /* lasts this visit */ }
  };
  const [lows, setLows] = useState<Record<string, number>>({});
  const [focusBar, setFocusBar] = useState(0);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [modal, setModal] = useState<null | 'kit' | 'builder' | 'clear' | 'beat' | 'words'>(null);
  const [pendingKit, setPendingKit] = useState<string | null>(null);
  const [songList, setSongList] = useState<Song[]>([]);
  const [versions, setVersions] = useState<SongVersion[]>([]);
  const [audioReady, setAudioReady] = useState(engine.started);
  const [toast, showToast, toastAction, hideToast] = useToast();
  const [zoomPref, setZoomPref] = useState<Zoom | null>(readZoom);
  const [editorRef, editorWidth] = useWidth<HTMLElement>();
  const touch = useMemo(() => isTouch(), []);
  // The side panel (key and ideas, or the channel) slides in on narrow screens and sits beside the work on wide ones.
  const [sideOpen, setSideOpen] = useState(false);
  const [deskView, setDeskViewState] = useState<DeskView>(() => readDeskView(profile.producer_level === 'starter' ? 'simple' : 'full'));
  const setDeskView = (v: DeskView) => { setDeskViewState(v); try { localStorage.setItem(DESK_KEY, v); } catch { /* lasts this visit */ } };

  // Listen to the selected track alone. Not saved in the song: mute and solo stay as they were.
  const [alone, setAlone] = useState(false);
  // Tracks with nothing written can be tucked away (a kit brings many instruments; a song uses a few).
  const [hideEmpty, setHideEmptyState] = useState<boolean>(() => { try { return localStorage.getItem('music-studio.hideEmpty') === '1'; } catch { return false; } });
  const setHideEmpty = (on: boolean) => {
    setHideEmptyState(on);
    try { localStorage.setItem('music-studio.hideEmpty', on ? '1' : '0'); } catch { /* the choice lasts this visit */ }
  };
  // The musician's mixer takes the editor's place while it is open.
  const [board, setBoard] = useState(false);
  const [sounds, setSounds] = useState<CustomSound[]>([]);
  // The musician works in two steps: the idea (form, chords, rhythm), then the detail. With an accepted idea, the
  // detail can also play the idea, to compare.
  const [stage, setStage] = useState<'idea' | 'detail'>('detail');
  const [hear, setHear] = useState<'detail' | 'idea'>('detail');
  const [ideaPlace, setIdeaPlace] = useState<Place | null>(null);
  const [ideaWrite, setIdeaWrite] = useState<{ blockId?: string } | null>(null);
  // A signal chain open in the sound studio's designer, possibly for one track of the song (the producer's version).
  // The studio's version being made, kept per device: the musician's sound or the producer's.
  // In the studio, the song plays with the sound being tried on its track.
  const [audition, setAudition] = useState<Song | null>(null);
  useEffect(() => { store.listSounds(profile.id).then(setSounds).catch(() => setSounds([])); }, [store, profile.id]);
  useEffect(() => { store.listSongs(profile.id).then(setSongList).catch(() => undefined); }, [store, profile.id, room]);
  // Each room keeps its own tools: leaving the musician closes its mixer and stops recording taps.
  useEffect(() => { setBoard(false); setSideOpen(false); if (room !== 'musician') setRec(false); }, [room]);

  /* Song form: one part in view (and on repeat), mark mode, where play starts, what the grid shows. */
  const [focusId, setFocusId] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [sel, setSel] = useState<MarkSel>({ a: null, b: null });
  const [cursorBar, setCursorBar] = useState(0);
  const [onScreen, setOnScreen] = useState({ bar: 0, bars: 8 });
  const [jump, setJump] = useState<Jump>({ step: 0, n: 0 });
  const jumpTo = useCallback((step: number) => setJump((j) => ({ step, n: j.n + 1 })), []);
  const playFrom = useRef(0);
  const onScreenRef = useRef(onScreen);
  const onFirstBar = useCallback((bar: number, bars: number) => { onScreenRef.current = { bar, bars }; setOnScreen({ bar, bars }); }, []);

  // Full screen: the grid takes the whole width; the browser goes full screen too where it allows it.
  const [wide, setWide] = useState(false);
  const enteredFs = useRef(false);
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement && enteredFs.current) { enteredFs.current = false; setWide(false); }
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const toggleWide = () => {
    const next = !wide;
    setWide(next);
    const root = document.documentElement;
    if (next && typeof root.requestFullscreen === 'function' && !document.fullscreenElement) {
      root.requestFullscreen().then(() => { enteredFs.current = true; }).catch(() => undefined);
    } else if (!next && document.fullscreenElement) {
      enteredFs.current = false;
      document.exitFullscreen().catch(() => undefined);
    }
  };

  /** One sound per track: a song from before with two versions of a sound keeps the one that plays, the other is saved. */
  const settle = async (s: Song): Promise<Song> => {
    const folded = C.foldVersions(s, profile.id);
    if (!folded.sounds.length) return folded.song;
    for (const x of folded.sounds) await store.saveSound(x);
    setSounds(await store.listSounds(profile.id));
    return folded.song;
  };

  /* ---------- load the last song, or start one */
  useEffect(() => {
    let alive = true;
    (async () => {
      const lastId = await store.getMeta<string>(`last_song:${profile.id}`);
      let s = lastId ? await store.getSong(lastId) : undefined;
      if (!s || s.status !== 'active') s = (await store.listSongs(profile.id))[0];
      if (!s) {
        s = newSong(profile.id, t(profile.id === 'guest' ? 'guestJam' : 'firstSong', langRef.current), 2, langRef.current);
        await store.saveSong(s);
      }
      s = await settle(normalizeSong(s));
      if (!alive) return;
      songRef.current = s;
      setSong(s);
      setStage(stageFor(s));
      setSelected(s.tracks[0]?.id ?? null);
      await store.setMeta(`last_song:${profile.id}`, s.id);
      setIdeas(await store.listIdeas(s.id));
      setVersions(await store.listVersions(s.id));
      setSongList(await store.listSongs(profile.id));
    })();
    return () => { alive = false; };
  }, [store, profile.id]);

  /* ---------- engine follows the song; autosave a moment after each change */
  const ideaSong = useMemo(() => (song?.sketch?.order.length ? SK.renderIdea(song, lang) : null), [song, lang]);
  /** The detail sounds exactly like the idea (just accepted, nothing changed since): comparing them shows nothing. */
  const sameAsIdea = useMemo(() => {
    if (!song || !ideaSong || !song.sketch?.accepted_at) return false;
    const body = (x: unknown) => JSON.stringify(x, (k, v) => (k === 'id' || k === 'updated_at' ? undefined : v));
    return ideaSong.tracks.length === song.tracks.length && ideaSong.tracks.every((it) => {
      const st = song.tracks.find((x) => x.id === it.id);
      return !!st && st.instrument?.key === it.instrument?.key && body(st.clips[0]?.content) === body(it.clips[0]?.content);
    });
  }, [song, ideaSong]);
  const playIdea = room === 'musician' && !!ideaSong && (stage === 'idea' || (hear === 'idea' && !sameAsIdea));
  useEffect(() => {
    const target = room === 'sounds' && audition ? audition : playIdea ? ideaSong : song;
    if (target) engine.setSong(target);
  }, [song, ideaSong, playIdea, room, audition]);
  useEffect(() => {
    if (!song) return;
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      store.saveSong(song).then(() => setSaveState('saved'));
    }, 500);
    return () => window.clearTimeout(timer);
  }, [song, store]);

  useEffect(() => engine.onStep((s) => {
    stepRef.current = s;
    setStep(s);
    if (s >= 0 && s % 16 === 0) setFocusBar(Math.floor(s / 16));
  }), []);

  useEffect(() => () => engine.stop(), []);

  /* ---------- commands with undo (no side effects inside state updaters) */
  const [hist, setHist] = useState({ past: 0, future: 0 });
  const commit = useCallback((next: Song) => {
    songRef.current = next;
    setSong(next);
    setHist({ past: past.current.length, future: future.current.length });
  }, []);
  // Turning one knob or fader is one step to undo, however many small moves it took.
  const lastGroup = useRef<{ key: string; at: number } | null>(null);
  const apply = useCallback((fn: (s: Song) => Song, group?: string) => {
    const prev = songRef.current;
    if (!prev) return;
    const next = fn(prev);
    if (next === prev) return;
    const at = performance.now();
    const same = !!group && lastGroup.current?.key === group && at - lastGroup.current.at < 1500;
    if (!same) {
      past.current.push(prev);
      if (past.current.length > 100) past.current.shift();
    }
    lastGroup.current = group ? { key: group, at } : null;
    future.current = [];
    commit(next);
  }, [commit]);
  const undo = useCallback(() => {
    lastGroup.current = null;
    const prev = past.current.pop();
    if (!prev || !songRef.current) return;
    future.current.push(songRef.current);
    commit(prev);
  }, [commit]);
  const redo = useCallback(() => {
    lastGroup.current = null;
    const next = future.current.pop();
    if (!next || !songRef.current) return;
    past.current.push(songRef.current);
    commit(next);
  }, [commit]);

  // Repeat at the end, or play once and stop there; remembered on this device.
  const [loop, setLoop] = useState<boolean>(() => { try { return localStorage.getItem('music-studio.loop') !== '0'; } catch { return true; } });
  const loopRef = useRef(loop);
  const pickLoop = (on: boolean) => {
    setLoop(on);
    loopRef.current = on;
    try { localStorage.setItem('music-studio.loop', on ? '1' : '0'); } catch { /* the choice lasts this visit */ }
    // Already playing: the change counts from the next time it reaches the end.
    engine.setOnce(!on);
  };
  useEffect(() => engine.onEnded(() => setPlaying(false)), []);
  /* ---------- recorded audio: takes over the song, kept in the store; the engine decodes them once */
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [, setBufTick] = useState(0);
  useEffect(() => { store.listRecordings(profile.id).then(setRecordings).catch(() => undefined); }, [store, profile.id]);
  const audioIds = song ? [...song.tracks.flatMap((x) => x.clips.filter((c) => c.kind === 'audio' && c.recording_id).map((c) => c.recording_id!)), ...SM.samplerRecordings(song)] : [];
  const audioKey = audioIds.join();
  useEffect(() => {
    let live = true;
    (async () => {
      for (const id of audioKey ? audioKey.split(',') : []) {
        if (engine.hasRecording(id)) continue;
        const blob = await store.getRecordingAudio(id).catch(() => undefined);
        if (blob && (await engine.addRecording(id, blob)) && live) setBufTick((n) => n + 1);
      }
    })();
    return () => { live = false; };
  }, [audioKey, store]);
  const [voiceRec, setVoiceRec] = useState<VoiceRec>(null);
  const voiceRef = useRef<{ mic: ActiveRecording | null; trackId: string; fromStep: number; tRec: number; cancelled: boolean; timers: number[] } | null>(null);
  const saveTake = async (trackId: string, blob: Blob, durationMs: number, sampleRate: number, source: Recording['source'], startTick: number, offsetMs: number, warpBpm: number | null = null) => {
    if (!song) return;
    const r: Recording = {
      id: crypto.randomUUID(), profile_id: profile.id, song_id: song.id, storage_path: `takes/${trackId}/${Date.now()}`,
      mime_type: blob.type || 'audio/wav', sample_rate: sampleRate, channels: 1, duration_ms: durationMs, bytes: blob.size, source, origin: 'person',
      created_at: new Date().toISOString(),
    };
    await store.saveRecording(r, blob);
    await engine.addRecording(r.id, blob);
    setRecordings((list) => [r, ...list]);
    apply((x) => AU.addTake(x, trackId, r.id, durationMs, startTick, offsetMs, by, warpBpm));
  };
  /** Warp: a take follows the song's tempo, from the tempo it was played at. */
  const takeLength = (c: Clip): number => {
    const cont = c.content as AudioContent;
    const fromBuffer = c.recording_id ? Math.round((engine.recordingBuffer(c.recording_id)?.duration ?? 0) * 1000) : 0;
    return cont.dur_ms ?? (fromBuffer || (recordings.find((r) => r.id === c.recording_id)?.duration_ms ?? 0));
  };
  const warpTake = (trackId: string, c: Clip, bpm: number | null) => {
    const ms = takeLength(c);
    if (!ms) return;
    apply((x) => AU.setWarp(x, trackId, c.id, bpm, ms, by), `warp:${c.id}`);
  };
  const detectWarp = (trackId: string, c: Clip) => {
    const buf = c.recording_id ? engine.recordingBuffer(c.recording_id) : undefined;
    const found = buf ? detectTempo(buf.getChannelData(0), buf.sampleRate) : null;
    if (!found) {
      // No steady beat (a voice, a pad): it follows from the song's tempo now; the number can be changed.
      const bpm = (c.content as AudioContent).warp?.bpm ?? songRef.current?.tempo_bpm ?? 90;
      warpTake(trackId, c, bpm);
      showToast(t('warpNone', lang, { bpm }));
      return;
    }
    warpTake(trackId, c, found.bpm);
    showToast(t('warpFound', lang, { bpm: found.bpm }));
  };
  const audioTrackFor = (): string | null => {
    const cur = songRef.current;
    if (!cur) return null;
    const sel = cur.tracks.find((x) => x.id === selected);
    if (sel?.kind === 'audio') return sel.id;
    const r = AU.addAudioTrack(cur, t('voiceTrack', lang), by);
    apply(() => r.song);
    setSelected(r.trackId);
    return r.trackId;
  };
  const finishVoice = async () => {
    const v = voiceRef.current;
    if (!v || !v.mic) return;
    voiceRef.current = null;
    v.timers.forEach((id) => window.clearTimeout(id));
    const mic = v.mic;
    const played = engine.firstStepTime;
    engine.stop();
    setPlaying(false);
    setVoiceRec({ phase: 'saving' });
    try {
      const take = await mic.stop();
      if (v.cancelled || played === null) { setVoiceRec(null); return; }
      const raw = (engine.rawContext() as AudioContext & { outputLatency?: number });
      const latencyMs = ((raw.outputLatency ?? 0) + (raw.baseLatency ?? 0)) * 1000;
      const offsetMs = (played - v.tRec) * 1000 + latencyMs;
      if (take.durationMs <= offsetMs + 200) { setVoiceRec(null); showToast(t('recTooShort', lang)); return; }
      await saveTake(v.trackId, take.wav, take.durationMs, take.sampleRate, 'mic', v.fromStep * STEP_TICKS, offsetMs, songRef.current?.tempo_bpm ?? null);
      showToast(take.peak < 0.02 ? t('recQuiet', lang) : t('recSaved', lang));
    } catch { showToast(t('recFailed', lang)); }
    setVoiceRec(null);
  };
  const startVoice = async () => {
    if (!song || voiceRef.current) return;
    if (engine.playing) { engine.stop(); setPlaying(false); }
    const ok = await engine.start();
    if (!ok) { showToast(t('soundBlocked', lang)); return; }
    const trackId = audioTrackFor();
    if (!trackId) return;
    const fromStep = Math.min(cursorBar, bars - 1) * 16;
    let mic: ActiveRecording;
    try { mic = await startRecording(false); } catch { showToast(t('micBlocked', lang)); return; }
    const raw = engine.rawContext();
    const tRec = raw.currentTime;
    const beat = 60 / song.tempo_bpm;
    const t0 = raw.currentTime + 0.25;
    const v = { mic, trackId, fromStep, tRec, cancelled: false, timers: [] as number[] };
    voiceRef.current = v;
    engine.countIn(t0, 4, beat);
    for (let i = 0; i < 4; i++) v.timers.push(window.setTimeout(() => setVoiceRec({ phase: 'count', beat: 4 - i }), Math.max(0, (t0 + i * beat - raw.currentTime) * 1000)));
    v.timers.push(window.setTimeout(async () => {
      if (voiceRef.current !== v) return;
      await engine.play(fromStep, { once: true });
      setPlaying(true);
      const began = performance.now();
      const tick = () => {
        if (voiceRef.current !== v) return;
        setVoiceRec({ phase: 'rec', seconds: (performance.now() - began) / 1000, level: mic.level() });
        v.timers.push(window.setTimeout(tick, 120));
      };
      tick();
    }, Math.max(0, (t0 + 4 * beat - raw.currentTime - 0.06) * 1000)));
  };
  const stopVoice = () => {
    const v = voiceRef.current;
    if (!v) return;
    if (engine.firstStepTime === null || !engine.playing) v.cancelled = true;
    finishVoice();
  };
  useEffect(() => engine.onEnded(() => { if (voiceRef.current) finishVoice(); }));
  const importAudio = async () => {
    const f = await pickFile('audio/*');
    if (!f) return;
    const trackId = audioTrackFor();
    if (!trackId) return;
    try {
      const ok = await engine.start();
      if (!ok) { showToast(t('soundBlocked', lang)); return; }
      const tmp = crypto.randomUUID();
      if (!(await engine.addRecording(tmp, f))) { showToast(t('recFailed', lang)); return; }
      const buf = engine.recordingBuffer(tmp)!;
      // A steady beat: the take follows the song's tempo, its first beat on the bar.
      const found = detectTempo(buf.getChannelData(0), buf.sampleRate);
      await saveTake(trackId, f, Math.round(buf.duration * 1000), buf.sampleRate, 'import', Math.min(cursorBar, bars - 1) * BAR_TICKS, found?.firstBeatMs ?? 0, found?.bpm ?? null);
      showToast(found ? t('recImportedWarp', lang, { bpm: found.bpm }) : t('recImported', lang));
    } catch { showToast(t('recFailed', lang)); }
  };
  /* ---------- the sampler: one of your recordings, cut into slices that play as pads and grid rows */
  const [sampleRec, setSampleRec] = useState<SampleRec>(null);
  const sampleRef = useRef<{ mic: ActiveRecording; trackId: string; timer: number } | null>(null);
  const bufferOf = async (id: string): Promise<AudioBuffer | undefined> => {
    if (!engine.hasRecording(id)) {
      const blob = await store.getRecordingAudio(id).catch(() => undefined);
      if (blob) await engine.addRecording(id, blob);
    }
    return engine.recordingBuffer(id);
  };
  const chopsFor = (buf: AudioBuffer, how: 'hits' | 4 | 8 | 16): Slice[] => {
    const ms = buf.duration * 1000;
    if (how !== 'hits') return SM.chopEven(ms, how);
    const on = SM.detectOnsets(buf.getChannelData(0), buf.sampleRate);
    if (on.length < 2) { showToast(t('smpNoHits', lang)); return SM.chopEven(ms, 8); }
    return SM.chopAtOnsets(on, ms);
  };
  const loadSample = async (trackId: string, r: Recording) => {
    const ok = await engine.start();
    if (!ok) { showToast(t('soundBlocked', lang)); return; }
    const buf = await bufferOf(r.id);
    if (!buf) { showToast(t('recFailed', lang)); return; }
    const slices = chopsFor(buf, 'hits');
    apply((x) => SM.loadSource(x, trackId, r.id, buf.duration * 1000, slices, by));
    setBufTick((n) => n + 1);
    showToast(t('smpLoaded', lang, { n: slices.length }));
  };
  const saveSample = async (trackId: string, blob: Blob, durationMs: number, sampleRate: number, source: Recording['source']) => {
    if (!song) return;
    const r: Recording = {
      id: crypto.randomUUID(), profile_id: profile.id, song_id: song.id, storage_path: `samples/${trackId}/${Date.now()}`,
      mime_type: blob.type || 'audio/wav', sample_rate: sampleRate, channels: 1, duration_ms: durationMs, bytes: blob.size, source, origin: 'person',
      created_at: new Date().toISOString(),
    };
    await store.saveRecording(r, blob);
    await engine.addRecording(r.id, blob);
    setRecordings((list) => [r, ...list]);
    await loadSample(trackId, r);
  };
  const recordSample = async (trackId: string) => {
    if (sampleRef.current) return;
    if (engine.playing) { engine.stop(); setPlaying(false); }
    const ok = await engine.start();
    if (!ok) { showToast(t('soundBlocked', lang)); return; }
    let mic: ActiveRecording;
    try { mic = await startRecording(false); } catch { showToast(t('micBlocked', lang)); return; }
    const began = performance.now();
    const v = { mic, trackId, timer: 0 };
    sampleRef.current = v;
    const tick = () => {
      if (sampleRef.current !== v) return;
      const seconds = (performance.now() - began) / 1000;
      setSampleRec({ phase: 'rec', seconds, level: mic.level() });
      // A sample is short: it stops by itself after 30 seconds.
      if (seconds >= 30) { void stopSample(); return; }
      v.timer = window.setTimeout(tick, 100);
    };
    tick();
  };
  const stopSample = async () => {
    const v = sampleRef.current;
    if (!v) return;
    sampleRef.current = null;
    window.clearTimeout(v.timer);
    setSampleRec({ phase: 'saving' });
    try {
      const take = await v.mic.stop();
      if (take.durationMs < 150) showToast(t('recTooShort', lang));
      else await saveSample(v.trackId, take.wav, take.durationMs, take.sampleRate, 'mic');
    } catch { showToast(t('recFailed', lang)); }
    setSampleRec(null);
  };
  const importSample = async (trackId: string) => {
    const f = await pickFile('audio/*');
    if (!f) return;
    try {
      const ok = await engine.start();
      if (!ok) { showToast(t('soundBlocked', lang)); return; }
      const tmp = crypto.randomUUID();
      if (!(await engine.addRecording(tmp, f))) { showToast(t('recFailed', lang)); return; }
      const buf = engine.recordingBuffer(tmp)!;
      await saveSample(trackId, f, Math.round(buf.duration * 1000), buf.sampleRate, 'import');
    } catch { showToast(t('recFailed', lang)); }
  };
  const chopSample = async (trackId: string, how: 'hits' | 4 | 8 | 16) => {
    const tr = songRef.current?.tracks.find((x) => x.id === trackId);
    const id = tr?.sampler?.recording_id;
    const buf = id ? await bufferOf(id) : undefined;
    if (!buf) return;
    const slices = chopsFor(buf, how);
    apply((x) => SM.setSlices(x, trackId, slices, by));
  };
  const addSampler = () => {
    const cur = songRef.current;
    if (!cur) return;
    const r = SM.addSamplerTrack(cur, t('smpTrack', lang), by);
    apply(() => r.song);
    setSelected(r.trackId);
  };

  // The producer works at the desk or on the arrangement; remembered on this device.
  type ProdView = 'desk' | 'arrange' | 'session';
  const [prodView, setProdView] = useState<ProdView>(() => { try { const v = localStorage.getItem('music-studio.prodView'); return v === 'arrange' || v === 'session' ? v : 'desk'; } catch { return 'desk'; } });
  const pickProdView = (v: ProdView) => { if (engine.playing && v !== prodView && (v === 'session' || prodView === 'session')) { engine.stop(); setPlaying(false); } setProdView(v); try { localStorage.setItem('music-studio.prodView', v); } catch { /* lasts this visit */ } };
  // A click on every beat; remembered on this device and never part of an export.
  const [metro, setMetro] = useState<boolean>(() => { try { return localStorage.getItem('music-studio.metronome') === '1'; } catch { return false; } });
  useEffect(() => { engine.setMetronome(metro); }, [metro]);
  const pickMetro = (on: boolean) => { setMetro(on); try { localStorage.setItem('music-studio.metronome', on ? '1' : '0'); } catch { /* lasts this visit */ } };
  // The song as audio: a WAV to download, or straight into the DJ booth's library.
  const [wavBusy, setWavBusy] = useState<number | null>(null);
  const renderSong = async () => {
    setPlaying(false);
    setWavBusy(0);
    const r = await engine.renderWav((f) => setWavBusy(f)).catch(() => null);
    setWavBusy(null);
    if (!r) showToast(t('wavFailed', lang));
    return r;
  };
  const exportWav = async () => {
    const r = await renderSong();
    if (!r || !song) return;
    downloadBlob(`${slug(song.title)}.wav`, r.wav);
    showToast(t('wavDone', lang, { s: Math.round(r.seconds) }));
  };
  /** Stems: one WAV per track plus the room and echo returns, all lined up, in one ZIP. */
  const exportStems = async () => {
    if (!song) return;
    setPlaying(false);
    setWavBusy(0);
    const names: Record<string, string> = { __room: t('stemRoom', lang), __echo: t('stemEcho', lang) };
    song.tracks.forEach((tr, i) => { names[tr.id] = `${String(i + 1).padStart(2, '0')} ${tr.name}`; });
    names.__room = `${String(song.tracks.length + 1).padStart(2, '0')} ${names.__room}`;
    names.__echo = `${String(song.tracks.length + 2).padStart(2, '0')} ${names.__echo}`;
    const stems = await engine.renderStems(names, (f) => setWavBusy(f)).catch(() => null);
    setWavBusy(null);
    if (!stems) { showToast(t('wavFailed', lang)); return; }
    const used = new Set<string>();
    const zip = zipStore(stems.map((x) => {
      let n = `${safeName(x.name)}.wav`;
      for (let k = 2; used.has(n); k++) n = `${safeName(x.name)} ${k}.wav`;
      used.add(n);
      return { name: n, data: x.wav };
    }));
    downloadBlob(`${slug(song.title)}-stems.zip`, new Blob([zip], { type: 'application/zip' }));
    showToast(t('stemsDone', lang, { n: stems.length, bpm: song.tempo_bpm }));
  };
  /** The notes as a MIDI file, to open in another studio. */
  const exportMidi = () => {
    if (!song) return;
    downloadBlob(`${slug(song.title)}.mid`, new Blob([songToMidi(song)], { type: 'audio/midi' }));
    showToast(t('midiExported', lang));
  };
  const sendSongToCabina = async () => {
    const r = await renderSong();
    if (!r || !song) return;
    try {
      await sendToCabina(r.wav, `${slug(song.title)}.wav`, { title: song.title, artist: profile.name, bpm: song.tempo_bpm, cam: camelotOf(song.key_tonic, song.key_mode), dur: r.seconds });
      showToast(t('cabinaSent', lang, { title: song.title }), { label: t('openCabina', lang), run: () => { window.location.href = 'cabina/'; } });
    } catch { showToast(t('cabinaFailed', lang)); }
  };
  // A Session take: recorded live, saved as a WAV or sent to the DJ booth.
  const saveSessionTake = (r: { wav: Blob; seconds: number }) => {
    if (!song) return;
    downloadBlob(`${slug(song.title)}-session.wav`, r.wav);
    showToast(t('wavDone', lang, { s: Math.round(r.seconds) }));
  };
  const sendTake = async (r: { wav: Blob; seconds: number }) => {
    if (!song) return;
    const title = t('sesTakeTitle', lang, { title: song.title });
    try {
      await sendToCabina(r.wav, `${slug(song.title)}-session-${Date.now()}.wav`, { title, artist: profile.name, bpm: song.tempo_bpm, cam: camelotOf(song.key_tonic, song.key_mode), dur: r.seconds });
      showToast(t('cabinaSent', lang, { title }), { label: t('openCabina', lang), run: () => { window.location.href = 'cabina/'; } });
    } catch { showToast(t('cabinaFailed', lang)); }
  };
  const togglePlay = useCallback(async () => {
    if (engine.playing) {
      engine.stop();
      setPlaying(false);
    } else {
      const ok = await engine.play(playFrom.current, { once: !loopRef.current });
      setAudioReady(true);
      setPlaying(true);
      if (!ok) showToast(t('soundBlocked', lang));
    }
  }, [lang, showToast]);
  // The hub does not play the song: it stops on the way in. The studio keeps it playing, to try sounds in it.
  useEffect(() => { if ((room === 'hub' || room === 'store') && engine.playing) { engine.stop(); setPlaying(false); } }, [room]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' && (room === 'musician' || room === 'producer')) { e.preventDefault(); togglePlay(); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, undo, redo, room]);

  /* ---------- stable handlers for the memoized grids */
  const selRef = useRef(selected);
  useLayoutEffect(() => { selRef.current = selected; }, [selected]);
  const markRef = useRef(false);
  const barTapRef = useRef<(bar: number) => void>(() => undefined);
  const onToggleHit = useCallback((row: number, s: number) => {
    if (markRef.current) { barTapRef.current(Math.floor(s / 16)); return; }
    apply((x) => C.toggleHit(x, selRef.current!, row, s, by));
  }, [apply, by]);
  const onPreviewDrum = useCallback((key: string) => { engine.previewDrum(selRef.current!, key); }, []);
  const lenRef = useRef(noteLen);
  useLayoutEffect(() => { lenRef.current = noteLen; }, [noteLen]);
  const onToggleNote = useCallback((midi: number, s: number) => {
    if (markRef.current) { barTapRef.current(Math.floor(s / 16)); return; }
    apply((x) => C.toggleNote(x, selRef.current!, midi, s, lenRef.current, by));
    setFocusBar(Math.floor(s / 16));
  }, [apply, by]);
  const onPreviewNote = useCallback((midi: number) => { engine.previewNote(selRef.current!, midi); }, []);
  // A long note drawn by holding and dragging: written, then heard once at its full length.
  const onSpanNote = useCallback((midi: number, from: number, len: number) => {
    apply((x) => C.setNoteSpan(x, selRef.current!, midi, from, len, by));
    setFocusBar(Math.floor(from / 16));
    const bpm = songRef.current?.tempo_bpm ?? 90;
    engine.previewNotes(selRef.current!, [{ midi, at: 0, dur: len * (60 / bpm / 4), vel: 0.8 }]);
  }, [apply, by]);

  const track = song?.tracks.find((tr) => tr.id === selected) ?? song?.tracks[0];
  const clipKind = track?.clips[0]?.kind;
  const low = track ? lows[track.id] ?? lowOf(track.instrument?.key ?? '') : 60;

  // A sound that could not be built is named, so it can be fixed; the rest of the song keeps playing.
  useEffect(() => engine.onRestart(() => setPlaying(false)), []);
  useEffect(() => engine.onProblem((name, error) => {
    if (name === 'audio') { setPlaying(false); showToast(t('audioRebuilt', lang)); return; }
    showToast(t('soundProblem', lang, { track: name, error }));
  }), [lang, showToast]);

  const startAudio = async () => {
    const ok = await engine.start();
    setAudioReady(true);
    if (ok) engine.previewClick();
    else showToast(`${t('soundBlocked', lang)} (${engine.latencyInfo().state})`);
  };

  /* ---------- live input */
  const padHit = (row: number, soundKey: string) => {
    if (!track) return;
    engine.previewDrum(track.id, soundKey);
    setAudioReady(true);
    if (rec && engine.playing && stepRef.current >= 0) apply((x) => C.addHit(x, track.id, row, stepRef.current, by));
  };
  const keyPlay = (midi: number) => {
    if (!track) return;
    engine.previewNote(track.id, midi);
    setAudioReady(true);
    if (rec && engine.playing && stepRef.current >= 0) apply((x) => C.addNote(x, track.id, midi, stepRef.current, noteLen, by));
  };

  /* ---------- MIDI in (Chrome on the laptop): a keyboard or e-drums play the selected track, and record like the pads */
  const midiSupported = typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
  const [midiOn, setMidiOn] = useState(false);
  const [midiName, setMidiName] = useState<string | null>(null);
  const midiHits = useRef<(note: number, vel: number) => void>(() => {});
  useEffect(() => { midiHits.current = (note: number) => {
    if (!track) return;
    const clip = track.clips[0];
    if (clip?.kind === 'pattern') {
      const rows = (clip.content as PatternContent).rows;
      if (!rows.length) return;
      let i = rows.findIndex((r, k) => gmDrum(r.sound.key, k) === note);
      if (i < 0) i = (((note - 36) % rows.length) + rows.length) % rows.length;
      padHit(i, rows[i].sound.key);
    } else if (track.kind !== 'audio') keyPlay(note);
  }; });
  useEffect(() => {
    if (!midiOn || !midiSupported) return;
    let access: MIDIAccess | null = null;
    let gone = false;
    const onMsg = (e: MIDIMessageEvent) => {
      const d = e.data;
      if (!d || d.length < 3) return;
      if ((d[0] & 0xf0) === 0x90 && d[2] > 0) midiHits.current(d[1], d[2] / 127);
    };
    const bind = () => {
      if (!access) return;
      const names: string[] = [];
      access.inputs.forEach((inp) => { inp.onmidimessage = onMsg; names.push(inp.name ?? 'MIDI'); });
      setMidiName(names.length ? names.join(', ') : null);
    };
    navigator.requestMIDIAccess().then((a) => {
      if (gone) return;
      access = a;
      bind();
      a.onstatechange = bind;
    }).catch(() => { setMidiOn(false); showToast(t('midiBlocked', lang)); });
    return () => {
      gone = true;
      if (access) { access.inputs.forEach((inp) => { inp.onmidimessage = null; }); access.onstatechange = null; }
      setMidiName(null);
    };
  }, [midiOn, midiSupported]);

  /* ---------- songs */
  const refreshSongs = async () => setSongList(await store.listSongs(profile.id));
  const switchTo = async (raw: Song) => {
    const s = await settle(normalizeSong(raw));
    engine.stop();
    setPlaying(false);
    past.current = [];
    future.current = [];
    setFocusId(null);
    setMarking(false);
    setSel({ a: null, b: null });
    setCursorBar(0);
    commit(s);
    setStage(stageFor(s));
    setHear('detail');
    setIdeaPlace(null);
    setSelected(s.tracks[0]?.id ?? null);
    setFocusBar(0);
    await store.setMeta(`last_song:${profile.id}`, s.id);
    setIdeas(await store.listIdeas(s.id));
    setVersions(await store.listVersions(s.id));
    await refreshSongs();
  };
  const createSong = async () => {
    const count = (await store.listSongs(profile.id)).length;
    const s = newSong(profile.id, t('songN', lang, { n: count + 1 }), 2, lang, song?.kit_key ?? profile.last_kit ?? DEFAULT_KIT, profile.starred ?? [], false);
    await store.saveSong(s);
    await switchTo(s);
  };

  /* ---------- kits by genre and the custom kit */
  const starred = profile.starred ?? [];
  const currentKit = song?.kit_key ?? DEFAULT_KIT;
  const isStarred = (key: string | undefined, role: Role) => !!key && starred.some((x) => x.key === key && x.role === role && !x.sound);
  const toggleStar = (key: string, role: Role) => {
    const next: StarredInstrument[] = isStarred(key, role) ? starred.filter((x) => !(x.key === key && x.role === role && !x.sound)) : [...starred, { key, role }];
    onProfile({ ...profile, starred: next, updated_at: new Date().toISOString() });
  };
  const pickKit = (key: string) => {
    if (key === CUSTOM_KIT) { setModal('builder'); return; }
    if (key === currentKit) return;
    setPendingKit(key);
    setModal('kit');
  };
  const closeBuilder = () => { engine.disposePreviews(); setModal(null); };
  const rememberKit = (key: string) => {
    if (profile.last_kit !== key) onProfile({ ...profile, last_kit: key, updated_at: new Date().toISOString() });
  };
  const keepNotesIn = (key: string) => {
    const selectedRole = track ? roleOf(track) : null;
    apply((x) => C.switchKit(x, key, slotsFor(key, starred), lang, by));
    const next = songRef.current;
    if (next && !next.tracks.some((tr) => tr.id === selected)) setSelected(next.tracks.find((tr) => roleOf(tr) === selectedRole)?.id ?? next.tracks[0]?.id ?? null);
    rememberKit(key);
    setModal(null);
    setPendingKit(null);
    showToast(t('kitSwitched', lang, { kit: kitName(key, lang) }));
  };
  const startBlankIn = async (key: string) => {
    const count = (await store.listSongs(profile.id)).length;
    const s = newSong(profile.id, t('songN', lang, { n: count + 1 }), song ? loopBars(song) : 2, lang, key, starred, false);
    await store.saveSong(s);
    rememberKit(key);
    setPendingKit(null);
    await switchTo(s);
    showToast(t('kitSwitched', lang, { kit: kitName(key, lang) }));
  };
  // In the custom kit, stars changed since the song was built: offer to rebuild it.
  const customStale = currentKit === CUSTOM_KIT && !!song && starred.length > 0 &&
    !sameSlots(slotsFor(CUSTOM_KIT, starred), song.tracks.filter((tr) => tr.instrument).map((tr) => ({ role: roleOf(tr), instrument: tr.instrument!.key })));
  const exportSong = () => {
    if (!song) return;
    downloadText(`${slug(song.title)}${SONG_FILE_EXT}`, exportSongFile(song));
  };
  const importSong = async () => {
    const file = await pickFile('.json,application/json');
    if (!file) return;
    const parsed = parseSongFile(await file.text());
    if (!parsed.ok) { showToast(parsed.errors[0]); return; }
    const exists = await store.getSong(parsed.value.id);
    const s = exists ? withFreshIds(parsed.value, profile.id) : { ...parsed.value, owner_profile_id: profile.id };
    await store.saveSong(s);
    await switchTo(s);
    showToast(t('imported', lang, { title: s.title }));
  };
  const saveVersion = async () => {
    if (!song) return;
    const v = await store.saveVersion(song, null, by);
    setVersions(await store.listVersions(song.id));
    showToast(t('versionSaved', lang, { n: v.version_no }));
  };

  /* ---------- ideas */
  const importIdeas = async () => {
    if (!song) return;
    const file = await pickFile('.json,application/json');
    if (!file) return;
    const parsed = parseIdeasFile(await file.text(), song.id, by);
    if (!parsed.ok) { showToast(t('ideaRefused', lang, { error: parsed.errors[0] })); return; }
    for (const i of parsed.value) await store.saveIdea(i);
    setIdeas(await store.listIdeas(song.id));
    showToast(tn('ideasReadyOne', 'ideasReadyMany', parsed.value.length, lang));
  };
  const listenIdea = (idea: Idea) => {
    if (!song) return;
    const sec = (ticks: number) => (ticks / PPQ) * (60 / song.tempo_bpm);
    const p = idea.payload as Record<string, unknown>;
    if (Array.isArray(p.notes)) {
      const target = song.tracks.find((tr) => tr.instrument?.key === idea.target_instrument?.key && tr.clips[0].kind === 'notes')
        ?? song.tracks.find((tr) => tr.clips[0].kind === 'notes');
      if (target) engine.previewNotes(target.id, (p as unknown as NotesContent).notes.map((n) => ({ midi: n.midi, at: sec(n.tick), dur: sec(n.dur), vel: n.vel ?? 0.8 })));
    } else if (Array.isArray(p.rows)) {
      const target = song.tracks.find((tr) => tr.kind === 'drums');
      if (target) engine.previewHits(target.id, (p as unknown as PatternContent).rows.flatMap((r) => r.hits.map((h) => ({ soundKey: r.sound.key, at: sec(h.step * STEP_TICKS), vel: h.vel ?? 1 }))));
    } else if (Array.isArray(p.chords)) {
      const target = song.tracks.find((tr) => tr.clips[0].kind === 'chords');
      const triads = diatonicTriads(songKey(song));
      if (target) engine.previewNotes(target.id, (p as unknown as ChordsContent).chords.flatMap((c) =>
        triads[c.degree] ? chordMidi(triads[c.degree], 52).map((m) => ({ midi: m, at: sec(c.tick), dur: sec(c.dur), vel: 0.6 })) : []));
    }
  };
  const decide = async (idea: Idea, status: 'accepted' | 'dismissed') => {
    const updated = { ...idea, status, decided_by: by, decided_at: new Date().toISOString() };
    await store.saveIdea(updated);
    setIdeas((list) => list.map((i) => (i.id === idea.id ? updated : i)));
  };
  const keepIdea = async (idea: Idea, trackId: string) => {
    apply((x) => C.keepIdea(x, idea, trackId, by));
    await decide(idea, 'accepted');
    setSelected(trackId);
    showToast(t('keptIdea', lang, { title: idea.title }));
  };

  const copyHelp = async () => {
    try {
      await navigator.clipboard.writeText(CLAUDE_INSTRUCTIONS);
      showToast(t('copiedFormat', lang));
    } catch {
      downloadText('claude-idea-format.txt', CLAUDE_INSTRUCTIONS, 'text/plain');
    }
  };

  const bars = song ? loopBars(song) : 2;
  const songTotal = song ? songSteps(song) : 32;
  const focusSection = song?.sections.find((x) => x.id === focusId) ?? null;
  const fStart = focusSection?.start_tick ?? -1;
  const fLen = focusSection?.length_ticks ?? 0;
  const view: View = useMemo(() => (fStart >= 0 && fLen > 0
    ? { start: fStart / STEP_TICKS, length: fLen / STEP_TICKS }
    : { start: 0, length: songTotal }), [fStart, fLen, songTotal]);
  const focused = fStart >= 0;
  const inIdea = room === 'musician' && stage === 'idea';
  useEffect(() => {
    if (inIdea) engine.setRange(ideaPlace ? { start: ideaPlace.startBar * 16, length: ideaPlace.bars * 16 } : null);
    else engine.setRange(focused && !playIdea ? view : null);
  }, [focused, view, inIdea, ideaPlace, playIdea]);
  useEffect(() => () => engine.setRange(null), []);
  useEffect(() => { if (focusId && song && !song.sections.some((x) => x.id === focusId)) setFocusId(null); }, [focusId, song]);
  useEffect(() => { if (cursorBar > bars - 1) setCursorBar(Math.max(0, bars - 1)); }, [cursorBar, bars]);
  useLayoutEffect(() => {
    playFrom.current = inIdea ? (ideaPlace ? ideaPlace.startBar * 16 : 0) : focused ? view.start : Math.min(cursorBar, bars - 1) * 16;
  }, [focused, view, cursorBar, bars, inIdea, ideaPlace]);
  useLayoutEffect(() => { markRef.current = marking; }, [marking]);
  // Changing track keeps the same bars in view.
  useEffect(() => { jumpTo(onScreenRef.current.bar * 16); }, [selected, jumpTo]);

  const onBarTap = useCallback((bar: number) => {
    if (markRef.current) {
      setSel((cur) => (cur.a === null || cur.b !== null ? { a: bar, b: null } : { a: cur.a, b: bar }));
      return;
    }
    setCursorBar(bar);
    if (engine.playing) engine.seek(bar * 16);
  }, []);
  useLayoutEffect(() => { barTapRef.current = onBarTap; }, [onBarTap]);

  const pickKind = (kind: SectionKind) => {
    if (sel.a === null || sel.b === null || !song) return;
    const lo = Math.min(sel.a, sel.b), hi = Math.max(sel.a, sel.b);
    apply((x) => A.markSection(x, lo, hi, kind, lang, by));
    // The next part starts right after this one.
    setSel({ a: hi + 1 < bars ? hi + 1 : null, b: null });
  };
  const toggleMarking = (on: boolean) => {
    setMarking(on);
    if (on && song) {
      setFocusId(null);
      setSel({ a: A.unmarkedRanges(song)[0]?.from ?? null, b: null });
    } else {
      setSel({ a: null, b: null });
    }
  };
  const focusOn = (id: string | null) => {
    setFocusId(id);
    const sec = song?.sections.find((x) => x.id === id);
    const step = sec ? sec.start_tick / STEP_TICKS : cursorBar * 16;
    jumpTo(step);
    if (engine.playing) engine.seek(step);
  };
  const tryApply = (fn: (x: Song) => Song, ok: () => void) => {
    const cur = songRef.current;
    if (!cur) return;
    const next = fn(cur);
    if (next === cur) { showToast(t('tooLong', lang, { max: A.MAX_BARS })); return; }
    apply(() => next);
    ok();
  };
  const copyPart = (id: string, atBar: number, mode: CopyMode) => {
    const name = song?.sections.find((x) => x.id === id)?.name ?? '';
    tryApply((x) => A.copySection(x, id, atBar, mode, lang, by), () => { showToast(t('copied', lang, { name, bar: atBar + 1 })); });
  };
  const repeatPart = (id: string, times: number, extend: boolean) => {
    const name = song?.sections.find((x) => x.id === id)?.name ?? '';
    tryApply((x) => A.repeatSection(x, id, times, lang, by, extend), () => { showToast(t(times === 1 ? 'repeatedOnce' : 'repeated', lang, { name, n: times })); });
  };
  const deletePartBars = (id: string) => {
    const name = song?.sections.find((x) => x.id === id)?.name ?? '';
    apply((x) => A.deleteSectionBars(x, id, lang, by));
    setFocusId(null);
    showToast(t('barsDeleted', lang, { name }));
  };
  const scrub = (bar: number) => {
    if (focusSection && (bar < fStart / BAR_TICKS || bar >= (fStart + fLen) / BAR_TICKS)) setFocusId(null);
    setCursorBar(bar);
    jumpTo(bar * 16);
    if (engine.playing) engine.seek(bar * 16);
  };

  const zoom: Zoom = zoomPref ?? autoZoom(view.length, editorWidth, touch);
  const frame: GridFrame = {
    view, sections: song?.sections ?? [], marking, sel, cursorBar: focused ? null : cursorBar, jump, onBarTap, onFirstBar,
  };
  const pickZoom = (z: Zoom) => {
    setZoomPref(z);
    try { localStorage.setItem(ZOOM_KEY, z); } catch { /* this browser keeps nothing; the choice lasts the visit */ }
  };
  useEffect(() => { engine.setFocus(alone && track ? track.id : null); }, [alone, track]);
  useEffect(() => () => engine.setFocus(null), []);
  const trackTitle = useMemo(() => (track ? soundName(track.instrument, track.sound, lang) : ''), [track, lang]);

  if (!song || !track) return <div className="home"><p className="muted">{t('loading', lang)}</p></div>;

  /* ---------- the trash: what it clears depends on where you stand */
  const clearScope = focusSection
    ? { from: focusSection.start_tick, to: focusSection.start_tick + focusSection.length_ticks, label: t('clearInPart', lang, { name: focusSection.name, from: A.sectionStartBar(focusSection) + 1, to: A.sectionStartBar(focusSection) + A.sectionBars(focusSection) }) }
    : { from: 0, to: bars * BAR_TICKS, label: t('clearInSong', lang, { n: bars }) };
  const clearCount = C.countWritten(song, track.id, clearScope.from, clearScope.to);
  const clearCountSong = C.countWritten(song, track.id, 0, bars * BAR_TICKS);
  const unit = (n: number) => t(clipKind === 'pattern' ? (n === 1 ? 'nHitsOne' : 'nHits') : clipKind === 'chords' ? (n === 1 ? 'nChordsOne' : 'nChords') : (n === 1 ? 'nNotesOne' : 'nNotes'), lang, { n });

  /* ---------- the parts of the screen */
  const transport = (extra?: React.ReactNode, lead?: React.ReactNode) => (
    <Transport lead={lead} song={inIdea && ideaSong ? ideaSong : song} lang={lang} playing={playing} step={step} cursorBar={inIdea ? (ideaPlace?.startBar ?? 0) : cursorBar}
      rec={room === 'musician' && !inIdea ? rec : undefined} onRec={room === 'musician' && !inIdea ? () => setRec((r) => !r) : undefined}
      loop={loop} onLoop={pickLoop} metronome={metro} onMetronome={pickMetro}
      onPlay={togglePlay} onTempo={(bpm) => apply((x) => C.setTempo(x, bpm, by))} onBars={inIdea ? undefined : (n) => apply((x) => A.setSongBars(x, n, by))}>
      {extra}
      {room === 'musician' && !inIdea && midiSupported && (
        <button type="button" className="btn small-btn ghost tp-midi" aria-pressed={midiOn} onClick={() => setMidiOn((v) => !v)}
          title={midiOn ? (midiName ? t('midiOn', lang, { name: midiName }) : t('midiWaiting', lang)) : t('midiOff', lang)}>
          MIDI{midiOn && <span className={`midi-dot${midiName ? ' on' : ''}`} aria-hidden="true" />}
        </button>
      )}
      <button type="button" className="btn icon side-toggle" aria-pressed={sideOpen} onClick={() => setSideOpen((o) => !o)}
        aria-label={t(room === 'producer' ? 'sideChannel' : 'sideKey', lang)} title={t(room === 'producer' ? 'sideChannel' : 'sideKey', lang)}>
        <Icon name="panel" />
      </button>
    </Transport>
  );

  const structure = (
    <StructureBar song={song} lang={lang} focusId={focusId} marking={marking} sel={sel} compact
      onFocus={focusOn} onMarking={toggleMarking} onPick={pickKind} onClearSel={() => setSel({ a: null, b: null })}
      onRename={(id, name) => apply((x) => A.renameSection(x, id, name, lang, by))}
      onKind={(id, kind) => apply((x) => A.setSectionKind(x, id, kind, lang, by))}
      onCopy={copyPart} onRepeat={repeatPart}
      onUnmark={(id) => { apply((x) => A.removeSection(x, id, lang, by)); setFocusId(null); }}
      onDeleteBars={deletePartBars} />
  );
  const timeline = (firstBar: number, onScreenBars: number) => (
    <SongTimeline song={song} lang={lang} step={step} firstBar={focused ? Math.floor(view.start / 16) : firstBar}
      barsOnScreen={focused ? Math.round(view.length / 16) : onScreenBars} focusId={focusId} cursorBar={cursorBar}
      marking={marking} sel={sel} onBarTap={onBarTap} onScrub={scrub} />
  );
  const desk = (producer: boolean) => (
    <Desk song={song} tracks={shownTracks} extra={emptyToggle} selected={track.id} lang={lang} view={producer ? deskView : 'simple'} showConsole={producer} onSelect={setSelected}
      onStrip={(id, patch) => apply((x) => MX.setStrip(x, id, patch, by), `strip:${id}:${Object.keys(patch).join()}`)}
      onGain={(id, g) => apply((x) => C.setGain(x, id, g, by), `gain:${id}`)}
      onPan={(id, v) => apply((x) => C.setPan(x, id, v, by), `pan:${id}`)}
      onMute={(id) => apply((x) => C.toggleMute(x, id, by))}
      onSolo={(id) => apply((x) => C.toggleSolo(x, id, by))}
      onMix={(patch) => apply((x) => MX.setMix(x, patch, by), `mix:${Object.keys(patch).join()}`)}
      onConsole={(model) => apply((x) => MX.setConsole(x, model, by))}
      onView={setDeskView}
      onGroup={(gid, patch) => apply((x) => MX.setGroup(x, gid, patch, by), `group:${gid}:${Object.keys(patch).join()}`)}
      onUngroup={(gid) => apply((x) => MX.removeGroup(x, gid, by))} />
  );
  const aloneBtn = (
    <button type="button" className="btn alone" aria-pressed={alone} onClick={() => setAlone((a) => !a)}
      aria-label={t('onlyThis', lang)} title={t('onlyThisHint', lang)}>
      <Icon name="headphones" size={18} /> <span className="hide-md">{t('onlyThis', lang)}</span>
    </button>
  );

  // Hidden only while something else is written; the track in front of you always shows.
  const written = new Set(song.tracks.filter((x) => (x.kind === 'audio' ? x.clips.length > 0 : SM.isSampler(x) || C.hasWritten(song, x.id))).map((x) => x.id));
  const unused = written.size ? song.tracks.filter((x) => !written.has(x.id) && x.id !== track.id).length : 0;
  const shownTracks = hideEmpty && unused ? song.tracks.filter((x) => written.has(x.id) || x.id === track.id) : song.tracks;
  const emptyToggle = unused > 0 && (
    <button type="button" className="btn small-btn ghost tracks-filter" aria-pressed={hideEmpty} onClick={() => setHideEmpty(!hideEmpty)}
      title={t(hideEmpty ? 'tracksShowHint' : 'tracksHideHint', lang)}>
      <Icon name={hideEmpty ? 'plus' : 'shrink'} size={14} /> {t(hideEmpty ? 'tracksShowUnused' : 'tracksHideUnused', lang, { n: unused })}
    </button>
  );

  const trackList = (
    <nav className="tracks" aria-label={t('tracks', lang)}>
      <div className="kit-picker">
        <label className="lbl" htmlFor="kit-select">{t('genre', lang)}</label>
        <div className="row" style={{ gap: 6 }}>
          <select id="kit-select" className="field grow" value={currentKit} onChange={(e) => pickKit(e.target.value)}>
            {KITS.map((k) => <option key={k.key} value={k.key}>{k.title[lang]}</option>)}
            <option value={CUSTOM_KIT}>{t('kitCustom', lang)}{starred.length ? ` (★ ${starred.length})` : ''}</option>
          </select>
          <button type="button" className="btn icon" onClick={() => setModal('builder')} aria-label={t('buildKit', lang)} title={t('buildKit', lang)}>
            <Icon name={starred.length ? 'starFill' : 'star'} size={18} />
          </button>
        </div>
        {customStale && (
          <button type="button" className="btn small-btn" onClick={() => { setPendingKit(CUSTOM_KIT); setModal('kit'); }} title={t('updateKitHint', lang)}>
            <Icon name="starFill" size={16} /> {t('updateKit', lang)}
          </button>
        )}
      </div>
      {emptyToggle}
      {shownTracks.map((tr) => (
        <div key={tr.id} className={`row track-line${alone && tr.id !== track.id ? ' quiet' : ''}`} style={{ gap: 4 }}>
          <button type="button" className="track-btn grow" aria-current={tr.id === track.id} onClick={() => setSelected(tr.id)}>
            <TrackBadge track={tr} size="sm" />
            <span className="stack" style={{ gap: 0, minWidth: 0 }}>
              <strong>{tr.name}</strong>
              <span className="small muted ellipsis">{soundName(tr.instrument, tr.sound, lang)}</span>
            </span>
          </button>
          {tr.instrument && !SM.isSampler(tr) && (
            <button type="button" className={`mini star${isStarred(tr.instrument.key, roleOf(tr)) ? ' on' : ''}`}
              aria-pressed={isStarred(tr.instrument.key, roleOf(tr))}
              onClick={() => toggleStar(tr.instrument!.key, roleOf(tr))}
              aria-label={t(isStarred(tr.instrument.key, roleOf(tr)) ? 'unstar' : 'star', lang, { name: catalogTitle(tr.instrument, lang) })}
              title={t(isStarred(tr.instrument.key, roleOf(tr)) ? 'unstar' : 'star', lang, { name: catalogTitle(tr.instrument, lang) })}>
              <Icon name={isStarred(tr.instrument.key, roleOf(tr)) ? 'starFill' : 'star'} size={16} />
            </button>
          )}
          <button type="button" className="mini" aria-pressed={tr.muted} onClick={() => apply((x) => C.toggleMute(x, tr.id, by))} aria-label={t('muteTrack', lang, { name: tr.name })} title={t('muteHint', lang)}>M</button>
        </div>
      ))}
      <button type="button" className="btn small-btn ghost add-audio" onClick={() => { const cur = songRef.current; if (!cur) return; const r = AU.addAudioTrack(cur, t('voiceTrack', lang), by); apply(() => r.song); setSelected(r.trackId); }}>
        <Icon name="mic" size={16} /> {t('addAudioTrack', lang)}
      </button>
      <button type="button" className="btn small-btn ghost add-audio" onClick={addSampler}>
        <Icon name="grid" size={16} /> {t('addSampler', lang)}
      </button>
    </nav>
  );

  const zoomTools = (clipKind === 'pattern' || clipKind === 'notes') && (
    <div className="row grid-view" style={{ gap: 6 }}>
      <div className="seg" aria-label={t('zoom', lang)}>
        {ZOOMS.map((z) => <button key={z} type="button" aria-pressed={zoom === z} onClick={() => pickZoom(z)}>{t(ZOOM_LABEL[z], lang)}</button>)}
      </div>
      <button type="button" className="btn icon" aria-pressed={wide} onClick={toggleWide}
        aria-label={t(wide ? 'exitFullScreen' : 'fullScreen', lang)} title={t(wide ? 'exitFullScreen' : 'fullScreen', lang)}>
        <Icon name={wide ? 'shrink' : 'expand'} />
      </button>
    </div>
  );

  const stageTabs = (
    <div className="seg stage-tabs" aria-label={t('stages', lang)}>
      <button type="button" aria-pressed={stage === 'idea'} onClick={() => { setStage('idea'); setBoard(false); }} title={t('stageIdea1', lang)}><Icon name="bulb" size={16} /> <span className="stage-label">{t('stageIdea1', lang)}</span><span className="stage-short">{t('stageIdea', lang)}</span></button>
      <button type="button" aria-pressed={stage === 'detail'} onClick={() => { setStage('detail'); setIdeaPlace(null); }} title={t('stageDetail2', lang)}><Icon name="music" size={16} /> <span className="stage-label">{t('stageDetail2', lang)}</span><span className="stage-short">{t('stageDetail', lang)}</span></button>
    </div>
  );
  // What plays while the detail is on screen: the detail, or the accepted idea as it was (to compare by ear). Right
  // after accepting they sound the same, so the choice waits until the detail changes.
  const hearToggle = stage === 'detail' && song.sketch?.accepted_at ? (
    <div className="hear-wrap" title={t(sameAsIdea ? 'hearSame' : 'hearIdeaHint', lang)}>
      <Icon name="headphones" size={16} />
      <span className="lbl hear-lbl">{t('hearWhich', lang)}</span>
      <div className="seg small-seg hear-toggle" role="group" aria-label={t('hearWhich', lang)}>
        <button type="button" aria-pressed={hear === 'detail' || sameAsIdea} onClick={() => setHear('detail')}>{t('hearDetail', lang)}</button>
        <button type="button" aria-pressed={hear === 'idea' && !sameAsIdea} disabled={sameAsIdea} onClick={() => { setHear('idea'); showToast(t('hearIdeaNow', lang)); }}>{t('hearIdea', lang)}</button>
      </div>
    </div>
  ) : null;

  const ideaWork = (
    <main className="work idea-work" ref={editorRef}>
      {transport(undefined, stageTabs)}
      <IdeaStage song={song} idea={ideaSong ?? song} lang={lang} playing={playing} step={step} detailDiffers={!sameAsIdea}
        onSketch={(fn) => {
          const cur = songRef.current;
          if (!cur) return;
          const next = fn(cur.sketch ?? SK.newSketch(cur));
          if (!next) { showToast(t('tooLong', lang, { max: A.MAX_BARS })); return; }
          apply((x) => C.setSketch(x, next, by));
        }}
        onPlace={(p) => {
          setIdeaPlace(p);
          if (!p) { if (engine.playing) { engine.stop(); setPlaying(false); } return; }
          if (engine.playing) engine.seek(p.startBar * 16);
          else { playFrom.current = p.startBar * 16; togglePlay(); }
        }}
        onAccept={(blockId) => setIdeaWrite({ blockId })}
        onDetail={() => { setStage('detail'); setIdeaPlace(null); }} />
    </main>
  );

  const musicianWork = (
    <main className="work" ref={editorRef}>
      {transport(hearToggle, stageTabs)}
      {board ? (
        <section className="stack board-wrap" aria-label={t('mixerBoard', lang)}>
          <div className="row wrap">
            <h2 className="display grow" style={{ fontSize: 20 }}>{t('mixerBoard', lang)} <span className="muted small ui-font">{t('mixerBoardHint', lang)}</span></h2>
            <button type="button" className="btn" onClick={() => setBoard(false)}><Icon name="back" size={18} /> {t('backToEditor', lang)}</button>
          </div>
          {desk(false)}
        </section>
      ) : (<>
        <div className="inst-head">
          <TrackBadge track={track} size="lg" />
          <h2 className="display inst-name">{track.name} {!track.instrument && <span className="muted small ui-font">{trackTitle}</span>}</h2>
          {track.instrument && <InstrumentSelect track={track} lang={lang} className="field inst-select" onPick={(r) => apply((x) => C.setInstrument(x, track.id, r, by))} />}
          {/* The trash belongs to this instrument: it clears what is written here, in the part in view. */}
          <button type="button" className="btn icon clear-btn" onClick={() => setModal('clear')} disabled={!C.hasWritten(song, track.id)}
            aria-label={t('clearInstrument', lang, { name: track.name })} title={t('clearInstrument', lang, { name: track.name })}><Icon name="trash" /></button>
          <span className="grow" />
          {clipKind === 'notes' && (
            <div className="row" style={{ gap: 6 }}>
              <span className="small muted hide-lg">{t('noteLength', lang)}</span>
              <div className="seg" aria-label={t('noteLength', lang)}>
                {LENGTHS.map((l) => <button key={l.steps} type="button" aria-pressed={noteLen === l.steps} onClick={() => setNoteLen(l.steps)}>{l.label}</button>)}
              </div>
            </div>
          )}
          {aloneBtn}
          <button type="button" className="btn" onClick={() => setBoard(true)} title={t('mixerBoardHint', lang)} aria-label={t('mixerBoard', lang)}>
            <Icon name="sliders" size={18} /> <span className="hide-lg">{t('mixerBoard', lang)}</span>
          </button>
        </div>

        <div className="songmap">
          {structure}
          {timeline(onScreen.bar, onScreen.bars)}
        </div>

        <div className={`grid-area kind-${clipKind}`}>
          {track.kind === 'audio' && (
            <AudioTakes song={song} track={track} lang={lang} rec={voiceRec} cursorBar={Math.min(cursorBar, bars - 1)}
              old={recordings.filter((r) => r.song_id === song.id && r.storage_path.startsWith(`takes/${track.id}/`) && !track.clips.some((c) => c.recording_id === r.id))}
              bufferFor={(id) => engine.recordingBuffer(id)}
              onRecord={startVoice} onStop={stopVoice} onImport={importAudio}
              onMove={(c, bar) => apply((x) => AU.moveTake(x, track.id, c.id, bar, by))}
              onNudge={(c, ms) => apply((x) => AU.nudgeTake(x, track.id, c.id, ms, by), `nudge:${c.id}`)}
              onGain={(c, g) => apply((x) => AU.setTakeGain(x, track.id, c.id, g, by), `tgain:${c.id}`)}
              onRemove={(c) => apply((x) => AU.removeTake(x, track.id, c.id, by))}
              keyLock={engine.keyLockReady}
              onWarp={(c, bpm) => warpTake(track.id, c, bpm)} onDetect={(c) => detectWarp(track.id, c)}
              onPutBack={(r) => apply((x) => AU.addTake(x, track.id, r.id, r.duration_ms, Math.min(cursorBar, bars - 1) * BAR_TICKS, 0, by))} />
          )}
          {SM.isSampler(track) && track.sampler && (
            <SamplerPanel track={track} lang={lang} rec={sampleRec}
              sources={recordings.filter((r) => r.song_id === song.id && r.id !== track.sampler!.recording_id && (r.duration_ms ?? 0) > 0)}
              buffer={track.sampler.recording_id ? engine.recordingBuffer(track.sampler.recording_id) : undefined}
              onRecord={() => void recordSample(track.id)} onStopRecord={() => void stopSample()}
              onImport={() => void importSample(track.id)} onUse={(r) => void loadSample(track.id, r)}
              onChop={(how) => void chopSample(track.id, how)}
              onSlices={(sl, group) => apply((x) => SM.setSlices(x, track.id, sl, by), group)}
              onPad={onPreviewDrum} />
          )}
          {clipKind === 'pattern' && (
            <>
              <div className="row small muted grid-tools">
                <span className="hide-md">{t('drumTapHint', lang)}</span>
                <span className="grow" />
                {zoomTools}
              </div>
              <DrumGrid track={track} step={step} zoom={zoom} width={editorWidth} lang={lang} frame={frame} onToggle={onToggleHit} onPreview={onPreviewDrum} />
            </>
          )}
          {clipKind === 'notes' && (
            <NoteGrid song={song} track={track} low={low} step={step} zoom={zoom} width={editorWidth} focusBar={focusBar} lang={lang} frame={frame}
              onToggle={onToggleNote} onSpan={onSpanNote} onPreview={onPreviewNote} tools={zoomTools}
              onShift={(d) => setLows((m) => ({ ...m, [track.id]: Math.min(96, Math.max(24, low + d)) }))} />
          )}
          {clipKind === 'chords' && (
            <ChordLane song={song} track={track} step={step} lang={lang} width={editorWidth} frame={frame}
              onSet={(bar, degree) => { apply((x) => C.setChord(x, track.id, bar, degree, by)); setFocusBar(bar); }}
              onPreview={(midis) => engine.previewNotes(track.id, midis.map((m) => ({ midi: m, at: 0, dur: 0.9, vel: 0.6 })))} />
          )}
        </div>

        {(clipKind === 'pattern' || clipKind === 'notes') && (
          <div className="dock">
            {clipKind === 'pattern' && <Pads track={track} lang={lang} onHit={padHit} />}
            {clipKind === 'notes' && <Keyboard song={song} low={low} focusBar={focusBar} lang={lang} onPlay={keyPlay} />}
          </div>
        )}
      </>)}
    </main>
  );

  const producerWork = (
    <main className="work" ref={editorRef}>
      {transport(aloneBtn)}
      <div className="seg prod-view" role="group" aria-label={t('arrangement', lang)}>
        <button type="button" aria-pressed={prodView === 'desk'} onClick={() => pickProdView('desk')}><Icon name="sliders" size={16} /> {t('viewDesk', lang)}</button>
        <button type="button" aria-pressed={prodView === 'arrange'} onClick={() => pickProdView('arrange')}><Icon name="list" size={16} /> {t('viewArrange', lang)}</button>
        <button type="button" aria-pressed={prodView === 'session'} onClick={() => pickProdView('session')}><Icon name="grid" size={16} /> {t('viewSession', lang)}</button>
      </div>
      {prodView === 'session' ? (
        <SessionView song={song} tracks={shownTracks} lang={lang} onPlaying={setPlaying} onSaveTake={saveSessionTake} onSendTake={(r) => void sendTake(r)} />
      ) : prodView === 'arrange' ? (
        <ClipLanes song={song} tracks={shownTracks} lang={lang} step={step} by={by} trackId={track.id} onTrack={setSelected}
          onApply={(fn) => apply(fn)} onSeek={scrub} />
      ) : (
        <section className="stack board-wrap" aria-label={t('console', lang)}>
          {desk(true)}
        </section>
      )}
      <div className="songmap">
        {structure}
        {timeline(0, bars)}
      </div>
    </main>
  );

  const side = (
    <aside className={`side${sideOpen ? ' open' : ''}`} aria-label={t(room === 'producer' ? 'sideChannel' : 'sideKey', lang)}>
      <div className="side-close"><button type="button" className="btn icon ghost" onClick={() => setSideOpen(false)} aria-label={t('close', lang)}><Icon name="close" /></button></div>
      {room === 'producer' && (
        <section className="card stack track-sound" aria-label={t('songSounds', lang)}>
          <div className="row"><TrackBadge track={track} size="sm" /><h3 className="grow" style={{ fontSize: 16 }}>{t('trackSoundOf', lang, { name: track.name })}</h3></div>
          <span className="small muted">{t('trackSoundNow', lang)}: <strong>{soundName(track.instrument, track.sound, lang) || '—'}</strong></span>
          <div className="row wrap" style={{ gap: 6 }}>
            <button type="button" className="btn small-btn" disabled={!track.instrument} onClick={() => onRoom('sounds')}
              title={t('changeSoundHint', lang)}><Icon name="sliders" size={16} /> {t('changeSound', lang)}</button>
          </div>
        </section>
      )}
      {room === 'producer' && (
        <ChannelInspector song={song} track={track} lang={lang}
          onStrip={(patch) => apply((x) => MX.setStrip(x, track.id, patch, by), `strip:${track.id}:${Object.keys(patch).join()}`)}
          onReset={() => apply((x) => MX.resetStrip(x, track.id, by))}
          onTrackGroup={(g) => apply((x) => (g === 'new'
            ? MX.addGroup(x, t('grpDefault', lang, { n: MX.groupsOf(x).length + 1 }), [track.id], by).song
            : MX.setTrackGroup(x, track.id, g, by)))} />
      )}
      {room === 'producer' ? (
        <MixerPanel song={song} track={track} lang={lang}
          onGain={(g) => apply((x) => C.setGain(x, track.id, g, by), `gain:${track.id}`)}
          onMute={() => apply((x) => C.toggleMute(x, track.id, by))}
          onSolo={() => apply((x) => C.toggleSolo(x, track.id, by))}
          onKit={(r) => apply((x) => C.setInstrument(x, track.id, r, by))}
          onBypass={(slot, b) => apply((x) => C.setFxBypass(x, track.id, slot, b, by))}
          onParam={(slot, name, v) => apply((x) => C.setFxParam(x, track.id, slot, name, v, by))}
          onSwing={(v) => apply((x) => C.setSwing(x, v, by))}
          onResetSwing={() => apply((x) => C.resetSwing(x, by))}
          onResetFx={(slot) => apply((x) => C.resetFx(x, track.id, slot, by))}
          onAddFx={(key) => apply((x) => C.addFx(x, track.id, key, by))}
          onRemoveFx={(slot) => apply((x) => C.removeFx(x, track.id, slot, by))} />
      ) : (
        <TheoryPanel song={song} lang={lang} focusBar={focusBar} onKey={(tonic, mode) => apply((x) => C.setKey(x, tonic, mode, by))} />
      )}
      <IdeasTray ideas={ideas} tracks={song.tracks} lang={lang} onImport={importIdeas} onListen={listenIdea}
        onKeep={keepIdea} onDismiss={(i) => decide(i, 'dismissed')} onCopyHelp={copyHelp} />
    </aside>
  );

  const putInstrument = (trackId: string, key: string) => {
    const ref = { key, version: '1.0.0' };
    const twin = C.swapPartner(song, trackId, key);
    apply((x) => C.setInstrument(x, trackId, ref, by));
    setSelected(trackId);
    const tr = song.tracks.find((x) => x.id === trackId);
    if (twin) showToast(t('swappedWith', lang, { track: tr?.name ?? '', other: twin.name }), { label: t('undo', lang), run: undo });
    else showToast(t('collectionUsed', lang, { name: soundName(ref, undefined, lang), track: tr?.name ?? '' }));
  };
  const sameStar = (x: StarredInstrument) => (y: StarredInstrument) => y.key === x.key && (y.sound?.id ?? '') === (x.sound?.id ?? '');
  const starInstrument = (x: StarredInstrument) => {
    onProfile({ ...profile, starred: [...starred.filter((y) => !sameStar(x)(y)), x], updated_at: new Date().toISOString() });
    showToast(t('kitAdded', lang, { name: x.sound?.name ?? soundName({ key: x.key, version: '1.0.0' }, undefined, lang), role: ROLE_NAMES[lang][x.role] }));
  };
  const unstarInstrument = (x: StarredInstrument) =>
    onProfile({ ...profile, starred: starred.filter((y) => !(y.key === x.key && (y.sound?.id ?? '') === (x.sound?.id ?? '') && y.role === x.role)), updated_at: new Date().toISOString() });
  /** A whole style window into the kit at once: what it lacks, each in its role. */
  const starMany = (xs: StarredInstrument[], styleName: string) => {
    const fresh = xs.filter((x) => !starred.some((y) => y.key === x.key && !y.sound));
    if (!fresh.length) { showToast(t('storeWindowHad', lang, { style: styleName })); return; }
    onProfile({ ...profile, starred: [...starred, ...fresh], updated_at: new Date().toISOString() });
    showToast(t('storeWindowAdded', lang, { n: fresh.length, style: styleName }));
  };

  const roomBody = (() => {
    if (room === 'sounds') {
      return (
        <div className="body room-sounds">
          <SoundStudio song={song} selectedId={track.id} playing={playing} alone={alone} starred={starred} sounds={sounds} profileId={profile.id} lang={lang}
            onSelect={setSelected} onPlay={togglePlay} onAlone={() => setAlone((a) => !a)} onAudition={setAudition}
            onBeat={() => setModal('beat')} onDesk={() => onRoom('producer')}
            onUse={putInstrument}
            onUseSound={(trackId, sound) => {
              const twin = C.swapPartner(song, trackId, sound.base.key);
              apply((x) => C.applySound(x, trackId, sound, by));
              setSelected(trackId);
              const tr = song.tracks.find((x) => x.id === trackId);
              if (twin) showToast(t('swappedWith', lang, { track: tr?.name ?? '', other: twin.name }), { label: t('undo', lang), run: undo });
              else showToast(t('collectionUsed', lang, { name: sound.name, track: tr?.name ?? '' }));
            }}
            onSaveSound={async (sound) => {
              await store.saveSound(sound);
              setSounds(await store.listSounds(profile.id));
              showToast(t('mySoundSaved', lang, { name: sound.name }));
            }}
            onRenameSound={async (sound, name) => {
              await store.saveSound({ ...sound, name, updated_at: new Date().toISOString() });
              setSounds(await store.listSounds(profile.id));
              apply((x) => C.renameSoundOnTracks(x, sound.id, name, by));
              if (starred.some((x) => x.sound?.id === sound.id)) {
                onProfile({ ...profile, starred: starred.map((x) => (x.sound?.id === sound.id ? { ...x, sound: { ...x.sound, name } } : x)), updated_at: new Date().toISOString() });
              }
              showToast(t('mySoundRenamed', lang, { name }));
            }}
            onDeleteSound={async (id) => {
              await store.deleteSound(id);
              setSounds(await store.listSounds(profile.id));
              onProfile({ ...profile, starred: starred.filter((x) => x.sound?.id !== id), updated_at: new Date().toISOString() });
            }}
            onStar={starInstrument}
            onUnstar={unstarInstrument}
            onNewWithKit={async () => {
              const count = (await store.listSongs(profile.id)).length;
              const s = newSong(profile.id, t('songN', lang, { n: count + 1 }), 4, lang, CUSTOM_KIT, starred, false);
              await store.saveSong(s);
              rememberKit(CUSTOM_KIT);
              await switchTo(s);
              onRoom('musician');
              showToast(t('kitSwitched', lang, { kit: t('myKit', lang) }));
            }}
            onApplyKit={() => { setPendingKit(CUSTOM_KIT); setModal('kit'); }} />
        </div>
      );
    }
    if (room === 'songs') {
      return (
        <div className="body room-songs">
          <SongsRoom song={song} songs={songList} versions={versions} lang={lang}
            onOpen={(s) => { if (s.id !== song.id) switchTo(s); }} onRoom={onRoom} onNew={createSong} onBeat={() => setModal('beat')} onWords={() => setModal('words')}
            onImport={importSong} onExport={exportSong} onSaveVersion={saveVersion} wavBusy={wavBusy} onWav={exportWav} onCabina={sendSongToCabina} onStems={() => void exportStems()} onMidi={exportMidi}
            onRestore={(v) => { apply(() => ({ ...C.foldVersions(normalizeSong(v.snapshot), profile.id).song, updated_at: new Date().toISOString() })); showToast(t('versionRestored', lang, { n: v.version_no })); }}
            />
        </div>
      );
    }
    if (room === 'producer') return <div className="body room-producer">{producerWork}{side}</div>;
    if (inIdea) return <div className="body room-musician stage-idea">{ideaWork}{side}</div>;
    return <div className="body room-musician">{trackList}{musicianWork}{side}</div>;
  })();

  return (
    <div className={`studio room-${room}${wide ? ' wide' : ''}`}>
      {room === 'hub' ? (
        <Hub profile={profile} song={song} songs={songList} onOpenSong={(s) => { if (s.id !== song?.id) switchTo(s); }} lang={lang} mode={mode} onLang={onLang} onToggleMode={onToggleMode} onRoom={onRoom}
          onProfiles={onProfiles} onSettings={onSettings} onClassroom={onClassroom}
          stats={{ kit: starred.length, sounds: sounds.length, songs: songList.length }} />
      ) : room === 'store' ? (
        <Store song={song} starred={starred} lang={lang} onHome={() => onRoom('hub')} onKit={() => onRoom('sounds')}
          onStar={starInstrument} onStarMany={starMany} onUnstar={unstarInstrument} onUse={putInstrument} />
      ) : (<>
        <header className="topbar">
          <div className="tb-group tb-left">
            <button type="button" className="btn icon" onClick={() => onRoom('hub')} aria-label={t('hubOpen', lang)} title={t('hubOpen', lang)}><Icon name="home" /></button>
            <Avatar profile={profile} onClick={onSettings} label={t('settings', lang)} />
            <nav className="rooms" aria-label={t('rooms', lang)}>
              {ROOMS.map((r) => (
                <button key={r} type="button" aria-current={room === r ? 'page' : undefined} onClick={() => onRoom(r)} aria-label={t(ROOM_LABEL[r], lang)} title={t(ROOM_LABEL[r], lang)}>
                  <Icon name={ROOM_ICON[r]} size={18} /> <span className="room-label">{t(ROOM_LABEL[r], lang)}</span>
                </button>
              ))}
            </nav>
          </div>
          <div className="tb-group tb-song">
            <input className="title-input" aria-label={t('songTitle', lang)} value={song.title}
              onChange={(e) => { if (songRef.current) { songRef.current = { ...songRef.current, title: e.target.value }; setSong(songRef.current); } }}
              onBlur={(e) => apply((x) => C.setTitle(x, e.target.value, by))} />
            <span className="small muted hide-sm save-state" aria-live="polite">{saveState === 'saving' ? t('saving', lang) : t('saved', lang)}</span>
          </div>
          <div className="tb-group tb-right">
            {room === 'sounds' && <><OutMeter label={t('soundOutput', lang)} /><Reconnect lang={lang} /></>}
            <button type="button" className="btn icon" onClick={undo} disabled={!hist.past} aria-label={t('undo', lang)} title={t('undo', lang)}><Icon name="undo" /></button>
            <button type="button" className="btn icon" onClick={redo} disabled={!hist.future} aria-label={t('redo', lang)} title={t('redo', lang)}><Icon name="redo" /></button>
            {onClassroom && (
              <button type="button" className="btn icon classroom-btn" onClick={onClassroom} aria-label={t('clOpen', lang)} title={t('clOpen', lang)}>
                <Icon name="classroom" size={20} />
              </button>
            )}
            <LangToggle lang={lang} onLang={onLang} />
            <ModeSwitch mode={mode} onToggle={onToggleMode} lang={lang} />
          </div>
        </header>
        {roomBody}
      </>)}

      {!audioReady && room !== 'hub' && room !== 'songs' && (
        <div className="start-overlay">
          <button type="button" className="btn primary" style={{ minHeight: 64, fontSize: 18, padding: '0 28px' }} onClick={startAudio}>
            <Icon name="play" /> {t('tapToStart', lang)}
          </button>
        </div>
      )}

      {modal === 'clear' && (
        <Modal title={t('clearTitleTrack', lang, { name: track.name })} closeLabel={t('close', lang)} onClose={() => setModal(null)}>
          <div className="row warn-box" role="alert">
            <Icon name="warning" size={28} />
            <p style={{ margin: 0 }}>
              {clearCount > 0
                ? <>{t('clearWhat', lang, { name: track.name, where: clearScope.label })} <strong>{unit(clearCount)}</strong>.</>
                : t('clearNothingHere', lang, { name: track.name, where: clearScope.label })}
            </p>
          </div>
          <p className="muted" style={{ margin: 0 }}>{t('clearKeepsTrack', lang)}</p>
          <div className="row wrap" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn ghost" onClick={() => setModal(null)}>{t('cancel', lang)}</button>
            {focusSection && clearCountSong > clearCount && (
              <button type="button" className="btn" onClick={() => { apply((x) => C.clearRange(x, track.id, 0, bars * BAR_TICKS, by)); setModal(null); showToast(t('clearedWhere', lang, { name: track.name, where: t('clearInSong', lang, { n: bars }) })); }}>
                {t('clearWholeSong', lang, { n: unit(clearCountSong) })}
              </button>
            )}
            <button type="button" className="btn danger" disabled={clearCount === 0}
              onClick={() => { apply((x) => C.clearRange(x, track.id, clearScope.from, clearScope.to, by)); setModal(null); showToast(t('clearedWhere', lang, { name: track.name, where: clearScope.label })); }}>
              <Icon name="trash" size={18} /> {t('clearDo', lang, { name: track.name })}
            </button>
          </div>
        </Modal>
      )}

      {ideaWrite && song.sketch && (() => {
        const plan = SK.applyPlan(song, lang);
        const blk = ideaWrite.blockId ? song.sketch.blocks.find((b) => b.id === ideaWrite.blockId) : undefined;
        const follows = song.sections.some((x) => x.id.startsWith('sk-'));
        if (!plan) return null;
        return (
          <Modal title={blk ? t('ideaConfirmBlockTitle', lang, { name: SK.blockName(blk, lang) }) : t('ideaConfirmTitle', lang)} closeLabel={t('close', lang)} onClose={() => setIdeaWrite(null)}>
            <div className="warn-box row" role="alert">
              <Icon name="warning" size={26} />
              <div className="stack" style={{ gap: 6 }}>
                <span>{blk ? t('ideaWritesBlock', lang, { name: SK.blockName(blk, lang) }) : t('ideaWrites', lang)}</span>
                <ul className="idea-writes">
                  {plan.writes.map((w) => <li key={w.trackId}><strong>{w.name}</strong>: {soundName({ key: w.instrument, version: '1.0.0' }, undefined, lang)}</li>)}
                </ul>
              </div>
            </div>
            {!blk && <p style={{ margin: 0 }}>{t('ideaFormNote', lang, { n: plan.bars })}</p>}
            {!blk && plan.keeps.length > 0 && <p className="muted" style={{ margin: 0 }}>{t(follows ? 'ideaKeeps' : 'ideaKeepsFirst', lang, { names: plan.keeps.join(', ') })}</p>}
            <div className="row wrap" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn ghost" onClick={() => setIdeaWrite(null)}>{t('cancel', lang)}</button>
              <button type="button" className="btn primary" onClick={() => {
                const id = ideaWrite.blockId;
                engine.stop(); setPlaying(false);
                apply((x) => SK.applyIdea(x, lang, by, id));
                setIdeaWrite(null);
                setIdeaPlace(null);
                setStage('detail');
                setHear('detail');
                setFocusId(null);
                showToast(t('ideaWritten', lang));
              }}><Icon name="check" size={18} /> {t('ideaDo', lang)}</button>
            </div>
          </Modal>
        );
      })()}

      {modal === 'kit' && pendingKit && (
        <Modal title={t('switchKitTitle', lang, { kit: kitName(pendingKit, lang) })} closeLabel={t('close', lang)} onClose={() => { setModal(null); setPendingKit(null); }}>
          <p className="muted" style={{ margin: 0 }}>{t('switchKitQ', lang)}</p>
          <button type="button" className="choice" onClick={() => keepNotesIn(pendingKit)}>
            <strong>{t('keepNotes', lang)}</strong>
            <span className="small muted">{t('keepNotesHint', lang, { kit: kitName(pendingKit, lang) })}</span>
          </button>
          <button type="button" className="choice" onClick={() => startBlankIn(pendingKit)}>
            <strong>{t('startBlank', lang)}</strong>
            <span className="small muted">{t('startBlankHint', lang, { kit: kitName(pendingKit, lang) })}</span>
          </button>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn ghost" onClick={() => { setModal(null); setPendingKit(null); }}>{t('cancel', lang)}</button>
          </div>
        </Modal>
      )}

      {modal === 'builder' && (
        <Modal title={t('buildKit', lang)} closeLabel={t('close', lang)} onClose={closeBuilder}>
          <p className="muted small" style={{ margin: 0 }}>{t('buildKitHint', lang)}</p>
          {KITS.map((k) => (
            <section key={k.key} className="stack" style={{ gap: 4 }} aria-label={k.title[lang]}>
              <h3 style={{ fontSize: 15 }}>{k.title[lang]}</h3>
              {kitSlots(k.key).map((slot) => {
                const item = findItem({ key: slot.instrument, version: '1.0.0' });
                const name = item?.title[lang] ?? slot.instrument;
                const on = isStarred(slot.instrument, slot.role);
                return (
                  <div key={`${slot.role}-${slot.instrument}`} className="row kit-row">
                    <button type="button" className="mini" onClick={() => engine.previewInstrument(slot.instrument)} aria-label={t('listenTo', lang, { name })} title={t('listenTo', lang, { name })}>
                      <Icon name="play" size={14} />
                    </button>
                    <KeyBadge k={slot.instrument} size="sm" />
                    <span className="grow stack" style={{ gap: 0, minWidth: 0 }}>
                      <span>{name}</span>
                      <span className="small muted">{ROLE_NAMES[lang][slot.role]}</span>
                    </span>
                    <button type="button" className={`mini star${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggleStar(slot.instrument, slot.role)}
                      aria-label={t(on ? 'unstar' : 'star', lang, { name })} title={t(on ? 'unstar' : 'star', lang, { name })}>
                      <Icon name={on ? 'starFill' : 'star'} size={16} />
                    </button>
                  </div>
                );
              })}
            </section>
          ))}
          <div className="row builder-foot">
            <span className="grow small muted">{t('starredCount', lang, { n: starred.length })}</span>
            <button type="button" className="btn primary" disabled={!starred.length}
              onClick={() => { engine.disposePreviews(); setPendingKit(CUSTOM_KIT); setModal('kit'); }}>
              {t('useCustomKit', lang)}
            </button>
          </div>
        </Modal>
      )}

      {modal === 'beat' && (
        <BeatAssistant lang={lang} owner={profile.id} onClose={() => setModal(null)}
          onCreate={async (s) => {
            await store.saveSong(s);
            await switchTo(s);
            onRoom('musician');
            showToast(t('beatCreated', lang, { style: s.title.replace(/^Beat |\s*beat$/i, '') }));
          }} />
      )}

      {modal === 'words' && (
        <IdeaWords lang={lang} owner={profile.id} claude={profile.id !== 'guest' && !classroomOn(profile)}
          onClose={() => { setModal(null); engine.stop(); if (engine.started) setAudioReady(true); if (song) engine.setSong(song); }}
          onCreate={async (s) => {
            setModal(null);
            // Hearing the choices already started the sound: no tap-to-start screen in the room it lands in.
            if (engine.started) setAudioReady(true);
            await store.saveSong(s);
            await switchTo(s);
            setStage('idea');
            onRoom('musician');
            showToast(t('iwCreated', lang, { title: s.title }));
          }} />
      )}

      {toast && (
        <div className={`toast${toastAction ? ' with-action' : ''}`} role="status">
          <span>{toast}</span>
          {toastAction && <button type="button" className="btn small-btn toast-act" onClick={() => { toastAction.run(); hideToast(); }}>{toastAction.label}</button>}
        </div>
      )}
    </div>
  );
}

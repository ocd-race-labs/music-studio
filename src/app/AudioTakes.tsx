// An audio track in the musician room: record a take over the song (with a count-in), import a recording, and line
// each take up: which bar it starts on, a few milliseconds earlier or later, how loud. Takes taken off the timeline
// keep their recording and can be put back.

import { useEffect, useRef } from 'react';
import type { AudioContent, Clip, Lang, Recording, Song, Track } from '../domain/types';
import { BAR_TICKS } from '../domain/types';
import { takes } from '../domain/audio';
import { t } from './i18n';
import { Icon } from './ui';

export type VoiceRec = { phase: 'count'; beat: number } | { phase: 'rec'; seconds: number; level: number } | { phase: 'saving' } | null;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function Wave({ buffer, offsetMs, color }: { buffer: AudioBuffer | undefined; offsetMs: number; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const w = (cv.width = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1)));
    const h = (cv.height = Math.round(cv.clientHeight * Math.min(2, devicePixelRatio || 1)));
    const g = cv.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, w, h);
    if (!buffer) return;
    const d = buffer.getChannelData(0);
    const from = Math.min(d.length, Math.round((offsetMs / 1000) * buffer.sampleRate));
    const per = Math.max(1, Math.floor((d.length - from) / w));
    g.fillStyle = color;
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let i = from + x * per, e = Math.min(d.length, i + per); i < e; i += 4) { const a = Math.abs(d[i]); if (a > m) m = a; }
      const bh = Math.max(1, m * h * 0.95);
      g.fillRect(x, (h - bh) / 2, 1, bh);
    }
  }, [buffer, offsetMs, color]);
  return <canvas ref={ref} className="take-wave" aria-hidden="true" />;
}

export default function AudioTakes({ song, track, lang, rec, cursorBar, old, bufferFor, keyLock, onRecord, onStop, onImport, onMove, onNudge, onGain, onRemove, onPutBack, onWarp, onDetect }: {
  song: Song;
  track: Track;
  lang: Lang;
  rec: VoiceRec;
  cursorBar: number;
  /** Recordings of this track that are not on the timeline now. */
  old: Recording[];
  bufferFor: (recordingId: string) => AudioBuffer | undefined;
  onRecord: () => void;
  onStop: () => void;
  onImport: () => void;
  onMove: (clip: Clip, bar: number) => void;
  onNudge: (clip: Clip, ms: number) => void;
  onGain: (clip: Clip, gain: number) => void;
  onRemove: (clip: Clip) => void;
  onPutBack: (r: Recording) => void;
  /** Whether warped takes keep their pitch on this device. */
  keyLock: boolean;
  onWarp: (clip: Clip, bpm: number | null) => void;
  onDetect: (clip: Clip) => void;
}) {
  const list = takes(track);
  const secs = (c: Clip) => (c.length_ticks / 960) * (60 / song.tempo_bpm);
  return (
    <section className="takes" aria-label={t('takesOf', lang, { name: track.name })}>
      <div className="takes-head">
        {rec ? (
          <button type="button" className="btn rec-btn on" onClick={onStop}>
            <span className="dot" /> {rec.phase === 'count' ? t('recCount', lang, { n: rec.beat }) : rec.phase === 'rec' ? t('recNow', lang, { t: mmss(rec.seconds) }) : t('recSaving', lang)}
            {rec.phase !== 'saving' && <span className="small"> · {t('stop', lang)}</span>}
          </button>
        ) : (
          <button type="button" className="btn rec-btn" onClick={onRecord}><span className="dot" /> {t('recTake', lang, { n: cursorBar + 1 })}</button>
        )}
        {rec?.phase === 'rec' && <span className="rec-level" aria-hidden="true"><i style={{ width: `${Math.min(100, rec.level * 140)}%` }} /></span>}
        <button type="button" className="btn small-btn" onClick={onImport} disabled={!!rec}><Icon name="upload" size={16} /> {t('importAudio', lang)}</button>
      </div>
      <p className="small muted" style={{ margin: 0 }}>{t('recHint', lang)}</p>
      {list.length === 0 && !rec && <p className="takes-empty">{t('takesNone', lang)}</p>}
      {list.map((c) => {
        const cont = c.content as AudioContent;
        const warp = cont.warp?.bpm;
        const bar = Math.round(c.start_tick / BAR_TICKS);
        return (
          <div key={c.id} className="take">
            <div className="take-top">
              <strong>{t('takeN', lang, { n: c.name ?? '' })}</strong>
              <span className="small muted mono">{t('takeWhere', lang, { bar: bar + 1, t: mmss(secs(c)) })}</span>
              <span className="grow" />
              <button type="button" className="btn small-btn ghost" onClick={() => onRemove(c)}><Icon name="trash" size={16} /> {t('takeOff', lang)}</button>
            </div>
            <Wave buffer={c.recording_id ? bufferFor(c.recording_id) : undefined} offsetMs={cont.offset_ms} color={track.color} />
            <div className="take-tools">
              <span className="small">{t('takeBar', lang)}</span>
              <button type="button" className="btn icon small-btn" disabled={bar <= 0} onClick={() => onMove(c, bar - 1)} aria-label={t('takeEarlierBar', lang)}>−</button>
              <span className="mono">{bar + 1}</span>
              <button type="button" className="btn icon small-btn" onClick={() => onMove(c, bar + 1)} aria-label={t('takeLaterBar', lang)}>+</button>
              <span className="tp-sep" aria-hidden="true" />
              <span className="small">{t('takeAlign', lang)}</span>
              <button type="button" className="btn small-btn" onClick={() => onNudge(c, 10)} title={t('takeEarlierHint', lang)}>◀ 10 ms</button>
              <button type="button" className="btn small-btn" onClick={() => onNudge(c, -10)} title={t('takeLaterHint', lang)}>10 ms ▶</button>
              <span className="tp-sep" aria-hidden="true" />
              <label className="small row" style={{ gap: 6 }}>{t('takeGain', lang)}
                <input type="range" min={0} max={2} step={0.05} value={cont.gain} onChange={(e) => onGain(c, Number(e.target.value))} aria-label={t('takeGain', lang)} />
              </label>
            </div>
            <div className="take-tools take-warp">
              <button type="button" className="btn small-btn" aria-pressed={!!warp} onClick={() => (warp ? onWarp(c, null) : onDetect(c))} title={t('warpHint', lang)}>
                <Icon name="metronome" size={16} /> {t('warpFollow', lang)}
              </button>
              {warp ? (
                <>
                  <label className="small row" style={{ gap: 6 }}>{t('warpPlayedAt', lang)}
                    <input className="field mono warp-bpm" type="number" min={40} max={300} step={0.01} defaultValue={warp} key={warp}
                      onBlur={(e) => { const v = Number(e.target.value); if (v && v !== warp) onWarp(c, v); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} aria-label={t('warpPlayedAt', lang)} />
                    BPM
                  </label>
                  <button type="button" className="btn small-btn" onClick={() => onWarp(c, warp / 2)} aria-label={t('warpHalf', lang)}>½</button>
                  <button type="button" className="btn small-btn" onClick={() => onWarp(c, warp * 2)} aria-label={t('warpDouble', lang)}>×2</button>
                  <button type="button" className="btn small-btn ghost" onClick={() => onDetect(c)}>{t('warpDetect', lang)}</button>
                  <span className="small muted">{Math.abs(song.tempo_bpm / warp - 1) < 0.002 ? t('warpSame', lang) : t('warpRate', lang, { pct: Math.round((song.tempo_bpm / warp) * 100) })}{!keyLock && Math.abs(song.tempo_bpm / warp - 1) >= 0.002 ? ` · ${t('warpNoLock', lang)}` : ''}</span>
                </>
              ) : <span className="small muted">{t('warpOff', lang)}</span>}
            </div>
          </div>
        );
      })}
      {old.length > 0 && (
        <div className="takes-old">
          <span className="small muted">{t('takesOld', lang)}</span>
          {old.map((r) => (
            <button key={r.id} type="button" className="btn small-btn ghost" onClick={() => onPutBack(r)} title={t('takePutBackHint', lang, { n: cursorBar + 1 })}>
              {new Date(r.created_at).toLocaleTimeString(lang === 'es' ? 'es-CL' : 'en-US', { hour: '2-digit', minute: '2-digit' })} · {mmss(r.duration_ms / 1000)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

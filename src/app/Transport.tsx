// The transport: play, tempo, length, recording and where the song is. It belongs to the whole song, so it sits as
// one strip at the top of the work area, in the same place in every room, right above what is being edited.

import { useEffect, useRef } from 'react';
import type { Lang, Song } from '../domain/types';
import { songBars } from '../domain/factory';
import { engine } from '../engine/engine';
import { LengthStepper, songDuration } from './Arrange';
import { t } from './i18n';
import { Icon } from './ui';

export function Transport({ song, lang, playing, step, cursorBar, rec, lead, loop, onLoop, metronome, onMetronome, onPlay, onTempo, onBars, onRec, children }: {
  /** Controls before Play: the musician's two steps. */
  lead?: React.ReactNode;
  song: Song;
  lang: Lang;
  playing: boolean;
  step: number;
  cursorBar: number;
  /** Record taps is the musician's; the producer's strip has no record button. */
  rec?: boolean;
  /** Start again at the end (true) or stop there (false); absent where it does not apply. */
  loop?: boolean;
  onLoop?: (loop: boolean) => void;
  /** A click on every beat, heard only here. */
  metronome?: boolean;
  onMetronome?: (on: boolean) => void;
  onPlay: () => void;
  onTempo: (bpm: number) => void;
  /** Absent where the length comes from elsewhere (the idea's form). */
  onBars?: (bars: number) => void;
  onRec?: () => void;
  /** Room-specific controls at the right end of the strip. */
  children?: React.ReactNode;
}) {
  const bars = songBars(song);
  const pos = step >= 0 ? `${Math.floor(step / 16) + 1}.${Math.floor((step % 16) / 4) + 1}` : `${cursorBar + 1}`;
  return (
    <div className="transport" role="group" aria-label={t('transport', lang)}>
      {lead}
      {lead && <span className="tp-sep" aria-hidden="true" />}
      <button type="button" className={`play${playing ? ' on' : ''}`} onClick={onPlay} aria-label={t(playing ? 'stop' : 'play', lang)} title={t('playHint', lang)}>
        <Icon name={playing ? 'stop' : 'play'} size={22} />
      </button>
      {onLoop && (
        <button type="button" className="btn icon ghost tp-loop" onClick={() => onLoop(!loop)}
          aria-pressed={loop} aria-label={t('loopLabel', lang)} title={t(loop ? 'loopOn' : 'loopOff', lang)}>
          <Icon name={loop ? 'repeat' : 'once'} size={18} />
        </button>
      )}
      {onMetronome && (
        <button type="button" className="btn icon ghost tp-metro" onClick={() => onMetronome(!metronome)}
          aria-pressed={metronome} aria-label={t('metronome', lang)} title={t(metronome ? 'metronomeOn' : 'metronomeOff', lang)}>
          <Icon name="metronome" size={18} />
        </button>
      )}
      <div className="tp-pos mono" aria-live="off" title={t(step >= 0 ? 'positionNow' : 'positionStart', lang, { pos })}>
        <span className="tp-big">{pos}</span>
        <span className="tp-small">{t('timelineLength', lang, { bars, time: songDuration(song) })}</span>
      </div>
      <span className="tp-sep" aria-hidden="true" />
      <label className="tp-field">
        <span className="lbl">BPM</span>
        <input className="field mono" type="number" min={40} max={200} value={song.tempo_bpm}
          onChange={(e) => onTempo(Number(e.target.value) || song.tempo_bpm)} aria-label={t('tempo', lang)} />
      </label>
      {onBars && <LengthStepper bars={bars} lang={lang} onBars={onBars} />}
      {onRec && (
        <button type="button" className="btn rec" aria-pressed={rec} onClick={onRec} title={t('recordHint', lang)} aria-label={t('record', lang)}>
          <span className="dot" style={{ background: rec ? 'var(--highlight-ink)' : 'var(--highlight)' }} /> <span className="hide-lg">{t('record', lang)}</span>
        </button>
      )}
      <OutMeter label={t('soundOutput', lang)} />
      <Reconnect lang={lang} />
      <span className="grow" />
      {children}
    </div>
  );
}

/**
 * The way out when the meter moves and nothing is heard: the connection to the speakers is built again, with a beep
 * to confirm it. The song's sounds come back as they were.
 */
export function Reconnect({ lang }: { lang: Lang }) {
  return (
    <button type="button" className="btn icon ghost tp-reconnect" title={t('reconnectHint', lang)} aria-label={t('reconnectHint', lang)}
      onClick={async () => { await engine.restart(); engine.previewClick(); }}>
      <Icon name="speaker" size={18} />
    </button>
  );
}

/** A small level bar next to Play: if it moves and nothing is heard, the device volume or silent mode is the cause. */
export function OutMeter({ label }: { label: string }) {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let id = 0;
    let peak = 0;
    const tick = () => {
      const v = engine.outputLevel();
      peak = Math.max(peak * 0.97, v);
      const el = bar.current;
      if (el) {
        el.style.transform = `scaleX(${v.toFixed(3)})`;
        el.parentElement!.dataset.peak = peak.toFixed(2);
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return <span className="outmeter" title={label} aria-hidden="true"><span ref={bar} /></span>;
}

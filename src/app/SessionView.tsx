// The Session view: the song's tracks as columns, its scenes (sections, or blocks of 4 bars) as rows, and each
// track's saved patterns below. Tap a slot to launch it: it loops on its own from the next bar line. Tap a scene to
// launch the whole row; ■ stops a track. Record the session as audio, then save it as a WAV or send it to the DJ booth.

import { useEffect, useRef, useState } from 'react';
import type { Lang, Song, Track } from '../domain/types';
import { engine } from '../engine/engine';
import type { SessionState } from '../engine/engine';
import * as S from '../domain/session';
import { t } from './i18n';
import { Icon, TrackBadge } from './ui';

type Take = { wav: Blob; seconds: number };

export default function SessionView({ song, tracks, lang, onPlaying, onSaveTake, onSendTake }: {
  song: Song;
  tracks: Track[];
  lang: Lang;
  onPlaying: (on: boolean) => void;
  onSaveTake: (take: Take) => void;
  onSendTake: (take: Take) => void;
}) {
  const cols = S.sessionTracks(tracks);
  const scenes = S.scenesOf(song);
  const [st, setSt] = useState<SessionState>(() => engine.sessionState());
  const cap = useRef<ReturnType<typeof engine.startCapture>>(null);
  const [recSecs, setRecSecs] = useState<number | null>(null);
  const [take, setTake] = useState<Take | null>(null);
  const [closing, setClosing] = useState(false);

  useEffect(() => engine.onSession((x) => {
    setSt(x);
    if (cap.current) setRecSecs(cap.current.seconds());
  }), []);
  useEffect(() => { onPlaying(st.running); }, [st.running, onPlaying]);
  // Leaving the view stops the session (the arrangement's play button plays the song again).
  useEffect(() => () => engine.sessionStop(), []);

  const launch = (map: Record<string, S.Launch | null>) => { void engine.sessionLaunch(map); };
  const sceneLaunch = (sc: S.Scene) => {
    const map: Record<string, S.Launch | null> = {};
    for (const tr of cols) map[tr.id] = S.rangeHasContent(tr, sc.from, sc.bars) ? S.rangeLaunch(sc.from, sc.bars) : null;
    launch(map);
  };
  const stopAll = async () => {
    engine.sessionStop();
    if (cap.current) await finishRec();
  };
  const startRec = async () => {
    setTake(null);
    if (!st.running) {
      // Recording with nothing playing starts the first scene, so the take begins on beat 1.
      const first = scenes[0];
      if (first) sceneLaunch(first);
      await new Promise((r) => setTimeout(r, 30));
    }
    cap.current = engine.startCapture();
    setRecSecs(0);
  };
  const finishRec = async () => {
    const c = cap.current;
    if (!c) return;
    cap.current = null;
    setClosing(true);
    const r = await c.finish();
    setClosing(false);
    setRecSecs(null);
    setTake(r);
  };

  const slot = (tr: Track, l: S.Launch, label: string, filled: boolean, color: string) => {
    const playing = st.playing[tr.id]?.key === l.key;
    const queued = st.queued[tr.id] === l.key;
    const progress = playing ? st.playing[tr.id].progress : 0;
    return (
      <button key={l.key} type="button" className={`ses-slot${filled ? ' full' : ''}${playing ? ' on' : ''}${queued ? ' q' : ''}`}
        style={{ ['--tc' as string]: color }} disabled={!filled}
        onClick={() => launch({ [tr.id]: l })}
        aria-label={t(playing ? 'sesPlaying' : 'sesLaunch', lang, { what: label, track: tr.name })} aria-pressed={playing}>
        {filled && <Icon name={playing ? 'repeat' : 'play'} size={14} />}
        <span className="ellipsis">{filled ? label : ''}</span>
        {playing && <i className="ses-prog" style={{ width: `${Math.round(progress * 100)}%` }} />}
      </button>
    );
  };
  const sceneName = (sc: S.Scene) => sc.name || t('sesBars', lang, { from: sc.from + 1, to: sc.from + sc.bars });
  const maxPats = Math.max(0, ...cols.map((tr) => tr.patterns?.length ?? 0));
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  return (
    <section className="ses-wrap" aria-label={t('viewSession', lang)}>
      <div className="lanes-bar">
        {st.running
          ? <button type="button" className="btn small-btn" onClick={() => void stopAll()}><Icon name="stop" size={16} /> {t('sesStopAll', lang)}</button>
          : <span className="small muted grow">{t('sesHint', lang)}</span>}
        {recSecs === null ? (
          <button type="button" className="btn small-btn ses-rec" disabled={closing} onClick={() => void startRec()}><i className="rec-dot" /> {t('sesRecord', lang)}</button>
        ) : (
          <button type="button" className="btn small-btn ses-rec on" onClick={() => void finishRec()}><Icon name="stop" size={16} /> {t('sesRecStop', lang)} <span className="mono">{fmt(recSecs)}</span></button>
        )}
        {closing && <span className="small muted">{t('sesClosing', lang)}</span>}
      </div>
      {take && (
        <div className="ses-take" role="status">
          <span className="grow">{t('sesTake', lang, { s: fmt(take.seconds) })}</span>
          <button type="button" className="btn small-btn" onClick={() => onSaveTake(take)}><Icon name="download" size={16} /> {t('exportWav', lang)}</button>
          <button type="button" className="btn small-btn" onClick={() => onSendTake(take)}><Icon name="disc" size={16} /> {t('sendCabina', lang)}</button>
          <button type="button" className="btn icon ghost" aria-label={t('close', lang)} onClick={() => setTake(null)}><Icon name="close" size={16} /></button>
        </div>
      )}
      {cols.length === 0 ? <p className="small muted">{t('sesEmpty', lang)}</p> : (
        <div className="ses-scroll">
          <div className="ses-grid" style={{ ['--cols' as string]: cols.length }}>
            <span className="ses-corner small muted">{t('sesScenes', lang)}</span>
            {cols.map((tr) => (
              <div key={tr.id} className="ses-head" style={{ ['--tc' as string]: tr.color }}>
                <TrackBadge track={tr} size="sm" /><span className="ellipsis">{tr.name}</span>
                <button type="button" className={`ses-stop${st.playing[tr.id] ? ' live' : ''}${st.queued[tr.id] === null ? ' q' : ''}`} disabled={!st.playing[tr.id]}
                  onClick={() => launch({ [tr.id]: null })} aria-label={t('sesStopTrack', lang, { track: tr.name })}><Icon name="stop" size={12} /></button>
              </div>
            ))}
            {scenes.map((sc) => (
              <div key={sc.id} className="ses-row">
                <button type="button" className="ses-scene" style={{ ['--sc' as string]: sc.color ?? 'var(--ink-2)' }} onClick={() => sceneLaunch(sc)}
                  aria-label={t('sesLaunchScene', lang, { what: sceneName(sc) })}>
                  <Icon name="play" size={14} /><span className="ellipsis">{sceneName(sc)}</span><span className="mono small muted">{sc.bars}</span>
                </button>
                {cols.map((tr) => slot(tr, S.rangeLaunch(sc.from, sc.bars), sceneName(sc), S.rangeHasContent(tr, sc.from, sc.bars), tr.color))}
              </div>
            ))}
            {maxPats > 0 && <span className="ses-sub small muted">{t('sesPatterns', lang)}</span>}
            {Array.from({ length: maxPats }, (_, i) => (
              <div key={`p${i}`} className="ses-row">
                <span className="ses-scene blank" />
                {cols.map((tr) => {
                  const p = tr.patterns?.[i];
                  return p ? slot(tr, S.patternLaunch(p.id, p.bars), p.name, true, tr.color) : <span key={tr.id} className="ses-slot" />;
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// The arrangement view: one lane per track across the whole song, like a desktop studio's arrangement. Each run of
// bars with content is a block; a saved pattern shows its name where it sits. Tap a block (or a bar, then another)
// to select it; then duplicate, repeat to the end, copy or move it (tap where), save it as a pattern, or clear it.

import { useMemo, useState } from 'react';
import type { Lang, Song, Track } from '../domain/types';
import { songBars } from '../domain/factory';
import { sectionColor, sectionStartBar, sectionBars } from '../domain/arrange';
import * as K from '../domain/clips';
import { t } from './i18n';
import { Icon, TrackBadge } from './ui';
import AutoLane from './AutoLane';

type Sel = { trackId: string; from: number; to: number } | null;
type Pending = { kind: 'copy' | 'move' } | { kind: 'place'; patternId: string } | null;

export default function ClipLanes({ song, tracks, lang, step, by, trackId, onTrack, onApply, onSeek }: {
  song: Song;
  /** The lanes to show (all, or only the tracks in use). */
  tracks: Track[];
  lang: Lang;
  /** The step playing now, or -1. */
  step: number;
  by: string;
  trackId: string | null;
  onTrack: (id: string) => void;
  onApply: (fn: (s: Song) => Song) => void;
  /** Play from a bar. */
  onSeek: (bar: number) => void;
}) {
  const bars = songBars(song);
  const [sel, setSel] = useState<Sel>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const blocks = useMemo(() => new Map(song.tracks.map((tr) => [tr.id, K.laneBlocks(song, tr)])), [song]);
  const selTrack = song.tracks.find((tr) => tr.id === (sel?.trackId ?? trackId)) ?? song.tracks[0];
  const n = sel ? sel.to - sel.from + 1 : 0;

  const tap = (tr: Track, b: number) => {
    onTrack(tr.id);
    if (tr.kind === 'audio') { setSel(null); setPending(null); return; } // takes are lined up in the musician room
    if (pending && pending.kind !== 'place' && sel) {
      const src = sel;
      if (pending.kind === 'copy') onApply((s) => K.copyBars(s, src.trackId, src.from, src.to - src.from + 1, b, by));
      else if (pending.kind === 'move') onApply((s) => K.moveBars(s, src.trackId, src.from, src.to - src.from + 1, b, by));
      setSel({ trackId: src.trackId, from: b, to: b + (src.to - src.from) });
      setPending(null);
      return;
    }
    if (pending?.kind === 'place') {
      const p = tr.patterns?.find((x) => x.id === pending.patternId);
      if (p) {
        onApply((s) => K.placePattern(s, tr.id, p.id, b, by));
        setSel({ trackId: tr.id, from: b, to: b + p.bars - 1 });
      }
      setPending(null);
      return;
    }
    if (sel && sel.trackId === tr.id && sel.from === sel.to && b !== sel.from) {
      setSel({ trackId: tr.id, from: Math.min(sel.from, b), to: Math.max(sel.from, b) });
      return;
    }
    const blk = blocks.get(tr.id)?.find((x) => b >= x.from && b < x.from + x.bars);
    setSel(blk ? { trackId: tr.id, from: blk.from, to: blk.from + blk.bars - 1 } : { trackId: tr.id, from: b, to: b });
  };

  const act = (fn: (s: Song, x: NonNullable<Sel>) => Song, after?: Sel) => {
    if (!sel) return;
    const x = sel;
    onApply((s) => fn(s, x));
    if (after !== undefined) setSel(after);
  };

  const playBar = step >= 0 ? step / 16 : -1;
  const base = selTrack?.clips[0]?.kind === 'pattern' ? t('patBaseBeat', lang) : selTrack?.clips[0]?.kind === 'chords' ? t('patBaseChords', lang) : selTrack?.name ?? '';

  return (
    <section className="lanes-wrap" aria-label={t('arrangement', lang)}>
      <div className="lanes-bar" aria-live="polite">
        {pending ? (
          <>
            <span className="grow">{pending.kind === 'place' ? t('lanePickPlace', lang) : pending.kind === 'copy' ? t('lanePickCopy', lang) : t('lanePickMove', lang)}</span>
            <button type="button" className="btn small-btn ghost" onClick={() => setPending(null)}>{t('cancel', lang)}</button>
          </>
        ) : sel ? (
          <>
            <span className="lanes-what">{t('laneSel', lang, { track: song.tracks.find((x) => x.id === sel.trackId)?.name ?? '', from: sel.from + 1, to: sel.to + 1 })}</span>
            <button type="button" className="btn small-btn" disabled={sel.to + n >= 96} onClick={() => act((s, x) => K.copyBars(s, x.trackId, x.from, n, x.to + 1, by), { trackId: sel.trackId, from: sel.to + 1, to: sel.to + n })}>
              <Icon name="copy" size={16} /> {t('laneDuplicate', lang)}</button>
            <button type="button" className="btn small-btn" disabled={sel.to + 1 >= bars} onClick={() => act((s, x) => K.repeatBars(s, x.trackId, x.from, n, Math.floor((bars - x.to - 1) / n), by))}>
              <Icon name="repeat" size={16} /> {t('laneToEnd', lang)}</button>
            <button type="button" className="btn small-btn" onClick={() => setPending({ kind: 'copy' })}>{t('laneCopyTo', lang)}</button>
            <button type="button" className="btn small-btn" onClick={() => setPending({ kind: 'move' })}>{t('laneMoveTo', lang)}</button>
            <button type="button" className="btn small-btn" onClick={() => {
              const tr = song.tracks.find((x) => x.id === sel.trackId);
              if (tr) act((s, x) => K.savePattern(s, x.trackId, x.from, n, K.nextPatternName(tr, tr.clips[0]?.kind === 'pattern' ? t('patBaseBeat', lang) : tr.clips[0]?.kind === 'chords' ? t('patBaseChords', lang) : tr.name), by));
            }}><Icon name="star" size={16} /> {t('laneSave', lang)}</button>
            <button type="button" className="btn small-btn ghost" onClick={() => act((s, x) => K.clearBars(s, x.trackId, x.from, n, by))}><Icon name="trash" size={16} /> {t('laneClear', lang)}</button>
            <button type="button" className="btn icon ghost" onClick={() => setSel(null)} aria-label={t('close', lang)}><Icon name="close" size={16} /></button>
          </>
        ) : (
          <span className="small muted">{t('laneHint', lang)}</span>
        )}
      </div>

      <div className="lanes-scroll">
        <div className="lanes" style={{ ['--bars' as string]: bars }}>
          <div className="lane-head">
            <span className="lane-name" />
            <div className="lane-cells ruler">
              {song.sections.map((s) => (
                <span key={s.id} className="lane-sec" style={{ left: `calc(${sectionStartBar(s)} * var(--cw))`, width: `calc(${sectionBars(s)} * var(--cw))`, background: sectionColor(s) }}>{s.name}</span>
              ))}
              {Array.from({ length: bars }, (_, b) => (
                <button key={b} type="button" className="lane-num mono" onClick={() => onSeek(b)} title={t('laneFromBar', lang, { n: b + 1 })}>{b + 1}</button>
              ))}
            </div>
          </div>
          {tracks.map((tr) => (
            <div key={tr.id} className={`lane${tr.id === selTrack?.id ? ' on' : ''}`} style={{ ['--tc' as string]: tr.color }}>
              <button type="button" className="lane-name" onClick={() => onTrack(tr.id)}><TrackBadge track={tr} size="sm" /><span className="ellipsis">{tr.name}</span></button>
              <div className="lane-cells">
                {Array.from({ length: bars }, (_, b) => (
                  <button key={b} type="button" className={`lane-cell${b % 4 === 0 ? ' q' : ''}`} onClick={() => tap(tr, b)} aria-label={t('laneBar', lang, { track: tr.name, n: b + 1 })} />
                ))}
                {(blocks.get(tr.id) ?? []).map((k) => (
                  <span key={`${k.from}`} className={`lane-blk${k.pattern ? ' named' : ''}`} style={{ left: `calc(${k.from} * var(--cw) + 2px)`, width: `calc(${k.bars} * var(--cw) - 4px)` }}>
                    {k.pattern?.name ?? (k.label ? t('takeN', lang, { n: k.label }) : '')}
                  </span>
                ))}
                {sel?.trackId === tr.id && (
                  <span className="lane-sel" style={{ left: `calc(${sel.from} * var(--cw))`, width: `calc(${n} * var(--cw))` }} />
                )}
                {playBar >= 0 && <span className="lane-head-line" style={{ left: `calc(${playBar} * var(--cw))` }} />}
              </div>
            </div>
          ))}
          {selTrack && <AutoLane key={selTrack.id} track={selTrack} bars={bars} lang={lang} by={by} playBar={playBar} onApply={onApply} />}
        </div>
      </div>

      {selTrack && (
        <div className="lanes-pats">
          <span className="small muted">{t('patsOf', lang, { track: selTrack.name })}</span>
          {(selTrack.patterns ?? []).length === 0 && <span className="small muted">{t('patsNone', lang, { base })}</span>}
          {(selTrack.patterns ?? []).map((p) => (
            <span key={p.id} className={`pat-chip${pending?.kind === 'place' && pending.patternId === p.id ? ' on' : ''}`} style={{ ['--tc' as string]: selTrack.color }}>
              <button type="button" onClick={() => setPending(pending?.kind === 'place' && pending.patternId === p.id ? null : { kind: 'place', patternId: p.id })}
                title={t('patPlaceHint', lang)}>{p.name} <span className="mono small">{t('nBars', lang, { n: p.bars })}</span></button>
              <button type="button" className="pat-x" aria-label={t('patForget', lang, { name: p.name })}
                onClick={() => {
                  if (confirmDel !== p.id) { setConfirmDel(p.id); window.setTimeout(() => setConfirmDel((c) => (c === p.id ? null : c)), 3000); return; }
                  setConfirmDel(null);
                  onApply((s) => K.deletePattern(s, selTrack.id, p.id, by));
                }}>{confirmDel === p.id ? t('patForgetSure', lang) : <Icon name="close" size={14} />}</button>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}


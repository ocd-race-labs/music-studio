// The automation lane: under the arrangement, one curve of the selected track (volume, filter, room, echo or pan)
// drawn across the whole song. Tap empty space to add a point, drag a point to move it, tap a point to take it away.
// A drag is drawn locally and lands as one undo step when the finger lifts.

import { useRef, useState } from 'react';
import type { AutoParam, AutoPoint, Lang, Song, Track } from '../domain/types';
import { BAR_TICKS, STEP_TICKS } from '../domain/types';
import { AUTO_PARAMS, autoDef, setAutomation, tidyPoints } from '../domain/automation';
import { t } from './i18n';
import { Icon } from './ui';

const H = 112;

export default function AutoLane({ track, bars, lang, by, playBar, onApply }: {
  track: Track;
  bars: number;
  lang: Lang;
  by: string;
  playBar: number;
  onApply: (fn: (s: Song) => Song) => void;
}) {
  const [param, setParam] = useState<AutoParam>('volume');
  const [draft, setDraft] = useState<AutoPoint[] | null>(null);
  const drag = useRef<{ idx: number; moved: boolean; x0: number; y0: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const d = autoDef(param);
  const saved = track.automation?.[param] ?? [];
  const pts = draft ?? saved;
  const total = bars * BAR_TICKS;
  const y = (v: number) => (1 - (v - d.min) / (d.max - d.min)) * 100;
  const x = (tick: number) => (tick / total) * 100;
  const neutralY = y(d.neutral);

  const at = (e: React.PointerEvent): AutoPoint => {
    const r = box.current!.getBoundingClientRect();
    const fx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const fy = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    return { tick: Math.round((fx * total) / STEP_TICKS) * STEP_TICKS, v: d.max - fy * (d.max - d.min) };
  };
  const commit = (next: AutoPoint[]) => {
    setDraft(null);
    const id = track.id, p = param;
    onApply((s) => setAutomation(s, id, p, next, by));
  };

  const down = (e: React.PointerEvent) => {
    e.preventDefault();
    box.current?.setPointerCapture(e.pointerId);
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (target) {
      drag.current = { idx: Number(target.dataset.i), moved: false, x0: e.clientX, y0: e.clientY };
      setDraft(saved);
      return;
    }
    const next = tidyPoints(param, [...saved, at(e)]);
    const p = at(e);
    const idx = next.findIndex((q) => q.tick === p.tick);
    drag.current = { idx, moved: true, x0: e.clientX, y0: e.clientY };
    setDraft(next);
  };
  const move = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g || !draft) return;
    if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 6) return;
    g.moved = true;
    const p = at(e);
    const prev = draft[g.idx - 1], next = draft[g.idx + 1];
    // A point stays between its neighbours, so dragging never reorders the curve.
    const tick = Math.min(next ? next.tick - STEP_TICKS : total, Math.max(prev ? prev.tick + STEP_TICKS : 0, p.tick));
    setDraft(draft.map((q, i) => (i === g.idx ? { tick, v: Math.min(d.max, Math.max(d.min, p.v)) } : q)));
  };
  const up = () => {
    const g = drag.current;
    drag.current = null;
    if (!g || !draft) return;
    commit(g.moved ? draft : draft.filter((_, i) => i !== g.idx));
  };

  const line = pts.length
    ? [`0,${y(pts[0].v)}`, ...pts.map((p) => `${x(p.tick)},${y(p.v)}`), `100,${y(pts[pts.length - 1].v)}`].join(' ')
    : '';
  const label = (p: AutoParam) => t(`auto_${p}` as 'auto_volume', lang);

  return (
    <div className="lane auto-row" style={{ ['--tc' as string]: track.color }}>
      <div className="lane-name auto-name">
        <span className="small muted">{t('autoTitle', lang)}</span>
        <select className="auto-pick" value={param} onChange={(e) => setParam(e.target.value as AutoParam)} aria-label={t('autoTitle', lang)}>
          {AUTO_PARAMS.map((p) => (
            <option key={p.id} value={p.id}>{label(p.id)}{track.automation?.[p.id]?.length ? ' •' : ''}</option>
          ))}
        </select>
        {saved.length > 0 && (
          <button type="button" className="btn small-btn ghost auto-clear" onClick={() => commit([])}><Icon name="trash" size={14} /> {t('autoClear', lang)}</button>
        )}
      </div>
      <div className="lane-cells auto-cells" ref={box} style={{ height: H }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setDraft(null); }}
        role="application" aria-label={t('autoAria', lang, { what: label(param), track: track.name })}>
        {Array.from({ length: bars }, (_, b) => <span key={b} className={`auto-bar${b % 4 === 0 ? ' q' : ''}`} style={{ left: `${(b / bars) * 100}%` }} />)}
        <span className="auto-mid" style={{ top: `${neutralY}%` }} />
        <svg className="auto-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {line && <polyline points={line} fill="none" stroke="var(--tc)" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
        </svg>
        {pts.map((p, i) => (
          <span key={`${p.tick}-${i}`} data-i={i} className="auto-pt" style={{ left: `${x(p.tick)}%`, top: `${y(p.v)}%` }} />
        ))}
        {pts.length === 0 && <span className="auto-empty small muted">{t('autoEmpty', lang)}</span>}
        {playBar >= 0 && <span className="lane-head-line" style={{ left: `calc(${playBar} * var(--cw))` }} />}
      </div>
    </div>
  );
}

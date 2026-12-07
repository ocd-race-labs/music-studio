// The sampler: load one of your recordings (record it here, import it, or use a take of this song), cut it into
// slices by its hits or in equal parts, and play the slices as pads. Each slice is a row of the beat grid below.

import { useEffect, useRef, useState } from 'react';
import type { Lang, Recording, Slice, Track } from '../domain/types';
import { MIN_SLICE_MS, sliceKey } from '../domain/sampler';
import { t } from './i18n';
import { Icon } from './ui';

export type SampleRec = null | { phase: 'rec'; seconds: number; level: number } | { phase: 'saving' };

const PAD_HUES = ['#2DD4BF', '#38BDF8', '#A78BFA', '#F0509E', '#FB7185', '#FBBF24', '#4ADE80', '#F97316'];
const padColor = (i: number): string => PAD_HUES[i % PAD_HUES.length];

function SliceWave({ buffer, slices, sel, durationMs, onEdge }: {
  buffer: AudioBuffer | undefined;
  slices: Slice[];
  sel: string | null;
  durationMs: number;
  onEdge: (id: string, edge: 'start' | 'end', ms: number, done: boolean) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; edge: 'start' | 'end' } | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = c.clientWidth, h = c.clientHeight, dpr = window.devicePixelRatio || 1;
    c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    g.clearRect(0, 0, w, h);
    if (!buffer) return;
    const data = buffer.getChannelData(0);
    const per = Math.max(1, Math.floor(data.length / w));
    g.fillStyle = getComputedStyle(c).color;
    for (let x = 0; x < w; x++) {
      let peak = 0;
      for (let i = x * per; i < Math.min(data.length, (x + 1) * per); i += 4) peak = Math.max(peak, Math.abs(data[i]));
      const bh = Math.max(1, peak * h * 0.92);
      g.fillRect(x, (h - bh) / 2, 1, bh);
    }
  }, [buffer]);
  const msAt = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * durationMs;
  };
  const pct = (ms: number) => `${(ms / Math.max(1, durationMs)) * 100}%`;
  return (
    <div className="smp-wave" ref={box}
      onPointerMove={(e) => { const d = drag.current; if (d) onEdge(d.id, d.edge, msAt(e.clientX), false); }}
      onPointerUp={(e) => { const d = drag.current; drag.current = null; if (d) onEdge(d.id, d.edge, msAt(e.clientX), true); }}
      onPointerCancel={() => { drag.current = null; }}>
      {slices.map((s, i) => (
        <span key={s.id} className={`smp-region${s.id === sel ? ' sel' : ''}`} style={{ left: pct(s.start_ms), width: pct(s.end_ms - s.start_ms), ['--pc' as string]: padColor(i) }}>
          <b>{s.name}</b>
        </span>
      ))}
      <canvas ref={ref} aria-hidden="true" />
      {slices.filter((s) => s.id === sel).flatMap((s) => (['start', 'end'] as const).map((edge) => (
        <span key={edge} className={`smp-edge ${edge}`} style={{ left: pct(edge === 'start' ? s.start_ms : s.end_ms) }}
          onPointerDown={(e) => { e.preventDefault(); box.current?.setPointerCapture(e.pointerId); drag.current = { id: s.id, edge }; }} />
      )))}
    </div>
  );
}

export default function SamplerPanel({ track, lang, rec, sources, buffer, onRecord, onStopRecord, onImport, onUse, onChop, onSlices, onPad }: {
  track: Track;
  lang: Lang;
  rec: SampleRec;
  sources: Recording[];
  buffer: AudioBuffer | undefined;
  onRecord: () => void;
  onStopRecord: () => void;
  onImport: () => void;
  onUse: (r: Recording) => void;
  onChop: (how: 'hits' | 4 | 8 | 16) => void;
  onSlices: (slices: Slice[], group?: string) => void;
  onPad: (soundKey: string) => void;
}) {
  const smp = track.sampler!;
  const slices = smp.slices;
  const [sel, setSel] = useState<string | null>(null);
  const [draft, setDraft] = useState<Slice[] | null>(null);
  const shown = draft ?? slices;
  const cur = shown.find((s) => s.id === sel) ?? null;
  const [picking, setPicking] = useState(false);
  const patch = (id: string, p: Partial<Slice>, group?: string) => onSlices(slices.map((s) => (s.id === id ? { ...s, ...p } : s)), group);
  const edge = (id: string, which: 'start' | 'end', ms: number, end: boolean) => {
    const next = slices.map((s) => {
      if (s.id !== id) return s;
      return which === 'start' ? { ...s, start_ms: Math.min(ms, s.end_ms - MIN_SLICE_MS) } : { ...s, end_ms: Math.max(ms, s.start_ms + MIN_SLICE_MS) };
    });
    if (end) { setDraft(null); onSlices(next); } else setDraft(next);
  };
  const split = (s: Slice) => {
    const mid = Math.round((s.start_ms + s.end_ms) / 2);
    onSlices([...slices.filter((x) => x.id !== s.id), { ...s, end_ms: mid }, { ...s, id: crypto.randomUUID().slice(0, 8), name: '', start_ms: mid }]);
  };
  const fmt = (ms: number) => `${(ms / 1000).toFixed(2)} s`;
  const recording = rec?.phase === 'rec';

  const loadBar = (
    <div className="row wrap smp-load">
      {recording ? (
        <button type="button" className="btn small-btn smp-rec on" onClick={onStopRecord}><Icon name="stop" size={16} /> {t('smpRecStop', lang)} <span className="mono">{rec.seconds.toFixed(1)} s</span>
          <i className="smp-level" style={{ width: `${Math.min(100, rec.level * 300)}%` }} /></button>
      ) : (
        <button type="button" className="btn small-btn smp-rec" disabled={rec?.phase === 'saving'} onClick={onRecord}><i className="rec-dot" /> {t('smpRecord', lang)}</button>
      )}
      <button type="button" className="btn small-btn" disabled={!!rec} onClick={onImport}><Icon name="upload" size={16} /> {t('importAudio', lang)}</button>
      {sources.length > 0 && (
        <button type="button" className="btn small-btn" disabled={!!rec} aria-expanded={picking} onClick={() => setPicking((v) => !v)}><Icon name="mic" size={16} /> {t('smpUseTake', lang)}</button>
      )}
      {rec?.phase === 'saving' && <span className="small muted">{t('recSaving', lang)}</span>}
    </div>
  );

  return (
    <section className="smp" aria-label={t('sampler', lang)}>
      <div className="row wrap smp-top">
        <strong>{t('sampler', lang)}</strong>
        <span className="small muted grow">{smp.recording_id ? t('smpHint', lang) : t('smpEmpty', lang)}</span>
      </div>
      {loadBar}
      {picking && (
        <div className="smp-sources" role="list">
          {sources.map((r) => (
            <button key={r.id} type="button" role="listitem" className="btn small-btn ghost" onClick={() => { setPicking(false); onUse(r); }}>
              {new Date(r.created_at).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' })} · {fmt(r.duration_ms ?? 0)}
            </button>
          ))}
        </div>
      )}
      {smp.recording_id && (
        <>
          <div className="row wrap smp-chop">
            <span className="small muted">{t('smpCut', lang)}</span>
            <button type="button" className="btn small-btn" onClick={() => onChop('hits')}>{t('smpByHits', lang)}</button>
            {([4, 8, 16] as const).map((n) => <button key={n} type="button" className="btn small-btn" onClick={() => onChop(n)}>{t('smpEven', lang, { n })}</button>)}
          </div>
          <SliceWave buffer={buffer} slices={shown} sel={sel} durationMs={smp.duration_ms} onEdge={edge} />
          <div className="smp-pads">
            {shown.map((s, i) => (
              <button key={s.id} type="button" className={`smp-pad${s.id === sel ? ' sel' : ''}`} style={{ ['--pc' as string]: padColor(i) }}
                onPointerDown={() => { setSel(s.id); onPad(sliceKey(s.id)); }} aria-label={t('smpPad', lang, { name: s.name })}>
                <span className="ellipsis">{s.name}</span>
              </button>
            ))}
          </div>
          {cur && (
            <div className="smp-edit row wrap">
              <input className="field smp-name" value={cur.name} maxLength={16} aria-label={t('smpName', lang)}
                onChange={(e) => patch(cur.id, { name: e.target.value }, `sname:${cur.id}`)} />
              <span className="small muted mono">{fmt(cur.start_ms)} – {fmt(cur.end_ms)}</span>
              <span className="smp-nudge" role="group" aria-label={t('smpStart', lang)}>
                <span className="small muted">{t('smpStart', lang)}</span>
                <button type="button" className="btn small-btn" onClick={() => patch(cur.id, { start_ms: cur.start_ms - 10 }, `sstart:${cur.id}`)}>−10 ms</button>
                <button type="button" className="btn small-btn" onClick={() => patch(cur.id, { start_ms: Math.min(cur.end_ms - MIN_SLICE_MS, cur.start_ms + 10) }, `sstart:${cur.id}`)}>+10 ms</button>
              </span>
              <span className="smp-nudge" role="group" aria-label={t('smpEnd', lang)}>
                <span className="small muted">{t('smpEnd', lang)}</span>
                <button type="button" className="btn small-btn" onClick={() => patch(cur.id, { end_ms: Math.max(cur.start_ms + MIN_SLICE_MS, cur.end_ms - 10) }, `send:${cur.id}`)}>−10 ms</button>
                <button type="button" className="btn small-btn" onClick={() => patch(cur.id, { end_ms: cur.end_ms + 10 }, `send:${cur.id}`)}>+10 ms</button>
              </span>
              <label className="row smp-gain"><span className="small muted">{t('volume', lang)}</span>
                <input type="range" min={0} max={2} step={0.05} value={cur.gain} onChange={(e) => patch(cur.id, { gain: Number(e.target.value) }, `sgain:${cur.id}`)} />
              </label>
              <button type="button" className="btn small-btn" disabled={cur.end_ms - cur.start_ms < MIN_SLICE_MS * 2} onClick={() => split(cur)}>{t('smpSplit', lang)}</button>
              <button type="button" className="btn small-btn ghost" onClick={() => { onSlices(slices.filter((x) => x.id !== cur.id)); setSel(null); }}><Icon name="trash" size={14} /> {t('takeOff', lang)}</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

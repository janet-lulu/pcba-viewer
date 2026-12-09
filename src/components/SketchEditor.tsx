import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../store';
import { area, bbox, centerPolygon, scalePolygonAt, selfIntersects, type Point2D } from '../polygon';
import Icon from './Icon';

function SketchNum({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) setText(String(Math.round(value * 1000) / 1000));
  }, [value, focus]);
  return (
    <input
      type="number"
      step={0.5}
      value={text}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      onChange={(e) => {
        setText(e.target.value);
        const v = parseFloat(e.target.value);
        if (isFinite(v)) onChange(v);
      }}
    />
  );
}

export default function SketchEditor() {
  const { t } = useTranslation();
  const sketch = useStore((s) => s.sketch);
  const closeSketch = useStore((s) => s.closeSketch);
  const finishSketch = useStore((s) => s.finishSketch);

  const [points, setPoints] = useState<Point2D[]>(() => sketch?.points ?? []);
  const [sel, setSel] = useState<number | null>(null);
  const [snap, setSnap] = useState<number>(1);
  const [dragScale, setDragScale] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drag = useRef<
    | { type: 'vertex'; index: number }
    | { type: 'scale'; points: Point2D[]; center: Point2D; d0: number }
    | null
  >(null);

  useEffect(() => {
    if (sketch) {
      setPoints(sketch.points);
      setSel(null);
      setDragScale(null);
    }
  }, [sketch?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // 視窗範圍於開啟時固定，拖曳頂點時畫布不會跳動
  const view = useMemo(() => {
    const pts = sketch?.points?.length ? sketch.points : ([[0, 0]] as Point2D[]);
    const b = bbox(pts);
    const half = Math.max(b.size[0], b.size[1], 36) * 0.9 + 10;
    return { cx: b.center[0], cz: b.center[1], half };
  }, [sketch?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!sketch) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeSketch();
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        sel !== null &&
        !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '')
      ) {
        e.preventDefault();
        setPoints((pts) => pts.filter((_, k) => k !== sel));
        setSel(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sketch, sel, closeSketch]);

  if (!sketch) return null;

  const vb = [view.cx - view.half, view.cz - view.half, view.half * 2, view.half * 2];
  const round = (v: number) => (snap > 0 ? Math.round(v / snap) * snap : Math.round(v * 100) / 100);

  const toRaw = (e: React.PointerEvent<SVGSVGElement>): Point2D => {
    const r = svgRef.current!.getBoundingClientRect();
    const x = vb[0] + ((e.clientX - r.left) / r.width) * vb[2];
    const z = vb[1] + ((e.clientY - r.top) / r.height) * vb[3];
    return [x, z];
  };

  const toLocal = (e: React.PointerEvent<SVGSVGElement>): Point2D => {
    const [x, z] = toRaw(e);
    return [round(x), round(z)];
  };

  const crossing = points.length >= 3 && selfIntersects(points);
  const tooFew = points.length < 3;
  const flat = !tooFew && Math.abs(area(points)) < 1;
  const error = tooFew ? t('sketchErrFew') : crossing ? t('sketchErrCross') : flat ? t('sketchErrArea') : null;

  const onCanvasDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const ds = (e.target as HTMLElement).dataset;
    if (ds.vertex || ds.handle) return;
    const p = toLocal(e);
    let at = points.length;
    let best = (view.half * 2 * 6) / 500;
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len2 = dx * dx + dz * dz || 1;
      const param = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2));
      const d = Math.hypot(p[0] - (a[0] + param * dx), p[1] - (a[1] + param * dz));
      if (d < best) {
        best = d;
        at = i + 1;
      }
    });
    const next = [...points.slice(0, at), p, ...points.slice(at)];
    setPoints(next);
    setSel(at);
  };

  const onVertexDown = (i: number) => (e: React.PointerEvent<SVGRectElement>) => {
    e.stopPropagation();
    setSel(i);
    drag.current = { type: 'vertex', index: i };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const onScaleDown = (corner: Point2D) => (e: React.PointerEvent<SVGCircleElement>) => {
    e.stopPropagation();
    if (points.length < 3) return;
    const { center } = bbox(points);
    const d0 = Math.hypot(corner[0] - center[0], corner[1] - center[1]);
    if (d0 < 1e-3) return;
    drag.current = { type: 'scale', points, center, d0 };
    setDragScale(100);
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    if (d.type === 'vertex') {
      const p = toLocal(e);
      setPoints((pts) => pts.map((q, i) => (i === d.index ? p : q)));
    } else {
      const [x, z] = toRaw(e);
      const d1 = Math.hypot(x - d.center[0], z - d.center[1]);
      const factor = Math.max(0.1, d1 / d.d0);
      setDragScale(Math.round(factor * 100));
      setPoints(scalePolygonAt(d.points, d.center, factor));
    }
  };

  const onUp = () => {
    drag.current = null;
    setDragScale(null);
  };

  const removeAt = (i: number) => {
    setPoints((pts) => pts.filter((_, k) => k !== i));
    setSel(null);
  };

  const setCoord = (i: number, axis: 0 | 1) => (v: number) =>
    setPoints((pts) => pts.map((q, k) => (k === i ? (axis === 0 ? [v, q[1]] : [q[0], v]) : q)));

  const b = !tooFew ? bbox(points) : null;
  const grid = view.half > 50 ? 10 : 5;
  const ext = view.half * 4;
  const lines: ['v' | 'h', number][] = [];
  for (let g = Math.ceil((view.cx - ext) / grid) * grid; g <= view.cx + ext; g += grid) lines.push(['v', g]);
  for (let g = Math.ceil((view.cz - ext) / grid) * grid; g <= view.cz + ext; g += grid) lines.push(['h', g]);

  const editing = !!sketch.shapeId;

  return (
    <div className="modal-backdrop" onClick={closeSketch}>
      <div className="modal-card sketch-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="sketch-title">{editing ? t('sketchEditTitle') : t('sketchNewTitle')}</div>
            <div className="muted small">{t('sketchDesc')}</div>
          </div>
          <span className="spacer" />
          <button className="btn-close" aria-label={t('close')} onClick={closeSketch}>
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="sketch-body">
          <div className="sketch-canvas">
            <svg
              ref={svgRef}
              viewBox={vb.join(' ')}
              preserveAspectRatio="xMidYMid meet"
              onPointerDown={onCanvasDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
            >
              {lines.map(([type, g], i) =>
                type === 'v' ? (
                  <line
                    key={i}
                    x1={g}
                    x2={g}
                    y1={view.cz - ext}
                    y2={view.cz + ext}
                    className={g === 0 ? 'sketch-axis' : 'sketch-grid'}
                    strokeWidth={g === 0 ? view.half / 240 : view.half / 380}
                  />
                ) : (
                  <line
                    key={i}
                    y1={g}
                    y2={g}
                    x1={view.cx - ext}
                    x2={view.cx + ext}
                    className={g === 0 ? 'sketch-axis' : 'sketch-grid'}
                    strokeWidth={g === 0 ? view.half / 240 : view.half / 380}
                  />
                ),
              )}
              <polygon
                points={points.map(([x, z]) => `${x},${z}`).join(' ')}
                fill={error ? 'rgba(229, 72, 77, .2)' : 'rgba(59, 130, 246, .25)'}
                stroke={error ? 'var(--danger)' : 'var(--accent)'}
                strokeWidth={view.half / 140}
                strokeLinejoin="round"
              />
              {b && (
                <g>
                  <rect
                    x={b.min[0]}
                    y={b.min[1]}
                    width={b.size[0]}
                    height={b.size[1]}
                    fill="none"
                    stroke="var(--muted)"
                    strokeWidth={view.half / 260}
                    strokeDasharray={`${view.half / 35} ${view.half / 45}`}
                    pointerEvents="none"
                    opacity={0.7}
                  />
                  {(
                    [
                      [b.min[0], b.min[1], 'nwse-resize'],
                      [b.max[0], b.min[1], 'nesw-resize'],
                      [b.max[0], b.max[1], 'nwse-resize'],
                      [b.min[0], b.max[1], 'nesw-resize'],
                    ] as [number, number, string][]
                  ).map(([cx, cz, cursor], idx) => (
                    <circle
                      key={idx}
                      data-handle="1"
                      cx={cx}
                      cy={cz}
                      r={view.half / 34}
                      fill="var(--accent2)"
                      stroke="#ffffff"
                      strokeWidth={view.half / 200}
                      style={{ cursor }}
                      onPointerDown={onScaleDown([cx, cz])}
                    />
                  ))}
                </g>
              )}
              {points.map(([x, z], i) => (
                <g key={i}>
                  <rect
                    data-vertex="1"
                    x={x - view.half / 36}
                    y={z - view.half / 36}
                    width={view.half / 18}
                    height={view.half / 18}
                    rx={view.half / 140}
                    fill={i === sel ? 'var(--accent)' : 'var(--panel)'}
                    stroke={i === sel ? '#ffffff' : 'var(--accent)'}
                    strokeWidth={view.half / 180}
                    style={{ cursor: 'grab' }}
                    onPointerDown={onVertexDown(i)}
                  />
                  <text
                    x={x + view.half / 26}
                    y={z - view.half / 26}
                    fontSize={view.half / 13}
                    fontWeight="600"
                    fill="var(--text)"
                    pointerEvents="none"
                  >
                    {i + 1}
                  </text>
                </g>
              ))}
            </svg>
            <div className="sketch-axes">
              {t('sketchAxesHint')}
              {dragScale !== null ? ` · ${t('scaleLabel')}: ${dragScale}%` : ''}
            </div>
          </div>

          <div className="sketch-side">
            <label className="field">
              <span>{t('sketchSnap')}</span>
              <select className="lang" value={snap} onChange={(e) => setSnap(Number(e.target.value))}>
                <option value={1}>1 mm</option>
                <option value={0.5}>0.5 mm</option>
                <option value={5}>5 mm</option>
                <option value={0}>{t('sketchNoSnap')}</option>
              </select>
            </label>
            <div className="sketch-list-head">
              <span className="section-title" style={{ margin: 0 }}>
                {t('sketchVerticesCount', { count: points.length })}
              </span>
              {b && (
                <span className="muted small" style={{ margin: 0 }}>
                  {Math.round(b.size[0] * 10) / 10} × {Math.round(b.size[1] * 10) / 10} mm
                </span>
              )}
            </div>
            <div className="vertex-list">
              {points.map((p, i) => (
                <div key={i} className={`vertex-row${i === sel ? ' sel' : ''}`} onFocusCapture={() => setSel(i)}>
                  <span className="vn">{i + 1}</span>
                  <SketchNum value={p[0]} onChange={setCoord(i, 0)} />
                  <SketchNum value={p[1]} onChange={setCoord(i, 1)} />
                  <button
                    className="icon-btn"
                    disabled={points.length <= 3}
                    title={t('delete')}
                    onClick={() => removeAt(i)}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            {error && <div className="sketch-error">{error}</div>}
          </div>
        </div>

        <div className="sketch-foot">
          <button className="btn" onClick={closeSketch}>
            {t('cancel')}
          </button>
          <button className="btn primary" disabled={!!error} onClick={() => finishSketch(centerPolygon(points))}>
            {editing ? t('sketchApply') : t('sketchCreate')}
          </button>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../store';
import type { Shape, Vec3 } from '../types';
import Icon from './Icon';

function NumInput({ value, onCommit, min, step = 0.1 }: { value: number; onCommit: (v: number) => void; min?: number; step?: number }) {
  const [text, setText] = useState(String(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setText(String(Math.round(value * 1000) / 1000)); }, [value, focus]);
  return (
    <input
      type="number"
      step={step}
      value={text}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      onChange={(e) => {
        setText(e.target.value);
        let v = parseFloat(e.target.value);
        if (!isFinite(v)) return;
        if (min !== undefined) v = Math.max(min, v);
        onCommit(v);
      }}
    />
  );
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="field"><span>{label}</span><div>{children}</div></label>
);

function Vec3Input({ label, value, onChange }: { label: string; value: Vec3; onChange: (v: Vec3) => void }) {
  return (
    <Field label={label}>
      <div className="vec3">
        {(['X', 'Y', 'Z'] as const).map((a, i) => (
          <div key={a} className="vec-cell"><em>{a}</em>
            <NumInput value={value[i]} onCommit={(v) => { const n = [...value] as Vec3; n[i] = v; onChange(n); }} />
          </div>
        ))}
      </div>
    </Field>
  );
}

function Editor({ shape }: { shape: Shape }) {
  const { t } = useTranslation();
  const { updateShape, updateParams } = useStore.getState();
  const p = shape.params;
  const k = (f: string) => `${shape.id}:${f}`;
  const hLabel = shape.kind === '2d' ? t('thickness') : t('height');
  const num = (f: keyof typeof p, label: string, min = 0.01) => (
    <Field label={label}><NumInput value={(p[f] as number) ?? 1} min={min} onCommit={(v) => updateParams(shape.id, { [f]: v }, k(f))} /></Field>
  );
  const pts = p.points ?? [];
  const setPts = (n: [number, number][], key?: string) => updateParams(shape.id, { points: n }, key);

  return (
    <div className="inspector">
      <Field label={t('name')}><input value={shape.name} onChange={(e) => updateShape(shape.id, { name: e.target.value }, k('name'))} /></Field>
      <Field label={t('type')}><span className="badge">{shape.kind.toUpperCase()} · {t(shape.type === 'box' ? 'cuboid' : shape.type)}</span></Field>

      <div className="section-title">{t('dimensions')}</div>
      {(shape.type === 'circle' || shape.type === 'sphere' || shape.type === 'cylinder') && num('radius', t('radius'))}
      {(shape.type === 'rect' || shape.type === 'box') && <>{num('width', t('width'))}{num('depth', t('depth'))}</>}
      {shape.type !== 'sphere' && num('height', hLabel)}

      {shape.type === 'polygon' && (
        <>
          <div className="section-title-row">
            <div className="section-title">{t('vertices')}</div>
            <button className="btn sm" onClick={() => useStore.getState().openSketchForEdit(shape.id)}>
              {t('sketchEditBtn')}
            </button>
          </div>
          <div className="pts-wrap"><table className="pts">
            <tbody>
              {pts.map((pt, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td><NumInput value={pt[0]} onCommit={(v) => setPts(pts.map((q, j) => (j === i ? [v, q[1]] : q)), k(`px${i}`))} /></td>
                  <td><NumInput value={pt[1]} onCommit={(v) => setPts(pts.map((q, j) => (j === i ? [q[0], v] : q)), k(`pz${i}`))} /></td>
                  <td><button className="icon-btn" disabled={pts.length <= 3} onClick={() => setPts(pts.filter((_, j) => j !== i))}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table></div>
          <button className="btn sm" onClick={() => {
            const last = pts[pts.length - 1] ?? [0, 0];
            setPts([...pts, [last[0] + 2, last[1] + 2]]);
          }}>＋ {t('addPoint')}</button>
        </>
      )}

      <div className="section-title">{t('position')}</div>
      <Vec3Input label="" value={shape.position} onChange={(v) => updateShape(shape.id, { position: v }, k('pos'))} />
      <div className="section-title">{t('rotation')}</div>
      <Vec3Input label="" value={shape.rotation} onChange={(v) => updateShape(shape.id, { rotation: v }, k('rot'))} />

      <div className="section-title">{t('color')}</div>
      <Field label={t('color')}><input type="color" value={shape.color} onChange={(e) => updateShape(shape.id, { color: e.target.value }, k('color'))} /></Field>
      <Field label={t('opacity')}>
        <div className="range-row">
          <input type="range" min={0.1} max={1} step={0.05} value={shape.opacity} onChange={(e) => updateShape(shape.id, { opacity: parseFloat(e.target.value) }, k('op'))} />
          <span className="range-val">{Math.round(shape.opacity * 100)}%</span>
        </div>
      </Field>
    </div>
  );
}

export default function Inspector() {
  const { t } = useTranslation();
  const shape = useStore((s) => s.shapes.find((x) => x.id === s.selectedId));
  const { duplicateShape, removeShape } = useStore.getState();
  return (
    <aside className="right">
      <div className="panel-title">
        <span>{t('properties')}</span>
        {shape && (
          <div className="panel-actions">
            <button className="panel-icon-btn" title={t('duplicate')} onClick={() => duplicateShape(shape.id)}>
              <Icon name="copy" size={16} />
            </button>
            <button className="panel-icon-btn danger" title={`${t('delete')} (Delete)`} onClick={() => removeShape(shape.id)}>
              <Icon name="trash" size={16} />
            </button>
          </div>
        )}
      </div>
      <div className="panel-body">{shape ? <Editor shape={shape} /> : <div className="muted pad">{t('noSelection')}</div>}</div>
    </aside>
  );
}

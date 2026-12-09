import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../store';
import type { LayerNode, PaletteItem } from '../types';
import Icon from './Icon';

function LayerRow({ node, depth }: { node: LayerNode; depth: number }) {
  const visible = useStore((s) => s.layerVisible[node.id] ?? true);
  const toggle = useStore((s) => s.toggleLayer);
  const [open, setOpen] = useState(depth < 1);
  const has = node.children.length > 0;
  return (
    <>
      <div className="layer-row" style={{ paddingLeft: 8 + depth * 14 }}>
        <span className="caret" onClick={() => has && setOpen(!open)}>{has ? (open ? '▾' : '▸') : ''}</span>
        <input type="checkbox" checked={visible} onChange={(e) => toggle(node.id, e.target.checked)} title="visible" />
        <span className={'lname' + (visible ? '' : ' off')} title={node.name}>{node.isMesh ? '▪ ' : ''}{node.name}</span>
      </div>
      {open && node.children.map((c) => <LayerRow key={c.id} node={c} depth={depth + 1} />)}
    </>
  );
}

function LayersTab() {
  const { t } = useTranslation();
  const layers = useStore((s) => s.layers);
  return (
    <>
      <div className="tree">
        {layers.length === 0 ? <div className="muted pad">{t('noLayers')}</div> : layers.map((l) => <LayerRow key={l.id} node={l} depth={0} />)}
      </div>
    </>
  );
}

const PALETTE: { kind: '2d' | '3d'; items: { label: string; item: PaletteItem; icon: string }[] }[] = [
  {
    kind: '2d',
    items: [
      { label: 'circle', icon: '●', item: { kind: '2d', type: 'circle' } },
      { label: 'square', icon: '■', item: { kind: '2d', type: 'rect', variant: 'square' } },
      { label: 'rect', icon: '▬', item: { kind: '2d', type: 'rect', variant: 'cuboid' } },
      { label: 'polygon', icon: '⬟', item: { kind: '2d', type: 'polygon' } },
    ],
  },
  {
    kind: '3d',
    items: [
      { label: 'sphere', icon: '◉', item: { kind: '3d', type: 'sphere' } },
      { label: 'cylinder', icon: '⏺', item: { kind: '3d', type: 'cylinder' } },
      { label: 'cube', icon: '◼', item: { kind: '3d', type: 'box', variant: 'cube' } },
      { label: 'cuboid', icon: '▰', item: { kind: '3d', type: 'box', variant: 'cuboid' } },
      { label: 'polygon', icon: '⬢', item: { kind: '3d', type: 'polygon' } },
    ],
  },
];

function ShapesTab() {
  const { t } = useTranslation();
  const add = useStore((s) => s.addShape);
  const openSketchForNew = useStore((s) => s.openSketchForNew);
  const shapes = useStore((s) => s.shapes);
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  const remove = useStore((s) => s.removeShape);
  const update = useStore((s) => s.updateShape);
  return (
    <>
      <div className="section-title">{t('addShape')}</div>
      {PALETTE.map((g) => (
        <div key={g.kind} className="palette-group">
          <div className="muted small">{t(g.kind)}</div>
          <div className="palette">
            {g.items.map((i) => (
              <button
                key={i.label}
                className="pal-btn"
                onClick={() => (i.item.type === 'polygon' ? openSketchForNew(i.item.kind) : add(i.item))}
                title={t(i.label)}
              >
                <span className="pal-icon">{i.icon}</span>
                <span>{t(i.label)}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="section-title">{t('shapeList')} ({shapes.length})</div>
      <div className="shape-list">
        {shapes.length === 0 && <div className="muted pad">{t('noShapes')}</div>}
        {shapes.map((s) => (
          <div key={s.id} className={'shape-item' + (s.id === selectedId ? ' sel' : '')} onClick={() => select(s.id)}>
            <span className="swatch" style={{ background: s.color }} />
            <span className="sname">{s.name}</span>
            <span className="tag">{s.kind.toUpperCase()}</span>
            <button className="icon-btn" title={t('visible')} onClick={(e) => { e.stopPropagation(); update(s.id, { visible: !s.visible }); }}>{s.visible ? <Icon name="eye" size={15} /> : <Icon name="eyeOff" size={15} />}</button>
            <button className="icon-btn" title={t('delete')} onClick={(e) => { e.stopPropagation(); remove(s.id); }}>✕</button>
          </div>
        ))}
      </div>
    </>
  );
}

export default function LeftPanel() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'layers' | 'shapes'>('layers');
  return (
    <aside className="left">
      <div className="tabs">
        <button className={tab === 'layers' ? 'on' : ''} onClick={() => setTab('layers')}>{t('layers')}</button>
        <button className={tab === 'shapes' ? 'on' : ''} onClick={() => setTab('shapes')}>{t('shapes')}</button>
      </div>
      <div className="panel-body">{tab === 'layers' ? <LayersTab /> : <ShapesTab />}</div>
    </aside>
  );
}

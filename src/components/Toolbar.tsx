import { useTranslation } from 'react-i18next';
import { useStore } from '../store';
import { viewApi } from '../viewApi';
import { takeSnapshot } from './TopBar';
import Icon, { type IconName } from './Icon';

function ToolBtn({ on, disabled, icon, label, click }: { on?: boolean; disabled?: boolean; icon: IconName; label: string; click: () => void }) {
  return (
    <button className={'tool' + (on ? ' on' : '')} title={label} disabled={disabled} onClick={click}>
      <Icon name={icon} size={18} />
    </button>
  );
}

export function Toolbar() {
  const { t } = useTranslation();
  const wireframe = useStore((s) => s.wireframe);
  const axes = useStore((s) => s.axes);
  const grid = useStore((s) => s.grid);
  const modelId = useStore((s) => s.modelId);
  const set = useStore((s) => s.set);

  return (
    <div className="toolbar">
      <ToolBtn icon="zoomIn" label={t('zoomIn')} click={() => viewApi.zoom(0.8)} />
      <ToolBtn icon="zoomOut" label={t('zoomOut')} click={() => viewApi.zoom(1.25)} />
      <ToolBtn icon="resetView" label={t('resetView')} click={() => viewApi.reset()} />
      <div className="sep" />
      <ToolBtn icon="wireframe" label={t('wireframe')} on={wireframe} click={() => set({ wireframe: !wireframe })} />
      <ToolBtn icon="axes" label={t('axes')} on={axes} click={() => set({ axes: !axes })} />
      <ToolBtn icon="grid" label={t('grid')} on={grid} click={() => set({ grid: !grid })} />
      <ToolBtn icon="camera" label={t('snapshot')} click={() => takeSnapshot(modelId)} />
    </div>
  );
}

export function ShapeToolbar() {
  const { t } = useTranslation();
  const selectedId = useStore((s) => s.selectedId);
  const gizmoMode = useStore((s) => s.gizmoMode);
  const set = useStore((s) => s.set);
  const hasSelection = Boolean(selectedId);

  return (
    <div className="shape-toolbar">
      <ToolBtn icon="move" label={`${t('move')} (W)`} disabled={!hasSelection} on={hasSelection && gizmoMode === 'translate'} click={() => set({ gizmoMode: 'translate' })} />
      <ToolBtn icon="rotate" label={`${t('rotateGizmo')} (E)`} disabled={!hasSelection} on={hasSelection && gizmoMode === 'rotate'} click={() => set({ gizmoMode: 'rotate' })} />
      <ToolBtn icon="scale" label={`${t('scaleGizmo')} (R)`} disabled={!hasSelection} on={hasSelection && gizmoMode === 'scale'} click={() => set({ gizmoMode: 'scale' })} />
    </div>
  );
}

export function StatusBar() {
  const { t } = useTranslation();
  const cursor = useStore((s) => s.cursor);
  const fps = useStore((s) => s.fps);
  const status = useStore((s) => s.saveStatus);
  const map = { idle: 'statusIdle', dirty: 'statusDirty', saving: 'statusSaving', saved: 'statusSaved', error: 'statusError', local: 'statusSavedLocal' } as const;
  const f = (v: number) => v.toFixed(2);
  return (
    <footer className="statusbar">
      <span>{t('cursor')}: {cursor ? `X ${f(cursor[0])}  Y ${f(cursor[1])}  Z ${f(cursor[2])} mm` : '—'}</span>
      <span className="muted">{t('mouseHint')}</span>
      <span className="spacer" />
      <span className={'save-' + status}>
        {t(map[status])}
        {status === 'dirty' && <Icon name="alert" size={13} />}
      </span>
      <span>{fps} FPS</span>
    </footer>
  );
}

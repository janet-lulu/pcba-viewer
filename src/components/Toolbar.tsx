import { useTranslation } from 'react-i18next';
import { useStore } from '../store';
import { viewApi } from '../viewApi';
import { takeSnapshot } from './TopBar';
import Icon from './Icon';

export function Toolbar() {
  const { t } = useTranslation();
  const s = useStore();
  const B = ({ on, icon, label, click }: { on?: boolean; icon: string; label: string; click: () => void }) => (
    <button className={'tool' + (on ? ' on' : '')} title={label} onClick={click}>
      {icon === '__camera' ? <Icon name="camera" size={18} /> : icon}
    </button>
  );
  return (
    <div className="toolbar">
      <B icon="＋" label={t('zoomIn')} click={() => viewApi.zoom(0.8)} />
      <B icon="－" label={t('zoomOut')} click={() => viewApi.zoom(1.25)} />
      <B icon="⟲" label={t('resetView')} click={() => viewApi.reset()} />
      <div className="sep" />
      <B icon="✥" label={t('move')} on={s.gizmoMode === 'translate'} click={() => s.set({ gizmoMode: 'translate' })} />
      <B icon="↻" label={t('rotateGizmo')} on={s.gizmoMode === 'rotate'} click={() => s.set({ gizmoMode: 'rotate' })} />
      <B icon="⌖" label={t('place')} on={s.placeMode} click={() => s.set({ placeMode: !s.placeMode })} />
      <div className="sep" />
      <B icon="⌗" label={t('wireframe')} on={s.wireframe} click={() => s.set({ wireframe: !s.wireframe })} />
      <B icon="⊹" label={t('axes')} on={s.axes} click={() => s.set({ axes: !s.axes })} />
      <B icon="▦" label={t('grid')} on={s.grid} click={() => s.set({ grid: !s.grid })} />
      <B icon="__camera" label={t('snapshot')} click={() => takeSnapshot(s.modelId)} />
    </div>
  );
}

export function StatusBar() {
  const { t } = useTranslation();
  const cursor = useStore((s) => s.cursor);
  const fps = useStore((s) => s.fps);
  const status = useStore((s) => s.saveStatus);
  const place = useStore((s) => s.placeMode);
  const map = { idle: 'statusIdle', dirty: 'statusDirty', saving: 'statusSaving', saved: 'statusSaved', error: 'statusError', local: 'statusSavedLocal' } as const;
  const f = (v: number) => v.toFixed(2);
  return (
    <footer className="statusbar">
      <span>{t('cursor')}: {cursor ? `X ${f(cursor[0])}  Y ${f(cursor[1])}  Z ${f(cursor[2])} mm` : '—'}</span>
      <span className="muted">{t('mouseHint')}</span>
      {place && <span className="chip">⌖ {t('place')}</span>}
      <span className="spacer" />
      <span className={'save-' + status}>{t(map[status])}</span>
      <span>{fps} FPS</span>
    </footer>
  );
}

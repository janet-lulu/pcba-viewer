import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from '../store';
import { saveShapes } from '../api';
import { viewApi } from '../viewApi';
import Icon from './Icon';

export const MODELS = [
  { id: 'pcba-demo', file: 'models/pcba-demo.glb', label: 'PCBA Demo (Green)' },
  { id: 'pcba-sensor', file: 'models/pcba-sensor.glb', label: 'Sensor Board (Red)' },
  { id: 'pcba-power', file: 'models/pcba-power.glb', label: 'Power Board (Black)' },
];

export function takeSnapshot(name: string) {
  const url = viewApi.capture();
  if (!url) return;
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
  a.click();
}

export async function doSave() {
  const s = useStore.getState();
  s.set({ saveStatus: 'saving' });
  const via = await saveShapes(s.modelId, s.shapes);
  useStore.getState().markSaved(via === 'server' ? 'saved' : 'local');
}

export default function TopBar() {
  const { t, i18n } = useTranslation();
  const file = useRef<HTMLInputElement>(null);
  const modelId = useStore((s) => s.modelId);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const status = useStore((s) => s.saveStatus);

  return (
    <header className="topbar">
      <div className="logo"><Icon name="cube" size={20} /> {t('appName')}</div>
      <select
        className="lang model-select"
        value={modelId}
        onChange={(e) => {
          const m = MODELS.find((x) => x.id === e.target.value);
          if (m) useStore.getState().setModel(import.meta.env.BASE_URL + m.file, m.id);
        }}
        title="Model"
      >
        {!MODELS.some((m) => m.id === modelId) && <option value={modelId}>{modelId}</option>}
        {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
      <input
        ref={file}
        type="file"
        accept=".glb,.gltf"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) useStore.getState().setModel(URL.createObjectURL(f), f.name.replace(/\.(glb|gltf)$/i, ''));
          e.target.value = '';
        }}
      />
      <button className="btn" onClick={() => file.current?.click()}><Icon name="folder" /> {t('openGlb')}</button>
      <div className="spacer" />
      <button className="btn" disabled={!canUndo} onClick={() => useStore.getState().undo()} title="Ctrl+Z">↶ {t('undo')}</button>
      <button className="btn" disabled={!canRedo} onClick={() => useStore.getState().redo()} title="Ctrl+Y">↷ {t('redo')}</button>
      <button className="btn" onClick={() => takeSnapshot(modelId)}><Icon name="camera" /> {t('snapshot')}</button>
      <select className="lang" value={i18n.language} onChange={(e) => i18n.changeLanguage(e.target.value)} title={t('lang')}>
        <option value="zh">繁體中文</option>
        <option value="en">English</option>
      </select>
      <button className="btn primary" disabled={status === 'saving'} onClick={doSave}>{t('save')}</button>
    </header>
  );
}

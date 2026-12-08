import { useTranslation } from 'react-i18next';
import { useStore } from '../store';
import { updateProject } from '../api';
import { getModelLabel } from '../models';
import { viewApi } from '../viewApi';
import Icon from './Icon';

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
  if (!s.currentProject) return;
  s.set({ saveStatus: 'saving' });
  const res = await updateProject(s.currentProject.id, { shapes: s.shapes });
  useStore.getState().markSaved(res.source === 'server' ? 'saved' : 'local');
}

export default function TopBar() {
  const { t, i18n } = useTranslation();
  const project = useStore((s) => s.currentProject);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const status = useStore((s) => s.saveStatus);

  return (
    <header className="topbar">
      <div className="logo"><Icon name="cube" size={20} /> {t('appName')}</div>
      <button className="btn" onClick={() => useStore.getState().set({ projectListOpen: true })}>
        <Icon name="folder" /> {t('projects')}
      </button>
      {project && (
        <span className="proj-pill" title={project.name}>
          <strong>{project.name}</strong>
          <span className="muted"> · {getModelLabel(project.modelId, i18n.language)}</span>
        </span>
      )}
      <div className="spacer" />
      <button className="btn" disabled={!project || !canUndo} onClick={() => useStore.getState().undo()} title="Ctrl+Z">↶ {t('undo')}</button>
      <button className="btn" disabled={!project || !canRedo} onClick={() => useStore.getState().redo()} title="Ctrl+Y">↷ {t('redo')}</button>
      <button className="btn" disabled={!project} onClick={() => takeSnapshot(project?.name ?? 'pcba')}><Icon name="camera" /> {t('snapshot')}</button>
      <select className="lang" value={i18n.language} onChange={(e) => i18n.changeLanguage(e.target.value)} title={t('lang')}>
        <option value="zh">繁體中文</option>
        <option value="en">English</option>
      </select>
      <button className="btn primary" disabled={!project || status === 'saving'} onClick={doSave}>{t('save')}</button>
    </header>
  );
}

import { useEffect, useRef, useState } from 'react';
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
  const theme = useStore((s) => s.theme);
  const toggleTheme = useStore((s) => s.toggleTheme);

  const [nameDraft, setNameDraft] = useState(project?.name ?? '');
  const timerRef = useRef<number>();

  useEffect(() => {
    setNameDraft(project?.name ?? '');
    return () => window.clearTimeout(timerRef.current);
  }, [project?.id, project?.name]);

  const commitName = async (val: string) => {
    if (!project) return;
    const trimmed = val.trim();
    if (!trimmed) {
      setNameDraft(project.name);
      return;
    }
    if (trimmed === project.name) return;
    useStore.getState().renameCurrentProject(trimmed);
    await updateProject(project.id, { name: trimmed });
  };

  return (
    <header className="topbar">
      <div className="logo"><Icon name="cube" size={20} /> {t('appName')}</div>
      <button className="btn" onClick={() => useStore.getState().set({ projectListOpen: true })}>
        <Icon name="folder" /> {t('projects')}
      </button>
      {project && (
        <div className="proj-pill">
          <input
            className="proj-name-input"
            value={nameDraft}
            aria-label={t('projectName')}
            title={t('rename')}
            onChange={(e) => {
              const v = e.target.value;
              setNameDraft(v);
              window.clearTimeout(timerRef.current);
              timerRef.current = window.setTimeout(() => commitName(v), 500);
            }}
            onBlur={() => {
              window.clearTimeout(timerRef.current);
              commitName(nameDraft);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                window.clearTimeout(timerRef.current);
                commitName(nameDraft);
                (e.target as HTMLInputElement).blur();
              } else if (e.key === 'Escape') {
                window.clearTimeout(timerRef.current);
                setNameDraft(project.name);
                (e.target as HTMLInputElement).blur();
              }
            }}
          />
          <span className="muted proj-model-label"> · {getModelLabel(project.modelId, i18n.language)}</span>
        </div>
      )}
      <div className="spacer" />
      <button className="btn" disabled={!project || !canUndo} onClick={() => useStore.getState().undo()} title="Ctrl+Z">↶ {t('undo')}</button>
      <button className="btn" disabled={!project || !canRedo} onClick={() => useStore.getState().redo()} title="Ctrl+Y">↷ {t('redo')}</button>
      <button className="btn" disabled={!project} onClick={() => takeSnapshot(project?.name ?? 'pcba')}><Icon name="camera" /> {t('snapshot')}</button>
      <button className="btn icon-only" onClick={toggleTheme} title={theme === 'dark' ? t('themeDark') : t('themeLight')}>
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
      </button>
      <select className="lang" value={i18n.language} onChange={(e) => i18n.changeLanguage(e.target.value)} title={t('lang')}>
        <option value="zh">繁體中文</option>
        <option value="en">English</option>
      </select>
      {status === 'dirty' && <span className="dirty-pill">● {t('dirtyBadge')}</span>}
      <button className="btn primary" disabled={!project || status === 'saving'} onClick={doSave}>
        <Icon name="save" /> {t('save')}
      </button>
    </header>
  );
}

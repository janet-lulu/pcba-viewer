import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createProject, deleteProject, listProjects } from '../api';
import { getModelLabel, MODELS } from '../models';
import { useStore } from '../store';
import type { Project } from '../types';
import Icon from './Icon';
import { doSave } from './TopBar';

type PendingSwitch =
  | { type: 'open'; project: Project }
  | { type: 'create'; name: string; modelId: string };

export default function ProjectListModal() {
  const { t, i18n } = useTranslation();
  const open = useStore((s) => s.projectListOpen);
  const currentProject = useStore((s) => s.currentProject);
  const saveStatus = useStore((s) => s.saveStatus);
  const openProject = useStore((s) => s.openProject);
  const closeProject = useStore((s) => s.closeProject);
  const set = useStore((s) => s.set);

  const [projects, setProjects] = useState<Project[]>([]);
  const [source, setSource] = useState<'server' | 'local'>('server');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newModelId, setNewModelId] = useState<string>(MODELS[0].id);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingSwitch, setPendingSwitch] = useState<PendingSwitch | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    setPendingSwitch(null);
    listProjects().then((res) => {
      if (!alive) return;
      setProjects(res.projects);
      setSource(res.source);
      setLoading(false);
      setCreating(res.projects.length === 0);
    });
    return () => { alive = false; };
  }, [open]);

  if (!open) return null;

  const via = source === 'server' ? 'saved' : 'local';

  const runSwitch = async (action: PendingSwitch) => {
    if (action.type === 'open') {
      openProject(action.project, via);
      return;
    }
    setBusy(true);
    const res = await createProject(action.name, action.modelId);
    setBusy(false);
    setNewName('');
    setCreating(false);
    openProject(res.project, res.source === 'server' ? 'saved' : 'local');
  };

  const requestSwitch = (action: PendingSwitch) => {
    if (action.type === 'open' && currentProject?.id === action.project.id) {
      set({ projectListOpen: false });
      return;
    }
    if (currentProject && saveStatus === 'dirty') {
      setPendingSwitch(action);
      return;
    }
    runSwitch(action);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || busy) return;
    requestSwitch({ type: 'create', name: newName.trim(), modelId: newModelId });
  };

  const handleDelete = async (id: string) => {
    if (busy) return;
    setBusy(true);
    await deleteProject(id);
    setBusy(false);
    const next = projects.filter((x) => x.id !== id);
    setProjects(next);
    setDeletingId(null);
    if (currentProject?.id === id) closeProject();
    if (next.length === 0) setCreating(true);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-head">
          <div className="logo"><Icon name="cube" size={20} /> {t('appName')} · {t('projectManagement')}</div>
          <div className="spacer" />
          {!creating && (
            <button className="btn primary" onClick={() => setCreating(true)}>＋ {t('newProject')}</button>
          )}
          {currentProject && (
            <button className="btn-close" onClick={() => set({ projectListOpen: false })} title={t('close')} aria-label={t('close')}>
              <Icon name="close" size={18} />
            </button>
          )}
        </div>

        <div className="modal-body">
          {creating && (
            <form className="proj-form" onSubmit={handleCreate}>
              <div className="section-title" style={{ marginTop: 0 }}>{t('newProject')}</div>
              <label className="field">
                <span>{t('projectName')}</span>
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t('projectNamePlaceholder')}
                  required
                />
              </label>
              <div className="field" style={{ alignItems: 'start' }}>
                <span style={{ paddingTop: 6 }}>{t('selectGlb')}</span>
                <div className="glb-grid">
                  {MODELS.map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      className={'glb-opt' + (newModelId === m.id ? ' sel' : '')}
                      onClick={() => setNewModelId(m.id)}
                    >
                      <Icon name="cube" size={18} />
                      <span>{i18n.language === 'en' ? m.en : m.zh}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="muted small">{t('glbLockedHint')}</div>
              <div className="row gap" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
                {projects.length > 0 && (
                  <button type="button" className="btn" onClick={() => setCreating(false)}>{t('cancel')}</button>
                )}
                <button type="submit" className="btn primary" disabled={!newName.trim() || busy}>{t('createAndOpen')}</button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="muted pad">{t('loadingProjects')}</div>
          ) : projects.length === 0 && !creating ? (
            <div className="muted pad">{t('noProjects')}</div>
          ) : (
            <div className="proj-list">
              {projects.map((p) => {
                const isActive = currentProject?.id === p.id;
                const isDeleting = deletingId === p.id;
                return (
                  <div key={p.id} className={'proj-row' + (isActive ? ' sel' : '')}>
                    <div className="proj-info">
                      <div className="proj-title">
                        <span>{p.name}</span>
                        {isActive && <span className="tag active">{t('currentBadge')}</span>}
                      </div>
                      <div className="proj-meta">
                        <span>{getModelLabel(p.modelId, i18n.language)}</span>
                        <span>·</span>
                        <span>{t('featureCount', { count: p.shapes.length })}</span>
                        <span>·</span>
                        <span>{new Date(p.updatedAt).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="proj-actions">
                      {isDeleting ? (
                        <>
                          <span className="muted small" style={{ marginTop: 0 }}>{t('confirmDelete')}</span>
                          <button className="btn sm danger" disabled={busy} onClick={() => handleDelete(p.id)}>{t('confirm')}</button>
                          <button className="btn sm" onClick={() => setDeletingId(null)}>{t('cancel')}</button>
                        </>
                      ) : (
                        <>
                          <button className="btn sm primary" onClick={() => requestSwitch({ type: 'open', project: p })}>{t('open')}</button>
                          <button className="btn sm danger" onClick={() => setDeletingId(p.id)}>{t('delete')}</button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {pendingSwitch && currentProject && (
        <div className="modal-backdrop modal-sub">
          <div className="modal-card confirm-modal">
            <div className="modal-head">
              <div className="confirm-title">
                <span className="confirm-icon"><Icon name="alert" size={18} /></span>
                <span>{t('switchConfirmTitle')}</span>
              </div>
              <div className="spacer" />
              <button className="btn-close" disabled={busy} onClick={() => setPendingSwitch(null)} title={t('cancel')} aria-label={t('cancel')}>
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="muted">{t('switchConfirmDesc', { name: currentProject.name })}</div>
              <div className="row gap" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
                <button
                  className="btn danger"
                  disabled={busy}
                  onClick={() => {
                    const act = pendingSwitch;
                    setPendingSwitch(null);
                    runSwitch(act);
                  }}
                >
                  {t('discardAndSwitch')}
                </button>
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={async () => {
                    const act = pendingSwitch;
                    setBusy(true);
                    await doSave();
                    setBusy(false);
                    setPendingSwitch(null);
                    await runSwitch(act);
                  }}
                >
                  <Icon name="save" /> {t('saveAndSwitch')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

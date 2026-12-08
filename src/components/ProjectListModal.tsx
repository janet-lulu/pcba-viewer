import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createProject, deleteProject, listProjects, updateProject } from '../api';
import { getModelLabel, MODELS } from '../models';
import { useStore } from '../store';
import type { Project } from '../types';
import Icon from './Icon';

export default function ProjectListModal() {
  const { t, i18n } = useTranslation();
  const open = useStore((s) => s.projectListOpen);
  const currentProject = useStore((s) => s.currentProject);
  const openProject = useStore((s) => s.openProject);
  const closeProject = useStore((s) => s.closeProject);
  const renameCurrentProject = useStore((s) => s.renameCurrentProject);
  const set = useStore((s) => s.set);

  const [projects, setProjects] = useState<Project[]>([]);
  const [source, setSource] = useState<'server' | 'local'>('server');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newModelId, setNewModelId] = useState<string>(MODELS[0].id);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || busy) return;
    setBusy(true);
    const res = await createProject(newName, newModelId);
    setBusy(false);
    setNewName('');
    setCreating(false);
    openProject(res.project, res.source === 'server' ? 'saved' : 'local');
  };

  const handleRename = async (p: Project) => {
    const trimmed = editName.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    const res = await updateProject(p.id, { name: trimmed });
    setBusy(false);
    setProjects((prev) => prev.map((x) => (x.id === p.id ? res.project : x)));
    if (currentProject?.id === p.id) renameCurrentProject(res.project.name);
    setEditingId(null);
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
          <select className="lang" value={i18n.language} onChange={(e) => i18n.changeLanguage(e.target.value)} title={t('lang')}>
            <option value="zh">繁體中文</option>
            <option value="en">English</option>
          </select>
          {!creating && (
            <button className="btn primary" onClick={() => setCreating(true)}>＋ {t('newProject')}</button>
          )}
          {currentProject && (
            <button className="btn" onClick={() => set({ projectListOpen: false })}>{t('close')}</button>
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
                const isEditing = editingId === p.id;
                const isDeleting = deletingId === p.id;
                return (
                  <div key={p.id} className={'proj-row' + (isActive ? ' sel' : '')}>
                    <div className="proj-info">
                      {isEditing ? (
                        <div className="row gap" style={{ marginTop: 0 }}>
                          <input
                            className="proj-edit-input"
                            autoFocus
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRename(p);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                          />
                          <button className="btn sm primary" disabled={!editName.trim() || busy} onClick={() => handleRename(p)}>{t('confirm')}</button>
                          <button className="btn sm" onClick={() => setEditingId(null)}>{t('cancel')}</button>
                        </div>
                      ) : (
                        <>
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
                        </>
                      )}
                    </div>

                    {!isEditing && (
                      <div className="proj-actions">
                        {isDeleting ? (
                          <>
                            <span className="muted small" style={{ marginTop: 0 }}>{t('confirmDelete')}</span>
                            <button className="btn sm danger" disabled={busy} onClick={() => handleDelete(p.id)}>{t('confirm')}</button>
                            <button className="btn sm" onClick={() => setDeletingId(null)}>{t('cancel')}</button>
                          </>
                        ) : (
                          <>
                            <button className="btn sm primary" onClick={() => openProject(p, via)}>{t('open')}</button>
                            <button className="btn sm" onClick={() => { setEditingId(p.id); setEditName(p.name); setDeletingId(null); }}>{t('rename')}</button>
                            <button className="btn sm danger" onClick={() => setDeletingId(p.id)}>{t('delete')}</button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

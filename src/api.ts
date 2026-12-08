import type { Project, Shape } from './types';

const LS_KEY = 'pcba-projects';

function readLocal(): Project[] {
  const raw = localStorage.getItem(LS_KEY);
  return raw ? (JSON.parse(raw) as Project[]) : [];
}
function writeLocal(list: Project[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(list));
}

export async function listProjects(): Promise<{ projects: Project[]; source: 'server' | 'local' }> {
  try {
    const r = await fetch('/api/projects');
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { projects: Project[] };
    return { projects: j.projects ?? [], source: 'server' };
  } catch {
    const list = readLocal().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { projects: list, source: 'local' };
  }
}

export async function createProject(name: string, modelId: string): Promise<{ project: Project; source: 'server' | 'local' }> {
  const payload = { id: crypto.randomUUID(), name: name.trim(), modelId, shapes: [] as Shape[] };
  try {
    const r = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { project: Project };
    return { project: j.project, source: 'server' };
  } catch {
    const p: Project = { ...payload, unit: 'mm', updatedAt: new Date().toISOString() };
    writeLocal([p, ...readLocal()]);
    return { project: p, source: 'local' };
  }
}

export async function updateProject(
  id: string,
  patch: { name?: string; shapes?: Shape[] },
): Promise<{ project: Project; source: 'server' | 'local' }> {
  try {
    const r = await fetch('/api/projects', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { project: Project };
    return { project: j.project, source: 'server' };
  } catch {
    const list = readLocal();
    const idx = list.findIndex((x) => x.id === id);
    const updated: Project = {
      ...(idx >= 0 ? list[idx] : { id, name: patch.name ?? 'Project', modelId: 'pcba-demo', unit: 'mm' as const, shapes: [] }),
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.shapes !== undefined ? { shapes: patch.shapes } : {}),
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) list[idx] = updated;
    else list.unshift(updated);
    writeLocal(list);
    return { project: updated, source: 'local' };
  }
}

export async function deleteProject(id: string): Promise<'server' | 'local'> {
  try {
    const r = await fetch(`/api/projects?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!r.ok) throw new Error(String(r.status));
    return 'server';
  } catch {
    writeLocal(readLocal().filter((x) => x.id !== id));
    return 'local';
  }
}

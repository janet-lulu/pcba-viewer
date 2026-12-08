import type { Shape, ShapePayload } from './types';

const LS = (id: string) => `pcba-shapes:${id}`;

export interface LoadResult { shapes: Shape[]; source: 'server' | 'local' }

/** 先打後端 API；失敗（例如純前端預覽）則退回 localStorage */
export async function loadShapes(modelId: string): Promise<LoadResult> {
  try {
    const r = await fetch(`/api/shapes?modelId=${encodeURIComponent(modelId)}`);
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as ShapePayload;
    return { shapes: j.shapes ?? [], source: 'server' };
  } catch {
    const raw = localStorage.getItem(LS(modelId));
    return { shapes: raw ? (JSON.parse(raw) as ShapePayload).shapes : [], source: 'local' };
  }
}

export async function saveShapes(modelId: string, shapes: Shape[]): Promise<'server' | 'local'> {
  const payload: ShapePayload = { modelId, unit: 'mm', shapes };
  try {
    const r = await fetch('/api/shapes', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!r.ok) throw new Error(String(r.status));
    return 'server';
  } catch {
    localStorage.setItem(LS(modelId), JSON.stringify(payload));
    return 'local';
  }
}

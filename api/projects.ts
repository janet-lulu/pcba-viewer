// Vercel Serverless Function：GET / POST / PUT / DELETE /api/projects (資料存在 Supabase projects 資料表)
import { createClient } from '@supabase/supabase-js';

function mapRow(r: any) {
  return {
    id: r.id,
    name: r.name,
    modelId: r.model_id,
    unit: 'mm',
    shapes: Array.isArray(r.shapes) ? r.shapes : [],
    updatedAt: r.updated_at,
  };
}

export default async function handler(req: any, res: any) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY; // 只放在伺服器端，不要加 VITE_ 前綴
  if (!url || !key) return res.status(500).json({ error: 'Supabase env not configured' });
  const db = createClient(url, key, { auth: { persistSession: false } });

  if (req.method === 'GET') {
    const { data, error } = await db.from('projects').select('*').order('updated_at', { ascending: false });
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ projects: (data ?? []).map(mapRow) });
  }

  if (req.method === 'POST') {
    const { id, name, modelId, shapes } = req.body ?? {};
    if (!name || !modelId) return res.status(400).json({ error: 'name and modelId required' });
    const row = {
      id: id || crypto.randomUUID(),
      name: String(name).trim(),
      model_id: String(modelId),
      shapes: Array.isArray(shapes) ? shapes : [],
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await db.from('projects').insert(row).select().single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(201).json({ project: mapRow(data) });
  }

  if (req.method === 'PUT') {
    const { id, name, shapes } = req.body ?? {};
    if (!id) return res.status(400).json({ error: 'id required' });
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof name === 'string' && name.trim()) patch.name = name.trim();
    if (Array.isArray(shapes)) patch.shapes = shapes;
    const { data, error } = await db.from('projects').update(patch).eq('id', id).select().single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ project: mapRow(data) });
  }

  if (req.method === 'DELETE') {
    const id = String(req.query.id ?? '');
    if (!id) return res.status(400).json({ error: 'id required' });
    const { error } = await db.from('projects').delete().eq('id', id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  res.setHeader('Allow', 'GET, POST, PUT, DELETE');
  return res.status(405).json({ error: 'Method not allowed' });
}

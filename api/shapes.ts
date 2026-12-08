// Vercel Serverless Function：GET/PUT /api/shapes  (資料存在 Supabase 的 shape_sets 資料表)
import { createClient } from '@supabase/supabase-js';

export default async function handler(req: any, res: any) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY; // 只放在伺服器端，不要加 VITE_ 前綴
  if (!url || !key) return res.status(500).json({ error: 'Supabase env not configured' });
  const db = createClient(url, key, { auth: { persistSession: false } });

  if (req.method === 'GET') {
    const modelId = String(req.query.modelId ?? '');
    if (!modelId) return res.status(400).json({ error: 'modelId required' });
    const { data, error } = await db.from('shape_sets').select('shapes').eq('model_id', modelId).maybeSingle();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ modelId, unit: 'mm', shapes: data?.shapes ?? [] });
  }

  if (req.method === 'PUT') {
    const { modelId, shapes } = req.body ?? {};
    if (!modelId || !Array.isArray(shapes)) return res.status(400).json({ error: 'invalid payload' });
    const { error } = await db
      .from('shape_sets')
      .upsert({ model_id: modelId, shapes, updated_at: new Date().toISOString() });
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  res.setHeader('Allow', 'GET, PUT');
  return res.status(405).json({ error: 'Method not allowed' });
}

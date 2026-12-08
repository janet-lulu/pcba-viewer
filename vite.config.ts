import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

interface StoredProject {
  id: string;
  name: string;
  modelId: string;
  unit: 'mm';
  shapes: unknown[];
  updatedAt: string;
}

// 本機開發用的 /api/projects：把資料存成 data/projects.json（正式環境則是 Vercel Function + Supabase，見 api/projects.ts）
function devApi(): Plugin {
  const file = 'data/projects.json';
  const read = (): StoredProject[] => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []);
  const write = (list: StoredProject[]) => {
    mkdirSync('data', { recursive: true });
    writeFileSync(file, JSON.stringify(list, null, 2));
  };
  const readBody = (req: import('http').IncomingMessage) =>
    new Promise<Record<string, unknown>>((resolve) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => resolve(body ? JSON.parse(body) : {}));
    });

  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use('/api/projects', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        const list = read();
        if (req.method === 'GET') {
          list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          res.end(JSON.stringify({ projects: list }));
        } else if (req.method === 'POST') {
          const b = await readBody(req);
          const p: StoredProject = {
            id: (b.id as string) || randomUUID(),
            name: String(b.name ?? '').trim(),
            modelId: String(b.modelId ?? 'pcba-demo'),
            unit: 'mm',
            shapes: Array.isArray(b.shapes) ? b.shapes : [],
            updatedAt: new Date().toISOString(),
          };
          list.unshift(p);
          write(list);
          res.statusCode = 201;
          res.end(JSON.stringify({ project: p }));
        } else if (req.method === 'PUT') {
          const b = await readBody(req);
          const idx = list.findIndex((x) => x.id === b.id);
          if (idx === -1) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'not found' }));
            return;
          }
          if (typeof b.name === 'string' && b.name.trim()) list[idx].name = b.name.trim();
          if (Array.isArray(b.shapes)) list[idx].shapes = b.shapes;
          list[idx].updatedAt = new Date().toISOString();
          write(list);
          res.end(JSON.stringify({ project: list[idx] }));
        } else if (req.method === 'DELETE') {
          const id = new URL(req.url ?? '', 'http://x').searchParams.get('id') ?? '';
          write(list.filter((x) => x.id !== id));
          res.end(JSON.stringify({ ok: true }));
        } else {
          res.statusCode = 405;
          res.end('{}');
        }
      });
    },
  };
}

export default defineConfig({ plugins: [react(), devApi()] });

import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

// 本機開發用的 /api/shapes：把資料存成 data/shapes.json（正式環境則是 Vercel Function + Supabase，見 api/shapes.ts）
function devApi(): Plugin {
  const file = 'data/shapes.json';
  const read = (): Record<string, unknown> => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use('/api/shapes', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'GET') {
          const id = new URL(req.url ?? '', 'http://x').searchParams.get('modelId') ?? '';
          const db = read();
          res.end(JSON.stringify(db[id] ?? { modelId: id, unit: 'mm', shapes: [] }));
        } else if (req.method === 'PUT') {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            const p = JSON.parse(body);
            const db = read();
            db[p.modelId] = p;
            mkdirSync('data', { recursive: true });
            writeFileSync(file, JSON.stringify(db, null, 2));
            res.end(JSON.stringify({ ok: true }));
          });
        } else {
          res.statusCode = 405;
          res.end('{}');
        }
      });
    },
  };
}

export default defineConfig({ plugins: [react(), devApi()] });

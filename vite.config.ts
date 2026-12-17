import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Local $0/month JSON file persistence middleware.
 * Mirrors app state to `lock-in-app/data/lock-in-db.json` on disk.
 */
function localJsonStoragePlugin(): Plugin {
  const dataDir = path.resolve(__dirname, 'data');
  const dbPath = path.join(dataDir, 'lock-in-db.json');

  return {
    name: 'lock-in-local-json-storage',
    configureServer(server) {
      server.middlewares.use('/api/storage', (req, res, next) => {
        if (req.method === 'GET') {
          try {
            if (!fs.existsSync(dbPath)) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(null));
              return;
            }
            const raw = fs.readFileSync(dbPath, 'utf-8');
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(raw);
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: String(err) }));
          }
          return;
        }

        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              JSON.parse(body); // validate JSON before writing
              if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
              }
              fs.writeFileSync(dbPath, body, 'utf-8');
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localJsonStoragePlugin()],
});

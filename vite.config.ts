import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

function warRoomDevPlugins(): Plugin {
  return {
    name: 'war-room-dev-middleware',
    apply: 'serve',
    configureServer(server) {
      const logsDir = path.resolve(server.config.root, 'logs');
      const appLogFile = path.join(logsDir, 'app.jsonl');
      const localProfilesFile = path.resolve(server.config.root, 'data', 'grid', 'lol_profiles.json');

      server.middlewares.use('/__devlog', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => {
          try {
            fs.mkdirSync(logsDir, { recursive: true });
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (raw.length > 0 && raw.length <= 16_384) {
              const parsed: unknown = JSON.parse(raw);
              fs.appendFileSync(appLogFile, JSON.stringify(parsed) + '\n', 'utf8');
            }
            res.statusCode = 204;
            res.end();
          } catch {
            res.statusCode = 400;
            res.end();
          }
        });
      });

      server.middlewares.use('/__local-grid-profiles', (req, res, next) => {
        if (req.method !== 'GET') {
          next();
          return;
        }
        if (fs.existsSync(localProfilesFile)) {
          const data = fs.readFileSync(localProfilesFile, 'utf8');
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(data);
          return;
        }
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ available: false }));
      });
    },
  };
}

export default defineConfig({
  plugins: [warRoomDevPlugins()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
  },
  server: {
    port: 5180,
    strictPort: true,
  },
  preview: {
    port: 4180,
    strictPort: true,
  },
});

import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const DEFAULT_DATA_DIR = 'C:/Users/91739/OneDrive/Documents/GATE-EXAM-DATA';

const MIME_TYPES = {
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

function localGateDataPlugin() {
  const dataRoot = path.resolve(process.env.GATE_DATA_DIR || DEFAULT_DATA_DIR);

  const middleware = (req, res, next) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/local-data/')) return next();

    try {
      const cleanPath = decodeURIComponent(rawUrl.split('?')[0]).slice('/local-data/'.length);
      if (cleanPath.includes('..') || cleanPath.includes('\\') || cleanPath.includes('\0')) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Path traversal denied' }));
        return;
      }
      const allowedPrefixes = ['manifest.json', 'papers/', 'diagrams/'];
      if (!allowedPrefixes.some((prefix) => cleanPath === prefix || cleanPath.startsWith(prefix))) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Forbidden path' }));
        return;
      }

      const resolved = path.resolve(dataRoot, cleanPath);
      if (!resolved.startsWith(dataRoot + path.sep) && resolved !== path.join(dataRoot, 'manifest.json')) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Path traversal denied' }));
        return;
      }

      if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Local data file not found' }));
        return;
      }

      const ext = path.extname(resolved).toLowerCase();
      res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
      res.setHeader('Cache-Control', ext === '.png' || ext === '.jpg' || ext === '.webp' ? 'private, max-age=3600' : 'no-store');
      fs.createReadStream(resolved).pipe(res);
    } catch {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Failed to serve local data' }));
    }
  };

  return {
    name: 'local-gate-data-middleware',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), localGateDataPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'katex-vendor': ['katex'],
        },
      },
    },
  },
});

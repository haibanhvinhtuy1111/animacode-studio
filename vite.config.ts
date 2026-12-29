import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { runAiDirector } from './api/ai-director.js';
import { runExpressiveTts } from './api/tts.js';

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => {
      try {
        resolve(data ? (JSON.parse(data) as Record<string, unknown>) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function createAnimaApiMiddleware() {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = (req.url || '').split('?')[0];
    if (url.startsWith('/api/')) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-gemini-key');
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }
    }
    if (url === '/api/status') {
      return sendJson(res, 200, { hasServerKey: Boolean(process.env.GEMINI_API_KEY) });
    }
    if (url === '/api/ai-director' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const hKey = typeof req.headers['x-gemini-key'] === 'string' ? req.headers['x-gemini-key'].trim() : '';
        const out = await runAiDirector(body, hKey || process.env.GEMINI_API_KEY || '');
        return sendJson(res, out.status, out.payload);
      } catch (err) {
        return sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
      }
    }
    if (url === '/api/tts' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const hKey = typeof req.headers['x-gemini-key'] === 'string' ? req.headers['x-gemini-key'].trim() : '';
        const out = await runExpressiveTts(body, hKey || process.env.GEMINI_API_KEY || '');
        return sendJson(res, out.status, out.payload);
      } catch (err) {
        return sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
      }
    }
    next();
  };
}

// https://vite.dev/config/
export default defineConfig({
  server: {
    allowedHosts: true,
    cors: true,
  },
  preview: {
    allowedHosts: true,
    cors: true,
  },
  plugins: [
    react(),
    {
      name: 'animacode-local-api',
      configureServer(server) {
        server.middlewares.use(createAnimaApiMiddleware());
      },
      configurePreviewServer(server) {
        server.middlewares.use(createAnimaApiMiddleware());
      },
    },
  ],
});

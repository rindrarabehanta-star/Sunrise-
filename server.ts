import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  executeAdminGeminiKeyGet,
  executeAdminGeminiKeyPost,
  executeGeminiGenerate,
  executeGeminiOdInject,
  executeGeminiOdTriage,
  executeGeminiTranscribe,
  executeGeminiUnified,
  getGeminiHealthStatus,
} from './api/gemini/_shared.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '15mb' }));

  app.get('/api/gemini/health', async (_req, res) => {
    const result = await getGeminiHealthStatus();
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini', async (req, res) => {
    const result = await executeGeminiUnified(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini/generate', async (req, res) => {
    const result = await executeGeminiGenerate(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini/transcribe', async (req, res) => {
    const result = await executeGeminiTranscribe(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini/od-triage', async (req, res) => {
    const result = await executeGeminiOdTriage(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/gemini/od-inject', async (req, res) => {
    const result = await executeGeminiOdInject(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  app.get('/api/admin/gemini-key', async (req, res) => {
    const result = await executeAdminGeminiKeyGet(req.headers.authorization);
    res.status(result.status).json(result.body);
  });

  app.post('/api/admin/gemini-key', async (req, res) => {
    const result = await executeAdminGeminiKeyPost(
      (req.body ?? {}) as Record<string, unknown>,
      req.headers.authorization
    );
    res.status(result.status).json(result.body);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(['/interprete', '/interprete.html'], (_req, res) => {
      const interpreteFile = path.join(distDir, 'interprete.html');
      if (fs.existsSync(interpreteFile)) {
        res.sendFile(interpreteFile);
      } else {
        res.status(404).send('Build dist/interprete.html introuvable.');
      }
    });
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build dist/index.html introuvable.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`MedObs server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();

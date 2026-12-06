import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_FREE_GEMINI_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
]);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  app.post('/api/gemini/generate', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(500).json({
          error:
            "Clé serveur GEMINI_API_KEY non configurée dans l'environnement AI Studio.",
        });
        return;
      }

      const rawModel = typeof req.body?.model === 'string' ? req.body.model.trim() : '';
      const model = ALLOWED_FREE_GEMINI_MODELS.has(rawModel)
        ? rawModel
        : 'gemini-4-hydrogen';
      const promptSystem =
        typeof req.body?.systemPrompt === 'string' ? req.body.systemPrompt.trim() : '';
      const promptUser =
        typeof req.body?.userPrompt === 'string' ? req.body.userPrompt.trim() : '';

      if (!promptUser) {
        res.status(400).json({ error: 'Le contenu de la requête est vide.' });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const response = await ai.models.generateContent({
        model,
        contents: promptUser,
        config: promptSystem ? { systemInstruction: promptSystem } : undefined,
      });

      const text = response.text || '';
      if (!text.trim()) {
        res.status(502).json({ error: 'Réponse vide renvoyée par Gemini.' });
        return;
      }

      res.json({ text, model });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Erreur lors de la génération Gemini.';
      console.error('[/api/gemini/generate] Error:', msg);
      res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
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
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`MedObs server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
